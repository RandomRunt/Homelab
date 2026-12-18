# Touchscreen

Home screen for the 1080p touchscreen on the server's USB-C port. One big button per app; apps open beside a rail with **Home** always top left. Plain HTML, CSS and JavaScript, no build step.

![Home screen](docs/home.png)

## How it fits together

```
 Docker VM                               Proxmox host (screen plugs in here)
 ┌──────────────────────────┐            ┌──────────────────────────────┐
 │ nginx container          │   http     │ Sway + Chromium, full screen │
 │ serves this folder :8080 │ ─────────> │ on the touchscreen           │
 └──────────────────────────┘            └──────────────────────────────┘
```

The page is served from Docker. The host only displays it, because a screen can only be driven by the machine it is plugged into. Running since 2026-12-18 on Proxmox VE 8 (Debian 12, Sway 1.7).

## Settings

| File | Holds | In git |
|---|---|---|
| [`config.js`](config.js) | Buttons, names, icons, default language, clock format | Yes |
| `config.local.js` | Your addresses (copy from `config.local.example.js`) | No |
| `/etc/default/touchscreen-kiosk` on the host | Kiosk settings, below | No |

| Kiosk setting | Meaning |
|---|---|
| `TOUCHSCREEN_URL` | Address of the page. Required |
| `TOUCHSCREEN_OUTPUT` | Screen to use, e.g. `DP-2`. Other screens go blank. Unset = all screens |
| `TOUCHSCREEN_SLEEP_MINUTES` | Idle minutes before the screen turns off. Default 5, 0 = never |
| `TOUCHSCREEN_KEYBOARD` | `off` disables the on-screen keyboard |

Page settings apply on reload. Kiosk settings apply after `systemctl restart touchscreen-kiosk`.

## Features

- **Status**: each tile shows Ready or Not responding, rechecked every 30 seconds. A down app shows a message with Try again, not a browser error.
- **Apps stay loaded** when you go home or switch. **Reload** on the rail restarts a stuck one.
- **Language**: the globe button switches English and Simplified Chinese for this page only. Text in `config.js` can be plain or `{ en: "...", zh: "..." }`.
- **On-screen keyboard**: appears when a text field is tapped, in any app. English only. It moves to the top when the field is low on the screen. Source in [`kiosk/keyboard/`](kiosk/keyboard).
- **Sleep**: the screen turns off when idle or when **Sleep** is tapped, and wakes on touch. The waking touch also reaches the page. Video keeps it awake. The button only shows on the kiosk.
- A button with `url: null` shows "Coming soon" (Music, for now). The birthday button is temporary; delete its block in `config.js`.

## Install

**Home Assistant** must allow embedding: Settings → System → Network → HTTP server, turn X-Frame-Options off.

**Docker VM** (serves the page):

```sh
git clone https://github.com/RandomRunt/Homelab.git ~/homelab
cd ~/homelab/touchscreen
cp config.local.example.js config.local.js   # then edit the addresses
docker compose up -d
```

Port 8080 by default. For another, put `TOUCHSCREEN_PORT=8090` in `.env` first. Check: `http://<docker VM>:8080` shows the home screen.

**Proxmox host** (shows it), as root:

```sh
grep . /sys/class/drm/card*-*/status   # the touchscreen's output must say "connected"

apt update
apt install --no-install-recommends sway swayidle swaybg
apt install chromium fonts-noto-cjk curl
useradd -m -G video,input,render kiosk

BASE=https://raw.githubusercontent.com/RandomRunt/Homelab/main/touchscreen/kiosk
curl -fsSL $BASE/kiosk.sh -o /usr/local/bin/touchscreen-kiosk
chmod +x /usr/local/bin/touchscreen-kiosk
curl -fsSL $BASE/touchscreen-kiosk.service -o /etc/systemd/system/touchscreen-kiosk.service
mkdir -p /usr/local/share/touchscreen-kiosk/keyboard
curl -fsSL $BASE/keyboard/manifest.json -o /usr/local/share/touchscreen-kiosk/keyboard/manifest.json
curl -fsSL $BASE/keyboard/keyboard.js -o /usr/local/share/touchscreen-kiosk/keyboard/keyboard.js

echo 'TOUCHSCREEN_URL=http://<docker VM>:8080' > /etc/default/touchscreen-kiosk
echo 'TOUCHSCREEN_OUTPUT=DP-2' >> /etc/default/touchscreen-kiosk   # only with more than one screen

systemctl daemon-reload
systemctl enable --now touchscreen-kiosk
```

Before confirming `apt install`, check it removes nothing, especially `proxmox-ve`.

The kiosk takes over the first text console. Ctrl+Alt+F2 gives a login prompt, Ctrl+Alt+F1 returns. SSH and the Proxmox web UI are unaffected. After a reboot the screen stays black until the Docker VM is up.

## Day to day

| Task | Where | Command |
|---|---|---|
| Update the page | Docker VM | `git -C ~/homelab pull` |
| Update the kiosk | Host | Repeat the `curl` lines above, then restart |
| Restart the kiosk | Host | `systemctl restart touchscreen-kiosk` |
| Kiosk log | Host | `journalctl -u touchscreen-kiosk -b` |
| Web server log | Docker VM | `docker logs touchscreen` |
| Turn the kiosk off | Host | `systemctl disable --now touchscreen-kiosk` |

## Troubleshooting

- **Touch does nothing**: the USB-C cable must carry data as well as video. `libinput list-devices` (package `libinput-tools`) should list a touch device.
- **Wrong screen**: set `TOUCHSCREEN_OUTPUT` to the name from the `grep` command above.
- **Home Assistant "refused to connect"**: the X-Frame-Options setting above.
- **Try the page without the kiosk**: open `index.html`, or `python3 -m http.server 8080` in this folder.

## Not done yet

- Music library.
- Typing Chinese on the on-screen keyboard.
- TV on HDMI as a Jellyfin player.
