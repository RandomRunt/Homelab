# Touchscreen

A home screen for the 1080p touchscreen plugged into the server's USB-C video output. It shows one big button per app and opens each app full height next to a navigation rail, so **Home** is always in the same place.

![Home screen](docs/home.png)

| Button | What it does |
|---|---|
| Home Assistant | Opens the Home Assistant dashboard |
| Jellyfin | Opens the Jellyfin web client so you can browse and play from the server |
| Music | Placeholder for the local music library. Shows "Coming soon" until it gets a URL |
| Happy 73rd Birthday | Temporary fun button. Shows a birthday message. Delete its block in `config.js` to remove it |

It is plain HTML, CSS and JavaScript. There is no build step and nothing to install for the page itself.

## Settings

There are two settings files:

| File | What goes in it | In git? |
|---|---|---|
| [`config.js`](config.js) | The list of buttons, their names and icons, default language and clock format | Yes |
| `config.local.js` | Your own network's addresses | No, it stays on your machine |

Create your local file from the example and put your addresses in it:

```sh
cp config.local.example.js config.local.js
nano config.local.js
```

```js
window.TOUCHSCREEN_LOCAL = {
  urls: {
    homeassistant: "http://192.168.1.22:8123",
    jellyfin: "http://192.168.1.24:8096",
  },
};
```

- Each line under `urls` is an app's `id` from `config.js` and the address you use for it on the LAN. Use IP addresses rather than `.local` names, which only resolve if the kiosk machine has mDNS (Avahi) set up.
- Keeping addresses in `config.local.js` means `git pull` never overwrites or conflicts with them.
- In `config.js`, an app with `url: null` shows as "Coming soon". When the music library exists (Navidrome, Jellyfin's music view, anything with a web UI), add `music: "http://..."` to your local file and the button starts working.
- Add another block to `apps` in `config.js` to get another button.
- `clock24h` switches between 18:30 and 6:30 pm.

Restart the kiosk after editing (`systemctl restart touchscreen-kiosk` on the host), or refresh the page in a normal browser. There is nothing to rebuild.

## Language

The button with the globe switches between English and Simplified Chinese. It is in the top right of the home screen and on the rail when an app is open, and the choice is remembered across restarts. `language` in `config.js` sets which one the screen starts in the first time.

The switch only changes this page's own text. Home Assistant and Jellyfin keep whatever language is set in their own user settings.

Button names, descriptions and messages in `config.js` take either plain text or both languages: `name: { en: "Music", zh: "音乐" }`.

## How it behaves

- Each tile shows **Ready** or **Not responding**, rechecked every 30 seconds.
- Opening an app that is down shows a plain message with **Try again** and **Back to home** instead of a browser error page.
- Apps stay loaded when you go home or switch, so you return to where you were. **Reload** on the rail restarts the app you are looking at if it gets stuck.

## One-time setup on the services

**Home Assistant** refuses to load inside another page by default. Add this to `configuration.yaml` and restart Home Assistant:

```yaml
http:
  use_x_frame_options: false
```

Without it the Home Assistant button opens to a "refused to connect" page.

**Jellyfin** normally works as is. If it comes up blank and you run it behind a reverse proxy, check the proxy is not adding an `X-Frame-Options` or `frame-ancestors` header.

**Signing in.** You sign in to each app once and the kiosk browser remembers it. Use the on-screen keyboard, or plug in a USB keyboard.

## Try it on any computer

Open `index.html` in a browser, or serve the folder:

```sh
cd touchscreen
python3 -m http.server 8080
```

## Running it on the homelab

The setup has two halves, on two machines:

```
 Docker VM                               Proxmox host (the screen plugs in here)
 ┌──────────────────────────┐            ┌──────────────────────────────┐
 │ nginx container          │   http     │ Sway + Chromium, full screen │
 │ serves this folder :8080 │ ─────────> │ shows http://docker-vm:8080  │
 └──────────────────────────┘            └──────────────────────────────┘
```

- **The page is served from Docker**, like any other service. This folder is mounted into a small nginx container, so updating is `git pull`.
- **The screen is driven by the Proxmox host**, because a display needs the machine its cable is plugged into. A container or an ordinary VM has no screen. The host gets only a few packages: [Sway](https://swaywm.org) (a small display program, set up here to show exactly one app), `swayidle` (turns the screen off when nobody is using it), Chromium, and a font for Chinese text. No desktop, and no copy of this repo.

> Running on the real hardware since 2026-12-18: Proxmox VE 8 (Debian 12, Sway 1.7), touchscreen on USB-C (`DP-2`) with a KVM on HDMI.

### Part 1: serve the page (on the Docker VM)

1. Get the repo and create your local settings (see [Settings](#settings)):

   ```sh
   git clone https://github.com/RandomRunt/Homelab.git ~/homelab
   cd ~/homelab/touchscreen
   cp config.local.example.js config.local.js
   nano config.local.js
   ```

2. Start the container:

   ```sh
   docker compose up -d
   ```

   It serves on port 8080. If something else on the VM already uses 8080, pick another port first with `echo "TOUCHSCREEN_PORT=8090" > .env`.

3. Check it from any computer on the LAN: open `http://<docker VM address>:8080`. You should see the home screen, and both tiles should say **Ready**.

### Part 2: show it on the screen (on the Proxmox host)

Run these as root on the host the screen is plugged into.

1. Check the host can see the screen. One of the outputs should say `connected`:

   ```sh
   grep . /sys/class/drm/card*-*/status
   ```

   If the list is empty, or the graphics card is passed through to a VM, the host cannot draw on the screen and these steps will not work as they are.

2. Install the pieces. **Read apt's summary before saying yes.** It should only list new packages. If it offers to *remove* anything, especially `proxmox-ve`, answer no and stop.

   ```sh
   apt update
   apt install --no-install-recommends sway swayidle swaybg
   apt install chromium fonts-noto-cjk curl
   ```

3. Create a user that only runs the kiosk, so the browser never runs as root:

   ```sh
   useradd -m -G video,input,render kiosk
   ```

4. Install the start script and the service, and tell it where the page is:

   ```sh
   BASE=https://raw.githubusercontent.com/RandomRunt/Homelab/main/touchscreen/kiosk
   curl -fsSL $BASE/kiosk.sh -o /usr/local/bin/touchscreen-kiosk
   chmod +x /usr/local/bin/touchscreen-kiosk
   curl -fsSL $BASE/touchscreen-kiosk.service -o /etc/systemd/system/touchscreen-kiosk.service
   echo 'TOUCHSCREEN_URL=http://<docker VM address>:8080' > /etc/default/touchscreen-kiosk

   mkdir -p /usr/local/share/touchscreen-kiosk/keyboard
   curl -fsSL $BASE/keyboard/manifest.json -o /usr/local/share/touchscreen-kiosk/keyboard/manifest.json
   curl -fsSL $BASE/keyboard/keyboard.js -o /usr/local/share/touchscreen-kiosk/keyboard/keyboard.js
   ```

   The last three lines install the on-screen keyboard. Leave them out if you do not want it.

5. If more than one screen is plugged into the host (a KVM or a TV as well as the touchscreen), say which one is the touchscreen. Step 1 listed the names; USB-C screens show up as `DP-…`:

   ```sh
   echo 'TOUCHSCREEN_OUTPUT=DP-2' >> /etc/default/touchscreen-kiosk
   ```

   The kiosk then uses only that screen and leaves the others blank. Skip this with a single screen.

6. Start it, now and on every boot:

   ```sh
   systemctl daemon-reload
   systemctl enable --now touchscreen-kiosk
   ```

The page should appear within a few seconds. After a reboot the screen stays black until the Docker VM has started and the page answers, then it appears by itself.

What this changes on the host: the packages from step 2, the `kiosk` user, the three files from step 4, and the first text console (tty1), which the kiosk takes over. With a keyboard plugged in, Ctrl+Alt+F2 still gives a login prompt (on every screen, Ctrl+Alt+F1 goes back to the kiosk), and SSH and the Proxmox web interface are not affected. To undo all of it: `systemctl disable --now touchscreen-kiosk`, and the login prompt returns to the screen.

**On-screen keyboard.** Tapping a text field in any app brings up a keyboard along the bottom of the screen. **123** switches to numbers and symbols, **▼** hides it, and holding **⌫** keeps deleting. If the field is low on the screen the keyboard appears at the top instead, so it never covers what you are typing. It is English only for now. It is a small Chromium add-on in [`kiosk/keyboard/`](kiosk/keyboard), loaded by the start script. To turn it off, add `TOUCHSCREEN_KEYBOARD=off` to `/etc/default/touchscreen-kiosk` and restart the kiosk.

**Screen sleep.** The screen turns off after 5 minutes without a touch and back on at the next one. The **Sleep** button (top right of the home screen, and on the rail) turns it off straight away. The button only appears on the kiosk, not when you open the page on another computer. That first touch also reaches the page, so tap an empty area to wake it. Playing video keeps the screen awake. To change the time, add a line such as `TOUCHSCREEN_SLEEP_MINUTES=10` to `/etc/default/touchscreen-kiosk` (0 means never) and restart the kiosk.

**Touch not working?** The USB-C cable has to carry USB data as well as video (most portable touchscreens do this over one cable, some need a second USB cable). Check whether the host sees a touch device:

```sh
apt install libinput-tools
libinput list-devices | grep -i -B2 -A6 touch
```

**Picture rotated?** Add a line such as `echo "output DP-2 transform 90"` next to the other `echo "output ..."` lines in `/usr/local/bin/touchscreen-kiosk`.

### Useful afterwards

| Task | Where | Command |
|---|---|---|
| Update the page to the latest version | Docker VM | `git -C ~/homelab pull`, then restart the kiosk |
| See the web server's log | Docker VM | `docker logs touchscreen` |
| Restart the kiosk | Proxmox host | `systemctl restart touchscreen-kiosk` |
| See why the kiosk did not start | Proxmox host | `journalctl -u touchscreen-kiosk -b` |
| Turn the kiosk off | Proxmox host | `systemctl disable --now touchscreen-kiosk` |

## Not done yet

- Music library (the button is a placeholder).
- Typing Chinese on the on-screen keyboard.
