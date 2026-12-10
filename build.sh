#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  SH.MD — build for Linux
#
#  Usage:
#     ./build.sh              AppImage + .deb   (double-click friendly)
#     ./build.sh --portable   just the binary
#     ./build.sh --dev        run in development mode
#     ./build.sh --yes        assume "yes" for dependency installs
#     ./build.sh --open       open the output folder when finished
#     ./build.sh --help
#
#  First run installs what is missing (system packages need sudo). Every run
#  after that is a plain build.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

if [ -t 1 ]; then
  B=$'\033[1m'; D=$'\033[2m'; G=$'\033[32m'; Y=$'\033[33m'; R=$'\033[31m'; C=$'\033[36m'; N=$'\033[0m'
else
  B=''; D=''; G=''; Y=''; R=''; C=''; N=''
fi

say()  { printf '%s\n' "$*"; }
step() { printf '\n%s▸ %s%s\n' "$C" "$*" "$N"; }
ok()   { printf '%s✓%s %s\n' "$G" "$N" "$*"; }
warn() { printf '%s!%s %s\n' "$Y" "$N" "$*"; }
die()  { printf '%s✗%s %s\n' "$R" "$N" "$*" >&2; exit 1; }

BUNDLES="appimage,deb"
DO_DEV=0
ASSUME_YES=0
OPEN_OUT=0

while [ $# -gt 0 ]; do
  case "$1" in
    --portable|--no-bundle) BUNDLES="" ;;
    --dev) DO_DEV=1 ;;
    --all-bundles) BUNDLES="appimage,deb,rpm" ;;
    -y|--yes) ASSUME_YES=1 ;;
    --open) OPEN_OUT=1 ;;
    -h|--help)
      sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
      exit 0 ;;
    *) die "unknown option: $1  (try --help)" ;;
  esac
  shift
done

say "${B}SH.MD${N} ${D}· lean markdown editor · linux build${N}"

# ─── system packages ────────────────────────────────────────────────────────
step "checking system libraries"

PKGS_APT="libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev"
PKGS_DNF="webkit2gtk4.1-devel openssl-devel curl wget file libxdo-devel libappindicator-gtk3-devel librsvg2-devel gcc-c++ make"
PKGS_PAC="webkit2gtk-4.1 base-devel curl wget file openssl libxdo libappindicator-gtk3 librsvg"
PKGS_ZYP="webkit2gtk4.1-devel libopenssl-devel curl wget file libxdo-devel libappindicator3-1 librsvg2-devel gcc-c++ make"

install_hint() {
  if   command -v apt-get >/dev/null 2>&1; then echo "sudo apt-get update && sudo apt-get install -y $PKGS_APT"
  elif command -v dnf     >/dev/null 2>&1; then echo "sudo dnf install -y $PKGS_DNF"
  elif command -v pacman  >/dev/null 2>&1; then echo "sudo pacman -S --needed --noconfirm $PKGS_PAC"
  elif command -v zypper  >/dev/null 2>&1; then echo "sudo zypper install -y $PKGS_ZYP"
  else echo ''; fi
}

missing=0
command -v pkg-config >/dev/null 2>&1 || missing=1
if [ "$missing" = 0 ]; then
  for lib in webkit2gtk-4.1 gtk+-3.0 libsoup-3.0; do
    pkg-config --exists "$lib" 2>/dev/null || missing=1
  done
fi

if [ "$missing" = 1 ]; then
  CMD="$(install_hint)"
  [ -n "$CMD" ] || die "Could not detect your package manager. Install webkit2gtk 4.1 dev packages, then rerun."
  warn "missing WebKitGTK / GTK development libraries"
  say  "  $CMD"
  RUNIT=0
  if [ "$ASSUME_YES" = 1 ]; then
    RUNIT=1
  elif [ -t 0 ]; then
    printf 'Install them now? [Y/n] '
    read -r reply || true
    case "${reply:-y}" in y|Y|yes|YES|'') RUNIT=1 ;; esac
  fi
  if [ "$RUNIT" = 1 ]; then
    command -v sudo >/dev/null 2>&1 || die "sudo not found — run the command above as root, then rerun."
    bash -c "$CMD" || die "package installation failed"
    ok "system libraries installed"
  else
    die "cannot build without them"
  fi
else
  ok "system libraries present"
fi

# ─── rust ───────────────────────────────────────────────────────────────────
step "checking rust"
if ! command -v cargo >/dev/null 2>&1; then
  if [ -x "$HOME/.cargo/bin/cargo" ]; then
    # shellcheck disable=SC1091
    . "$HOME/.cargo/env" 2>/dev/null || export PATH="$HOME/.cargo/bin:$PATH"
  else
    warn "rust not found — installing with rustup (one time)"
    command -v curl >/dev/null 2>&1 || die "curl is required to install rust"
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal
    # shellcheck disable=SC1091
    . "$HOME/.cargo/env"
  fi
fi
ok "$(cargo --version)"

# ─── tauri cli ──────────────────────────────────────────────────────────────
tauri() {
  if cargo tauri --version >/dev/null 2>&1; then
    cargo tauri "$@"
  elif command -v npx >/dev/null 2>&1; then
    npx --yes @tauri-apps/cli@^2 "$@"
  else
    warn "installing the Tauri CLI (one time, a few minutes)"
    cargo install tauri-cli --version "^2" --locked
    cargo tauri "$@"
  fi
}

step "checking tauri cli"
if cargo tauri --version >/dev/null 2>&1; then
  ok "$(cargo tauri --version)"
elif command -v npx >/dev/null 2>&1; then
  ok "using npx @tauri-apps/cli (first run downloads it)"
else
  warn "tauri cli not found — will install with cargo (one time)"
fi

# ─── build ──────────────────────────────────────────────────────────────────
if [ "$DO_DEV" = 1 ]; then
  step "starting dev window"
  exec tauri dev
fi

step "building (release profile: lto, size-optimised, stripped)"
if [ -n "$BUNDLES" ]; then
  tauri build --bundles "$BUNDLES"
else
  tauri build --no-bundle
fi

# ─── report ─────────────────────────────────────────────────────────────────
BIN="src-tauri/target/release/shmd"
OUT="src-tauri/target/release/bundle"

printf '\n%s%s%s\n' "$G" "── build complete ──" "$N"
if [ -f "$BIN" ]; then
  printf '  %-14s %s\n' "binary" "$(du -h "$BIN" | cut -f1)  $BIN"
fi
if [ -d "$OUT" ]; then
  while IFS= read -r f; do
    printf '  %-14s %s\n' "$(basename "$(dirname "$f")")" "$(du -h "$f" | cut -f1)  $f"
  done < <(find "$OUT" -maxdepth 2 -type f \( -name '*.AppImage' -o -name '*.deb' -o -name '*.rpm' \) | sort)
fi

if [ "$OPEN_OUT" = 1 ] && [ -d "$OUT" ]; then
  (xdg-open "$OUT" >/dev/null 2>&1 &) || true
fi

printf '\n%snext:%s run ./build.sh --portable to rebuild only the binary%s\n\n' "$D" "$N" "$D$N"
