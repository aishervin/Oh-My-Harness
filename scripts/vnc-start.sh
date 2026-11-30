#!/data/data/com.termux/files/usr/bin/bash
# ☬Exclusive SHΞN™ made — SHΞЯVIN™ | SHΞN™
# Optional mobile-friendly login desktop: Xvnc + Chromium(CDP) + noVNC.
# Use only when bookmarklets are unavailable (phones / Termux / Brave Android).
set -u

CONF="${SHEN_DEEPSEEK_HOME:-$HOME/.config/shen-deepseek}"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}/shen-deepseek"
LOG="${XDG_CACHE_HOME:-$HOME/.cache}/shen-deepseek/log"
PORT="${SHEN_DEEPSEEK_PORT:-8202}"
DISP="${SHEN_DEEPSEEK_DISPLAY:-:1}"
RFB_PORT="${SHEN_DEEPSEEK_RFB_PORT:-5901}"
VNC_PORT="${SHEN_DEEPSEEK_VNC_PORT:-6080}"
CDP_PORT="${SHEN_DEEPSEEK_CDP_PORT:-9222}"
VNC_PASS="${SHEN_DEEPSEEK_VNC_PASS:-dsvnc2026}"

mkdir -p "$CONF" "$DATA/chrome-profile" "$LOG" "$CONF/skills"

say(){ printf '[shen-vnc] %s\n' "$*"; }

# 1) VNC auth file (idempotent)
if [ ! -f "$CONF/vnc.pass" ]; then
  if command -v vncpasswd >/dev/null 2>&1; then
    printf '%s\n%s\n' "$VNC_PASS" "$VNC_PASS" | vncpasswd -f > "$CONF/vnc.pass"
  else
    say "WARNING: vncpasswd not found — starting VNC without auth (loopback only)"
    : > "$CONF/vnc.pass"
  fi
  chmod 600 "$CONF/vnc.pass"
fi
AUTH_ARG="SecurityTypes=VncAuth PasswordFile=$CONF/vnc.pass"
[ -s "$CONF/vnc.pass" ] || AUTH_ARG="SecurityTypes=None"

# 2) Xvnc
if ! pgrep -f "^Xvnc $DISP" >/dev/null 2>&1; then
  setsid nohup Xvnc "$DISP" -geometry 1440x900 -depth 24 -nolisten tcp \
    $AUTH_ARG rfbport="$RFB_PORT" \
    >"$LOG/xvnc.log" 2>&1 < /dev/null &
  echo $! > "$CONF/xvnc.pid"
  sleep 2
fi
say "Xvnc $DISP / RFB $RFB_PORT $(pgrep -f "^Xvnc $DISP" >/dev/null && echo OK || echo FAIL)"

export DISPLAY="$DISP"

# 3) window manager (optional)
if command -v openbox >/dev/null 2>&1 && ! pgrep -x openbox >/dev/null 2>&1; then
  setsid nohup openbox >"$LOG/openbox.log" 2>&1 < /dev/null &
  echo $! > "$CONF/openbox.pid"
fi

# 4) Chromium with CDP, pointed at DeepSeek
if ! curl -sf -m 2 "http://127.0.0.1:$CDP_PORT/json/version" >/dev/null 2>&1; then
  setsid nohup chromium-browser \
    --no-sandbox --disable-gpu --disable-dev-shm-usage --disable-software-rasterizer \
    --remote-debugging-port="$CDP_PORT" --remote-allow-origins='*' \
    --user-data-dir="$DATA/chrome-profile" \
    --no-first-run --no-default-browser-check --disable-features=Translate \
    --window-size=1440,860 \
    "https://chat.deepseek.com/" >"$LOG/chromium.log" 2>&1 < /dev/null &
  echo $! > "$CONF/chromium.pid"
fi
sleep 3
say "Chromium CDP $CDP_PORT $(curl -sf -m 3 "http://127.0.0.1:$CDP_PORT/json/version" >/dev/null && echo OK || echo FAIL)"

# 5) noVNC web gateway (reachable from the phone's own browser)
if ! curl -sf -m 2 "http://127.0.0.1:$VNC_PORT/vnc.html" >/dev/null 2>&1; then
  NOVNC_DIR=""
  for d in "$HOME/.local/share/noVNC" "$HOME/.local/share/novnc" \
           "$PREFIX/share/novnc" "/usr/share/novnc"; do
    [ -d "$d" ] && { NOVNC_DIR="$d"; break; }
  done
  WS_DIR=""
  for d in "$HOME/.local/share/websockify" "$PREFIX/lib/python3.11/site-packages" \
           "$PREFIX/lib/python3.12/site-packages"; do
    [ -d "$d" ] && { WS_DIR="$d"; break; }
  done
  if [ -n "$NOVNC_DIR" ] && [ -n "$WS_DIR" ]; then
    setsid nohup env PYTHONPATH="$WS_DIR" python3 -m websockify \
      --web "$NOVNC_DIR" "$VNC_PORT" 127.0.0.1:"$RFB_PORT" \
      >"$LOG/novnc.log" 2>&1 < /dev/null &
    echo $! > "$CONF/novnc.pid"
  else
    say "WARNING: noVNC/websockify not installed — use a native VNC client on :$RFB_PORT"
  fi
fi
sleep 1
say "noVNC $VNC_PORT $(curl -sf -m 3 "http://127.0.0.1:$VNC_PORT/vnc.html" >/dev/null && echo OK || echo FAIL)"

# 6) Make sure the Python bridge is up
if ! curl -sf -m 3 "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; then
  say "Bridge is down — run install.sh first"
fi

echo
echo "☬ Open in the phone browser:  http://127.0.0.1:$VNC_PORT/vnc.html"
echo "  VNC password: $VNC_PASS"
echo "  Log in to DeepSeek in the Chromium window, then run:"
echo "    node \"$CONF/capture.mjs\""
echo
say "Done."
