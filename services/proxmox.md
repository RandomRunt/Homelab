# Proxmox VE

**Runs as:** bare metal, node `pve`

## What it does

Hypervisor for everything else. Runs the LXCs and VMs.

## Hardware

See the hardware list in the [README](../README.md#hardware). TODO: which box `pve` is.

## Storage

| Storage | What it's for |
|---|---|
| `local` | TODO |
| `local-lvm` | TODO |
| `localnetwork` | TODO |

RAID / ZFS layout: TODO

## Cluster and quorum

Three node cluster on `pve1`, `pve2` and `pve3`. To reinstall one of them over the network, see [pxe/README.md](../pxe/README.md).

TODO: how `pve` fits in, and how quorum is handled.

## Touchscreen kiosk

The host also drives the 1080p touchscreen on its USB-C port, because a display can only be driven by the machine it is plugged into. It runs Sway and Chromium full screen as the `kiosk` user, showing the page served by the Docker VM. Setup and settings are in [touchscreen/README.md](../touchscreen/README.md#running-it-on-the-homelab).

| Thing | Where |
|---|---|
| Service | `touchscreen-kiosk.service` |
| Start script | `/usr/local/bin/touchscreen-kiosk` |
| Settings (page address, screen, sleep time) | `/etc/default/touchscreen-kiosk` |
| Touchscreen output | `DP-2` (USB-C) |
| KVM output | `HDMI-A-1`, blank while the kiosk is in front. Ctrl+Alt+F2 gives a login prompt, Ctrl+Alt+F1 goes back |
| Logs | `journalctl -u touchscreen-kiosk -b` |

## Things that have gone wrong

None written up yet. Link incidents here as they happen.

## Notes / TODO

TODO
