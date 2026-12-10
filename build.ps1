# ─────────────────────────────────────────────────────────────────────────────
#  SH.MD — build for Windows
#
#  Double-click build.bat, or run:
#     .\build.ps1               NSIS installer + portable exe
#     .\build.ps1 -Portable     just the exe
#     .\build.ps1 -Dev          development window
# ─────────────────────────────────────────────────────────────────────────────
param(
  [switch]$Portable,
  [switch]$Dev
)

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function Step($msg) { Write-Host "`n> $msg" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "[ok] $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "[!] $msg" -ForegroundColor Yellow }

Write-Host "SH.MD - lean markdown editor - windows build" -ForegroundColor White

# ── rust ────────────────────────────────────────────────────────────────────
Step 'checking rust'
$cargo = Get-Command cargo -ErrorAction SilentlyContinue
if (-not $cargo) {
  $cargoExe = Join-Path $env:USERPROFILE '.cargo\bin\cargo.exe'
  if (Test-Path $cargoExe) {
    $env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
  } else {
    Warn 'rust not found. Installing rustup (one time)...'
    if (Get-Command winget -ErrorAction SilentlyContinue) {
      winget install --id Rustlang.Rustup -e --accept-package-agreements --accept-source-agreements --disable-interactivity
      $env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
    } else {
      throw 'Install Rust from https://rustup.rs and rerun. Visual Studio C++ build tools are also required.'
    }
  }
}
$cargo = Get-Command cargo -ErrorAction SilentlyContinue
if (-not $cargo) { throw 'cargo is still not on PATH. Open a new terminal and rerun.' }
Ok (& cargo --version)

function Invoke-Tauri {
  param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Args)
  & cargo tauri @Args 2>$null
  if ($LASTEXITCODE -ne 0) { throw 'tauri cli failed' }
}

$hasTauri = $false
& cargo tauri --version *> $null
if ($LASTEXITCODE -eq 0) { $hasTauri = $true }

# ── build ───────────────────────────────────────────────────────────────────
if ($Dev) {
  Step 'starting dev window'
  if ($hasTauri) { & cargo tauri dev } else { & npx --yes '@tauri-apps/cli@^2' dev }
  exit $LASTEXITCODE
}

Step 'building (release profile: lto, size-optimised, stripped)'
$buildArgs = if ($Portable) { @('build', '--no-bundle') } else { @('build', '--bundles', 'nsis') }

if ($hasTauri) {
  & cargo tauri @buildArgs
} else {
  Warn 'tauri cli not found - using npx (first run downloads it)'
  & npx --yes '@tauri-apps/cli@^2' @buildArgs
}
if ($LASTEXITCODE -ne 0) { throw 'build failed' }

# ── report ──────────────────────────────────────────────────────────────────
Write-Host "`n--- build complete ---" -ForegroundColor Green
$bin = 'src-tauri\target\release\shmd.exe'
if (Test-Path $bin) {
  $mb = [math]::Round((Get-Item $bin).Length / 1MB, 1)
  Write-Host ("  exe            {0} MB  {1}" -f $mb, (Resolve-Path $bin))
}

$bundleDir = 'src-tauri\target\release\bundle'
if (Test-Path $bundleDir) {
  Get-ChildItem -Path $bundleDir -Recurse -File -Include *.exe, *.msi |
    ForEach-Object { Write-Host ("  installer      {0} MB  {1}" -f [math]::Round($_.Length / 1MB, 1), $_.FullName) }
}

Write-Host ''
