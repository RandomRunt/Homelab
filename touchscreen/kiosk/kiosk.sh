#!/bin/sh
# Runs the touchscreen kiosk: Sway (a small display program) showing Chromium
# full screen on the touchscreen page, with the screen put to sleep when idle.
# Started by touchscreen-kiosk.service; see ../README.md.
#
# Settings come from /etc/default/touchscreen-kiosk:
#   TOUCHSCREEN_URL            address of the page (required)
#   TOUCHSCREEN_OUTPUT         which screen to use, e.g. DP-2. Other screens are
#                              left blank. Unset = use every connected screen.
#   TOUCHSCREEN_SLEEP_MINUTES  minutes without a touch before the screen turns
#                              off. Default 5. 0 = never.
#   TOUCHSCREEN_KEYBOARD       set to off to disable the on-screen keyboard.
#
# This script runs three times: first with no argument to start Sway, then Sway
# runs it again as "touchscreen-kiosk browser" to start Chromium inside it and
# as "touchscreen-kiosk watch" to listen for the page's Sleep button.

if [ -z "$TOUCHSCREEN_URL" ]; then
  echo "TOUCHSCREEN_URL is not set. Add it to /etc/default/touchscreen-kiosk" >&2
  exit 1
fi

SELF="$(readlink -f "$0")"

start_browser() {
  CHROMIUM="$(command -v chromium || command -v chromium-browser)"
  if [ -z "$CHROMIUM" ]; then
    echo "chromium is not installed" >&2
    exit 1
  fi

  # After a power cut or reboot this machine is up before the VM that serves
  # the page. Wait for the page to answer, so the screen does not get stuck on
  # a browser error. The screen stays black while waiting.
  case "$TOUCHSCREEN_URL" in
    http://*|https://*)
      until curl --silent --fail --max-time 3 --output /dev/null "$TOUCHSCREEN_URL"; do
        echo "waiting for $TOUCHSCREEN_URL" >&2
        sleep 3
      done
      ;;
  esac

  # Tell the page it is on the kiosk, so it shows the Sleep button.
  case "$TOUCHSCREEN_URL" in
    *'#'*) PAGE="$TOUCHSCREEN_URL" ;;
    *) PAGE="$TOUCHSCREEN_URL#kiosk" ;;
  esac

  # The on-screen keyboard is a small Chromium add-on. Load it if installed.
  KEYBOARD="${TOUCHSCREEN_KEYBOARD_DIR:-/usr/local/share/touchscreen-kiosk/keyboard}"
  KEYBOARD_FLAGS=""
  if [ "${TOUCHSCREEN_KEYBOARD:-on}" != "off" ] && [ -f "$KEYBOARD/manifest.json" ]; then
    KEYBOARD_FLAGS="--load-extension=$KEYBOARD --disable-features=DisableLoadExtensionCommandLineSwitch"
  fi

  # Restart the browser if it ever exits, without restarting Sway.
  # Stop when Sway has gone (the kiosk was stopped or restarted). Without this
  # check a leftover copy of this loop would keep opening the page in the next
  # kiosk's browser, over and over.
  while [ -S "$SWAYSOCK" ]; do
    "$CHROMIUM" \
      --kiosk \
      --ozone-platform=wayland \
      --no-first-run \
      --noerrdialogs \
      --disable-infobars \
      --disable-session-crashed-bubble \
      --disable-pinch \
      --overscroll-history-navigation=0 \
      --autoplay-policy=no-user-gesture-required \
      --user-data-dir="$HOME/.config/touchscreen-kiosk" \
      $KEYBOARD_FLAGS \
      $TOUCHSCREEN_CHROMIUM_FLAGS \
      "$PAGE"
    echo "chromium exited, starting it again" >&2
    sleep 2
  done
}

# The page's Sleep button puts "[sleep]" in the window title for a moment.
# Sway reports every title change, so watch for that and turn the screen off.
# Asking swayidle to do it (SIGUSR1 = "act as if idle now") means the next
# touch wakes the screen, the same as after the idle timeout.
watch_for_sleep() {
  swaymsg --raw --monitor --type subscribe '["window"]' | while read -r event; do
    case "$event" in
      *'[sleep]'*) pkill -USR1 -u "$(id -u)" -x swayidle ;;
    esac
  done
}

start_sway() {
  if ! command -v sway >/dev/null; then
    echo "sway is not installed" >&2
    exit 1
  fi

  CONFIG="${XDG_RUNTIME_DIR:-/tmp}/touchscreen-kiosk-sway.conf"
  MINUTES="${TOUCHSCREEN_SLEEP_MINUTES:-5}"

  {
    echo "# Written by $SELF on every start. Do not edit; change"
    echo "# /etc/default/touchscreen-kiosk instead."
    echo "xwayland disable"
    echo "default_border none"
    echo "default_floating_border none"
    echo "focus_follows_mouse no"
    echo "seat * hide_cursor 3000"
    echo "output * bg #000000 solid_color"
    echo 'for_window [app_id=".*"] fullscreen enable'

    if [ -n "$TOUCHSCREEN_OUTPUT" ]; then
      # Show the kiosk on one screen only, and send touches to that screen.
      echo "output * disable"
      echo "output $TOUCHSCREEN_OUTPUT enable"
      echo "workspace 1 output $TOUCHSCREEN_OUTPUT"
      echo "input type:touch map_to_output $TOUCHSCREEN_OUTPUT"
      SLEEP_TARGET="$TOUCHSCREEN_OUTPUT"
    else
      SLEEP_TARGET="*"
    fi

    if command -v swayidle >/dev/null; then
      # Turn the screen off after a while without input, and back on at the
      # next touch. Playing video keeps it awake. With the timeout turned off
      # swayidle still runs, with a wait of weeks, for the Sleep button.
      if [ "$MINUTES" -gt 0 ] 2>/dev/null; then SECONDS_IDLE=$((MINUTES * 60)); else SECONDS_IDLE=2000000; fi
      echo "exec swayidle -w timeout $SECONDS_IDLE 'swaymsg \"output $SLEEP_TARGET dpms off\"' resume 'swaymsg \"output $SLEEP_TARGET dpms on\"'"

      echo "exec $SELF watch"
    fi

    echo "exec $SELF browser"
  } > "$CONFIG"

  exec sway --config "$CONFIG"
}

case "$1" in
  browser) start_browser ;;
  watch) watch_for_sleep ;;
  *) start_sway ;;
esac
