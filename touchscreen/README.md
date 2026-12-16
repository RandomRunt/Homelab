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

Everything you would want to change is in [`config.js`](config.js):

```js
{
  id: "jellyfin",
  name: "Jellyfin",
  description: "Films and TV",
  icon: "film",
  url: "http://192.168.1.20:8096",
}
```

- Set `url` for Home Assistant and Jellyfin to the addresses you use on the LAN. The defaults (`homeassistant.local:8123`, `jellyfin.local:8096`) are guesses. IP addresses are the safer choice, because `.local` names only resolve if the kiosk machine has mDNS (Avahi) set up.
- An app with `url: null` shows as "Coming soon". When the music library exists (Navidrome, Jellyfin's music view, anything with a web UI), put its address there and the button starts working.
- Add another block to `apps` to get another button.
- `clock24h` switches between 18:30 and 6:30 pm.

Reload the page or restart the kiosk after editing.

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

**Signing in.** You sign in to each app once and the kiosk browser remembers it. There is no on-screen keyboard yet, so plug in a USB keyboard for the first sign-in. The same applies to typing in Jellyfin's search box.

## Try it on any computer

Open `index.html` in a browser, or serve the folder:

```sh
cd touchscreen
python3 -m http.server 8080
```

## Kiosk mode on the server

This makes the machine boot straight into the page, full screen, with no desktop. It uses [Cage](https://github.com/cage-kiosk/cage), a tiny compositor that runs exactly one app, and Chromium. The steps are for Debian, which is what Proxmox is built on.

> These steps have not been run on the real hardware yet. The page itself was tested in Chromium at 1920x1080.

Which machine: it has to be the one the screen's cable is plugged into. If that is a Proxmox host, this installs a browser on the hypervisor itself. That works and is the simplest route. The cleaner alternative is a small VM with the GPU passed through, which is a lot more setup.

1. Check the screen and touch are seen. The display should light up with the boot console. For touch, the USB-C cable has to carry USB data as well as video (most portable touchscreens do this over one cable, some need a second USB cable).

   ```sh
   apt install libinput-tools
   libinput list-devices | grep -i -B2 -A6 touch
   ```

2. Install the pieces and create a user that only runs the kiosk (`fonts-noto-cjk` is what makes the Chinese text show):

   ```sh
   apt install cage chromium fonts-noto-cjk
   useradd -m -G video,input,render kiosk
   ```

3. Put this repo where the service expects it:

   ```sh
   git clone https://github.com/RandomRunt/Homelab.git /opt/homelab
   ```

   Edit `/opt/homelab/touchscreen/config.js` with your addresses.

4. Install and start the service:

   ```sh
   cp /opt/homelab/touchscreen/kiosk/touchscreen-kiosk.service /etc/systemd/system/
   systemctl daemon-reload
   systemctl set-default graphical.target
   systemctl enable --now touchscreen-kiosk.service
   ```

The page should appear within a few seconds, and again after every reboot.

Useful afterwards:

| Task | Command |
|---|---|
| Restart the kiosk after changing settings | `systemctl restart touchscreen-kiosk` |
| See why it did not start | `journalctl -u touchscreen-kiosk -b` |
| Update to the latest version | `git -C /opt/homelab pull && systemctl restart touchscreen-kiosk` |
| Turn it off | `systemctl disable --now touchscreen-kiosk` |

If the picture is rotated or the wrong size, install `wlr-randr` and add a line such as `wlr-randr --output DP-1 --mode 1920x1080 --transform 90` at the top of `kiosk/kiosk.sh`.

## Not done yet

- Music library (the button is a placeholder).
- On-screen keyboard.
- Dimming or sleeping the screen when idle.
