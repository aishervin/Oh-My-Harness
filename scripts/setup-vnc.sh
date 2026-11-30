#!/data/data/com.termux/files/usr/bin/bash
# ☬Exclusive SHΞN™ made — SHΞЯVIN™ | SHΞN™
# Install everything the mobile VNC login desktop needs, inside the project.
# No third-party browser (Kiwi etc.) and no manual permission hunting required.
set -u

say(){ printf '[shen-setup] %s\n' "$*"; }

if [ -z "${PREFIX:-}" ] || [ ! -d "$PREFIX" ]; then
  say "This script is for Termux/Android only."
  exit 1
fi

# 1) Keep Termux alive in the background (Android kills idle apps otherwise).
if command -v termux-wake-lock >/dev/null 2>&1; then
  termux-wake-lock && say "wake lock acquired"
else
  say "WARNING: termux-wake-lock missing; install termux-tools"
fi

# 2) Repos: x11-repo provides chromium / openbox / tigervnc.
say "enabling x11-repo…"
pkg install -y x11-repo >/dev/null 2>&1 || say "WARNING: could not enable x11-repo"

# 3) Packages (install only what is missing).
for p in tigervnc chromium openbox nodejs-lts python python-pip git termux-tools; do
  if ! pkg list-installed 2>/dev/null | grep -q "^$p/"; then
    say "installing $p…"
    pkg install -y "$p" >/dev/null 2>&1 || say "WARNING: failed to install $p"
  fi
done

# 4) noVNC + websockify from source (no reliable Termux apt package).
SHARE="${XDG_DATA_HOME:-$HOME/.local/share}"
mkdir -p "$SHARE"
if [ ! -d "$SHARE/noVNC" ]; then
  say "fetching noVNC…"
  git clone --depth 1 https://github.com/novnc/noVNC.git "$SHARE/noVNC" || say "WARNING: noVNC clone failed"
fi
if [ ! -d "$SHARE/websockify" ]; then
  say "fetching websockify…"
  git clone --depth 1 https://github.com/novnc/websockify.git "$SHARE/websockify" || say "WARNING: websockify clone failed"
fi

# 5) Battery optimisation: ask Android to let Termux run in the background.
if command -v am >/dev/null 2>&1; then
  am start -a android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS \
    -d package:com.termux >/dev/null 2>&1 \
    || am start -a android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS >/dev/null 2>&1 \
    || true
  say "If Android showed a dialog, choose “Don't optimize” for Termux."
fi

# 6) Final check.
MISSING=""
for b in Xvnc chromium-browser node python3; do
  command -v "$b" >/dev/null 2>&1 || MISSING="$MISSING $b"
done
[ -f "$SHARE/noVNC/vnc.html" ] || MISSING="$MISSING noVNC"
[ -d "$SHARE/websockify/websockify" ] || MISSING="$MISSING websockify"

if [ -n "$MISSING" ]; then
  say "STILL MISSING:$MISSING — check your network / Termux repos and rerun this script."
  exit 2
fi
say "VNC dependencies ready. Now run: bash vnc-start.sh"
