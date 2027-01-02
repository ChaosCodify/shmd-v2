# SH.MD v2

> **Coded with AI.** I'll at least tell you instead of hiding it like some corpos (this is a solo project). Check the code before you trust it.

A lean, entirely offline markdown editor for notes and AI prompts.

Tauri v2 shell + a plain frontend. No framework, no bundler, no CDN, no
runtime dependencies, no telemetry, no network calls at all. It opens instantly,
works on a plane, and every keystroke stays on your disk.


```
app/       94 KB of HTML/CSS/JS (the whole UI, ~2,620 lines)
src-tauri/ 133 lines of Rust (file IO, session state, window chrome)
```

## Download

Windows and Linux builds are on [Releases](https://github.com/ChaosCodify/shmd-v2/releases):
portable `shmd.exe`, NSIS installer, `.deb` and `.AppImage`. The release also
carries the source zip with `build.sh`.

## Version 1 or version 2?

Version 2 is a rewrite, not an update. Both apps still work, and they keep their
own session files, so you can run them side by side.

| | **V1** — [ChaosCodify/shmd](https://github.com/ChaosCodify/shmd) `1.0.1` | **V2** — this repo `2.0.4` |
|---|---|---|
| Frontend | one 152 KB `index.html`, CodeMirror + highlight.js from a CDN | 94 KB of plain HTML/CSS/JS, nothing from the network |
| Needs internet | yes, for highlighting to load | no, never |
| Windows | portable `shmd.exe`, 9.3 MB | `shmd.exe` 3.3 MB, installer 1.2 MB |
| Linux | no build | AppImage + `.deb`, one script |
| Rust | 1 file, Tauri v2 | 1 file, Tauri v2, `strip`/`lto`/`panic=abort` |
| Themes | theme editor with custom themes | 16 built-in themes, `Ctrl+T` cycles, theme editor with custom colours |
| Startup | CDN round trip before the editor is usable | instant, everything is local |
| Session file | `session.json` | `v2-session.json` (V1 keeps `session.json`) |

V1 stays as it is. This repository holds V2 only.

## What is in v2

Some of this was already in v1 — tab groups, right-click menus, the heading
outline and the token count came across. The list is what you get, not a claim
that every line is new.

**Look**
- Riced terminal design — thin borders, monospace everywhere, a blinking `_`
  beside the wordmark
- `[<]` sidebar handle shrinks the buffer list to a 26 px rail
- 16 themes: Matrix, Amber, Frost, Dracula, Nord, Gruvbox, Cyberpunk, Tokyo
  Night, Rose Pine, the four Catppuccin variants, Everforest, Kanagawa,
  Solarized Light
- Theme editor: change any colour of the current theme, live. Reset it, or export and import a theme as JSON. Custom colours are kept between launches
- CRT scanlines as a switch (on by default), adjustable text size

**Workspace**
- Collapsible, coloured **tab groups**; drag a tab onto a group to file it
- **Right-click menus** on tabs, groups, the sidebar, the toolbar, the status
  bar, the editor and the preview
- Edit / View / Split as before, now also on `Ctrl+E`; the last mode comes back on launch
- **Heading outline** (`Ctrl+Shift+O`) with filter and Enter-to-jump
- **Duplicate as new file** on the tab menu, for template work
- **Token estimate** in the status bar (`chars ÷ 4`)
- Session restore brings back tabs, unsaved text, scroll position and groups
- First run adopts the tab list and groups from V1, so nothing is lost

**Engine**
- Markdown renderer and code highlighter written from scratch (~300 lines), so
  the app never waits on a CDN and works offline
- Markdown highlighting in the editor itself, fenced code highlighting for ~20
  languages with per-block copy buttons
- Windowed painting: only rows in view are rendered, line highlight results are
  cached, scrolling writes `transform` only
- Lazy buffers: a clean tab's text is released on switch and re-read on click, so
  RAM follows the document you edit, not every tab you opened
- Atomic saves (temp file + fsync + rename) and an external-change guard
- Raw HTML is escaped on purpose — a prompt file never executes
- Export to one standalone HTML file
- Native file dialogs, tab completion for lists, `Tab`/`Shift+Tab` indent
- Linux support: AppImage, `.deb`, `.rpm`, and a build script that installs what
  it needs

## What it does

- **Multi-file tabs** — open as many documents as you like, drag to reorder
- **Tab groups** — collapsible, coloured groups in the sidebar. Drag a tab onto a
  group to file it; right-click a group to rename, recolour, collapse, add a file
  or delete it. Groups and their colours come back with the session
- **Right-click menus** — on a tab (save, close others, move to group, copy path),
  a group, the sidebar/toolbar/status bar, the editor (undo, cut, copy, paste) and
  the preview (copy, select all)
- **Session restore** — tabs, unsaved text and scroll position come back after a restart
- **Edit / View / Split** — full-width editor, full-width reader, or both side by side
- **Markdown highlighting in the editor** — headings, emphasis, links, code, quotes
- **Fenced code highlighting** for ~20 languages, with per-block copy buttons
- **Find & replace** — a command line under the workspace (never over it), case-sensitive
  and regex modes, replace one or all
- **Heading outline** — `Ctrl+Shift+O` lists every heading in the current file; type to
  filter, Enter to jump to it
- **Duplicate as new file** — right-click a tab to copy its text to a new file, so a
  template becomes the next card without a manual Save As
- **Token estimate** — a rough `chars ÷ 4` count in the status bar for keeping prompts
  a sane length
- **Collapsible buffer sidebar** — the `[<]` handle shrinks it to a 26 px rail with `[>]`
- **Sixteen themes** — Matrix, Amber, Frost, Dracula, Nord, Gruvbox, Cyberpunk,
  Tokyo Night, Rose Pine, the four Catppuccin variants (Mocha, Latte, FrappÃ©,
  Macchiato), Everforest, Kanagawa and Solarized Light. `Ctrl+T` cycles, or pick
  one in `cfg`. The theme editor changes any colour of the current theme, and
  your custom colours come back after a restart
- Adjustable text size, CRT scanlines (on by default)
- **Export to standalone HTML** — one file, styled, no dependencies
- **Atomic saves** — temp file + fsync + rename, so a crash cannot truncate your document
- **Lazy buffers** — a clean tab's text is released on switch and re-read on click, so
  RAM tracks the document you are editing, not every file you have opened
- **External change guard** — if a file changed on disk, saving asks to overwrite or
  reload; *Revert to saved* reloads on purpose
- **First-run import** — if there is no v2 session yet, the tab list left by the 1.x
  build (same app-data folder) is adopted, so open documents and their groups carry
  over; a v2 session from before groups existed picks up the groups the same way
- **Native file dialogs**, tab-completion for lists, `Tab`/`Shift+Tab` indent
- Word, character and line counts with a live cursor position

Markdown: headings (`#` and setext), fenced code, blockquotes, nested ordered and
unordered lists, task lists, GFM tables, rules, inline code, bold/italic/strike,
links, images, autolinks. Raw HTML is escaped on purpose — a prompt file should
never execute.

## Build

### Linux — two clicks

Double-click `build.sh`, or:

```sh
./build.sh
```

That is the whole story. On the first run it checks for WebKitGTK/GTK development
packages, offers to install them with your package manager, installs Rust through
rustup if needed, and then builds. Every later run is just the build.

Output:

```
src-tauri/target/release/bundle/appimage/*.AppImage
src-tauri/target/release/bundle/deb/*.deb
```

Options: `--portable` (binary only), `--dev` (dev window), `--yes` (no prompts),
`--open` (open the output folder), `--help`.

> If your file manager will not execute the script, run `chmod +x build.sh` once
> (git sometimes loses the mode bit on Windows checkouts).

### Windows — two clicks

Double-click `build.bat` (it runs `build.ps1`). Needs the Rust toolchain and the
Visual Studio C++ build tools; the script will fetch rustup if it is missing.

Output:

```
src-tauri\target\release\shmd.exe                  portable binary
src-tauri\target\release\bundle\nsis\*.exe         installer
```

Add `-Portable` for the binary only, `-Dev` for a development window.

### Manual

```sh
cargo tauri build --bundles appimage,deb   # linux
cargo tauri build --bundles nsis           # windows
cargo tauri build --no-bundle              # binary only
```

Requires [Tauri CLI 2](https://tauri.app) (`cargo install tauri-cli --version "^2"`).
The frontend is static — there is nothing to compile and nothing to install.

## Shortcuts

| Key | Action | Key | Action |
|-----|--------|-----|--------|
| `Ctrl+N` | new tab | `Ctrl+E` | cycle edit / view / split |
| `Ctrl+O` | open files | `Ctrl+T` | next theme |
| `Ctrl+S` | save | `Ctrl+B` | sidebar |
| `Ctrl+Shift+S` | save as | `Ctrl+,` | settings |
| `Ctrl+W` | close tab | `F1` | cheat sheet |
| `Ctrl+Tab` | next tab | `Ctrl+F` | find & replace |
| `Ctrl+Shift+B` | bold | `Ctrl+I` | italic |
| `Ctrl+K` | link | `Ctrl+Shift+K` | code block |
| `Ctrl+Shift+O` | heading outline | `Ctrl+=` / `Ctrl+-` | text size |

## How it stays lean

- **Zero frontend dependencies.** The markdown renderer and the code highlighter
  are ~300 lines of plain JavaScript. The previous build pulled CodeMirror,
  highlight.js, marked and a webfont over a dozen CDN requests; that meant a
  network round trip before the editor was usable.
- **Windowed painting.** The editor's highlight layer and the line-number gutter
  only render the rows in view (plus a buffer), positioned with a padding offset,
  so per-keystroke work does not grow with document length. Line-level highlight
  results are cached, so unchanged lines are never re-parsed. Measured in the
  WebView: an input event on a 5,000-line document takes ~10 ms, and a 100,000-line
  paste ~95 ms (mostly the one-time text split).
- **No layout thrash.** Scrolling only writes `transform`; the caret line, gutter
  and highlight layer move on the compositor. Highlighting is throttled to
  animation frames, stats and preview are debounced.
- **Rust release profile.** `opt-level = "s"`, `lto = true`,
  `codegen-units = 1`, `panic = "abort"`, `strip = true` — for Windows and Linux
  alike.
- **No plugins beyond the file dialogs.** Window controls go straight through the
  Tauri window API; state is one JSON file in the app data directory.

## Layout

```
app/
  index.html   shell markup
  style.css    all styling, no @import, no webfonts
  md.js        markdown renderer + syntax highlighter
  app.js       tabs, editor, preview, find, dialogs, session
src-tauri/
  src/main.rs  read/write, session state, close handshake, window events
  tauri.conf.json
  capabilities/default.json
build.sh       Linux build (self-bootstrapping)
build.ps1      Windows build
build.bat      double-click launcher
.github/workflows/build.yml   CI for both platforms + tagged releases
```

Session state lives in the platform app-data directory:

- Linux: `~/.local/share/com.shmd.editor/v2-session.json`
- Windows: `%APPDATA%\com.shmd.editor\v2-session.json`

Preferences (theme, text size, layout) live in the webview's local storage.

## License

MIT. See [LICENSE](LICENSE).
