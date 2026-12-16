#!/bin/sh
# Starts Chromium full screen on the touchscreen page.
# Run by touchscreen-kiosk.service; see ../README.md.
#
# The page address comes from TOUCHSCREEN_URL, set in /etc/default/touchscreen-kiosk.

if [ -z "$TOUCHSCREEN_URL" ]; then
  echo "TOUCHSCREEN_URL is not set. Add it to /etc/default/touchscreen-kiosk" >&2
  exit 1
fi

CHROMIUM="$(command -v chromium || command -v chromium-browser)"
if [ -z "$CHROMIUM" ]; then
  echo "chromium is not installed" >&2
  exit 1
fi

# After a power cut or reboot this machine is up before the VM that serves the
# page. Wait for the page to answer, so the screen does not get stuck on a
# browser error. The screen stays black while waiting.
case "$TOUCHSCREEN_URL" in
  http://*|https://*)
    until curl --silent --fail --max-time 3 --output /dev/null "$TOUCHSCREEN_URL"; do
      echo "waiting for $TOUCHSCREEN_URL" >&2
      sleep 3
    done
    ;;
esac

exec "$CHROMIUM" \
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
  "$TOUCHSCREEN_URL"
