// SH.MD — native shell.
// Deliberately small: file IO, one JSON state file, and a close handshake so
// unsaved work is flushed to disk before the window disappears.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde::Serialize;
use tauri::{Emitter, Manager};

const MAX_STATE: usize = 16 * 1024 * 1024;

#[derive(Serialize)]
struct AppInfo {
    version: String,
    data_dir: String,
    tauri: String,
}

/// Write via temp file + fsync + rename, so a crash mid-save can never leave a
/// half-written document. Falls back to a plain write if the rename is blocked
/// (e.g. the file is locked by another program on Windows).
fn atomic_write(path: &Path, data: &[u8]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        if !dir.as_os_str().is_empty() {
            fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
    }

    let mut tmp = path.as_os_str().to_owned();
    tmp.push(format!(".tmp{}", std::process::id()));
    let tmp = PathBuf::from(tmp);

    {
        let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        f.write_all(data).map_err(|e| e.to_string())?;
        f.sync_all().map_err(|e| e.to_string())?;
    }

    if fs::rename(&tmp, path).is_err() {
        let _ = fs::remove_file(&tmp);
        fs::write(path, data).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn read_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_file(path: String, content: String) -> Result<(), String> {
    atomic_write(Path::new(&path), content.as_bytes())
}

fn state_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    // 1.x writes session.json in this same folder, so keep our own name
    Ok(dir.join("v2-session.json"))
}

#[tauri::command]
fn load_state(app: tauri::AppHandle) -> Result<Option<String>, String> {
    Ok(fs::read_to_string(state_path(&app)?).ok())
}

#[tauri::command]
fn save_state(app: tauri::AppHandle, json: String) -> Result<(), String> {
    if json.len() > MAX_STATE {
        return Err("session state too large".into());
    }
    atomic_write(&state_path(&app)?, json.as_bytes())
}

#[tauri::command]
fn app_info(app: tauri::AppHandle) -> AppInfo {
    AppInfo {
        version: env!("CARGO_PKG_VERSION").to_string(),
        data_dir: app
            .path()
            .app_data_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default(),
        tauri: "v2".to_string(),
    }
}

/// How the frontend tells us its flush finished.
static FLUSHED: AtomicBool = AtomicBool::new(false);

#[tauri::command]
fn finish_close(window: tauri::Window) {
    FLUSHED.store(true, Ordering::SeqCst);
    let _ = window.close();
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if FLUSHED.load(Ordering::SeqCst) {
                    return;
                }
                api.prevent_close();
                let _ = window.emit("shutdown", ());

                // Never strand the user with a window that refuses to close.
                let w = window.clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(2500));
                    if !FLUSHED.swap(true, Ordering::SeqCst) {
                        let _ = w.close();
                    }
                });
            }
        })
        .invoke_handler(tauri::generate_handler![
            read_file,
            write_file,
            load_state,
            save_state,
            app_info,
            finish_close
        ])
        .run(tauri::generate_context!())
        .expect("SH.MD failed to start");
}
