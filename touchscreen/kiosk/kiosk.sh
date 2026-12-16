#!/bin/sh
# Starts Chromium full screen on the touchscreen page.
# Run by touchscreen-kiosk.service; see ../README.md.

PAGE="${TOUCHSCREEN_PAGE:-file:///opt/homelab/touchscreen/index.html}"

CHROMIUM="$(command -v chromium || command -v chromium-browser)"
if [ -z "$CHROMIUM" ]; then
  echo "chromium is not installed" >&2
  exit 1
fi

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
  "$PAGE"
