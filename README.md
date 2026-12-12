# Homelab

My personal homelab. It's where I mess around with networking, virtualisation and Linux admin, break things, and work out how to fix them.

This repo is my notes on what I've built, what went wrong and what I did about it.

**Status:** TODO (e.g. still building, running day to day)

---

## Hardware

### Server

- **Proxmox node `pve`**
  - **CPU:** TODO
  - **RAM:** TODO
  - **Disks:** TODO

### Networking

- TODO: router, switch, APs etc

---

## What's running

Everything runs on one Proxmox node. I've only written up the stuff that runs the network and the infra. There's other stuff on the box (media, game servers etc) that isn't covered here.

| Service | Runs as | What I use it for |
|---|---|---|
| [Proxmox VE](services/proxmox.md) | Host `pve` | Hypervisor for everything below |
| [OPNsense](services/opnsense.md) | VM 112 | Firewall and router |
| [WireGuard](services/wireguard.md) | LXC 100 | VPN back into the network |
| [Tailscale](services/tailscale.md) | LXC 109 | Mesh VPN for remote access |
| [AdGuard Home](services/adguard.md) | LXC 106 | DNS and ad blocking |
| [Cloudflare DDNS](services/cloudflare-ddns.md) | LXC 101 | Keeps my DNS pointed at my home IP |
| [TrueNAS Scale](services/truenas.md) | VM 105 | NAS / file storage |
| [Docker](services/docker.md) | VM 103 | Containers that don't get their own LXC |

---

## Network

TODO: diagram goes here.

TODO: VLANs, subnets and the main firewall rules. Most of this lives in OPNsense, see [opnsense.md](services/opnsense.md).

---

## Storage and backups

Proxmox storage is `local`, `local-lvm` and `localnetwork`. RAID / ZFS details are in [proxmox.md](services/proxmox.md) and [truenas.md](services/truenas.md).

TODO: what gets backed up, where to, how often, and the last time I actually tested a restore.

---

## Incidents

Stuff I broke and how I fixed it. Copy [the template](incidents/TEMPLATE.md) to start a new one.

- None written up yet.

---

## Next up

- TODO

---

## Pictures

TODO: photo of the setup, with the month/year it was taken.
