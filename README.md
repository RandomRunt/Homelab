<h1 align="center"> James' Homelab 🖥️ </h1>

<div align="center">
<img alt="GitHub commit activity" src="https://img.shields.io/github/commit-activity/w/RandomRunt/Homelab">
<img alt="GitHub Repo stars" src="https://img.shields.io/github/stars/RandomRunt/Homelab">
</div>

### 🚀 Project Status: **IN DEVELOPMENT**

# About Me

My journey into working with computers and technology started with troubleshooting home networking and hosting Minecraft servers on an old pc. That led me to learning about DNS, DHCP, IP routing. Eventually, when I wanted to learn more about servers and related technologies, it led to me starting my own homelab. 

## Project overview

This [HomeLab](https://en.wikipedia.org/wiki/Home_server) project has provided a hands on learning experience to improve my skills and gain practical knowledge through experimentation with different technologies, services and software. 

## Hardware

<p align="center">
  <img src="docs/images/hardware.jpg" height="360" alt="My 10 inch rack with the Home Assistant touchscreen on top">
  <img src="docs/images/rack-front.jpg" height="360" alt="Front of the rack: Omada ES208G switch, keystone patch panel and three Lenovo ThinkCentre Tiny PCs">
</p>

**Main Server and NAS**

`pve_main` - **Aoostar WTR Pro**

- CPU: AMD Ryzen 7 5825U
- RAM: 64 GB
- Storage: 2 TB SSD

**Server Cluster**

`pve1` - **Lenovo ThinkCentre M720q Tiny**

- CPU: Intel i5-8400T
- RAM: 16 GB each
- Storage: 256 GB each

`pve2` - **Lenovo ThinkCentre M720q Tiny**

- CPU: Intel i5-8400T
- RAM: 16 GB each
- Storage: 256 GB each

`pve3` - **Lenovo ThinkCentre M710q Tiny**

- CPU: Intel i5-6500T
- RAM: 16 GB
- Storage: 256 GB

**Networking**

**1 × TP-Link Omada ES208G managed switch**

- Ports: 8
- Speed: 1 GbE


## What's running

These are on the Proxmox node `pve`. TODO: which box above this is.

I've only written up the stuff that runs the network and the infra. There's other stuff on there (media, game servers etc) that isn't covered.

| Service | Runs as | What I use it for |
|---|---|---|
| <img src="docs/logos/proxmox.svg" width="20" height="20" alt="Proxmox VE logo"> [Proxmox VE](services/proxmox.md) | Host `pve` | Hypervisor for everything below |
| <img src="docs/logos/opnsense.svg" width="20" height="20" alt="OPNsense logo"> [OPNsense](services/opnsense.md) | VM 112 | Firewall and router |
| <img src="docs/logos/wireguard.svg" width="20" height="20" alt="WireGuard logo"> [WireGuard](services/wireguard.md) | LXC 100 | VPN back into the network |
| <img src="docs/logos/tailscale.svg" width="20" height="20" alt="Tailscale logo"> [Tailscale](services/tailscale.md) | LXC 109 | Mesh VPN for remote access |
| <img src="docs/logos/adguard-home.svg" width="20" height="20" alt="AdGuard Home logo"> [AdGuard Home](services/adguard.md) | LXC 106 | DNS and ad blocking |
| <img src="docs/logos/cloudflare.svg" width="20" height="20" alt="Cloudflare DDNS logo"> [Cloudflare DDNS](services/cloudflare-ddns.md) | LXC 101 | Keeps my DNS pointed at my home IP |
| <img src="docs/logos/truenas-scale.svg" width="20" height="20" alt="TrueNAS Scale logo"> [TrueNAS Scale](services/truenas.md) | VM 105 | NAS / file storage |
| <img src="docs/logos/docker.svg" width="20" height="20" alt="Docker logo"> [Docker](services/docker.md) | VM 103 | Containers that don't get their own LXC |


## Reinstalling the cluster nodes

The Lenovo Tiny nodes reinstall Proxmox over the network with no USB stick: netboot.xyz on the Docker VM boots each node into Proxmox's automated installer, and Wake-on-LAN from `pve` powers them on. Steps are in [pxe/README.md](pxe/README.md).

## Touchscreen

A custom home screen for the 1080p touchscreen on the server's USB-C video output, with buttons for Home Assistant and Jellyfin. Setup is in [touchscreen/README.md](touchscreen/README.md).


## Arr stack

Radarr, Sonarr, Prowlarr, qBittorrent, Bazarr and Seerr on the Docker VM, feeding Jellyfin libraries for movies, shows, Chinese-language movies and shows (Mandarin and Cantonese), and anime, with English and Chinese subtitles. Media lives on TrueNAS. Setup is in [arr/README.md](arr/README.md).


## Network

TODO: diagram goes here.

TODO: VLANs, subnets and the main firewall rules. Most of this lives in OPNsense, see [opnsense.md](services/opnsense.md).


## Storage and backups

Proxmox storage on `pve` is `local`, `local-lvm` and `localnetwork`. RAID / ZFS details are in [proxmox.md](services/proxmox.md) and [truenas.md](services/truenas.md).

TrueNAS holds the media for the arr stack and is where things get backed up to: a receive-only Syncthing copy of `sync-folder`, and a `backups` share the PCs copy chosen folders to every night. Both have snapshots going back two months. Setup is in [truenas/README.md](truenas/README.md).

TODO: off-site copy, Proxmox guest backups, and the last time I actually tested a restore.


## Software and Guides


| Area | Guide | Purpose |
| --- | --- | --- |
| Virtualisation | <img src="docs/logos/proxmox.svg" width="20" height="20" alt="Proxmox logo"> [Proxmox](services/proxmox.md) | Hosts and three-node cluster |
| Networking | <img src="docs/logos/opnsense.svg" width="20" height="20" alt="OPNsense logo"> [OPNsense](services/opnsense.md) | Router/firewall plan |
| Remote access | <img src="docs/logos/wireguard.svg" width="20" height="20" alt="WireGuard logo"> [WireGuard](services/wireguard.md) | VPN access |
| Containers | <img src="docs/logos/docker.svg" width="20" height="20" alt="Docker logo"> [Docker](services/docker.md) | Application hosting |
| Storage and backups | <img src="docs/logos/truenas-scale.svg" width="20" height="20" alt="TrueNAS Scale logo"> [TrueNAS](truenas/README.md) | Media share, Syncthing backup, PC backup share |
| Automation | <img src="docs/logos/jenkins.svg" width="20" height="20" alt="Jenkins logo"> [[Jenkins_Setup]] | CI/CD |
| Monitoring | <img src="docs/logos/telegraf.svg" width="20" height="20" alt="Telegraf logo"> [[Telegraf_Config]], <img src="docs/logos/victoriametrics.svg" width="20" height="20" alt="VictoriaMetrics logo"> [[VictoriaMetrics_Config]] | Metrics collection and storage |

TODO: Jenkins, Telegraf and VictoriaMetrics pages still need writing.

**Future Work:** 
- NGINX Proxy
- Cloudflare Tunnel
- Grafana
- Prometheus
- Forgejo
- Immich
- Tailscale
- UPS shutdown
- Jupyter scratchpad
- local DNS Server
- Dynamic DNS
- NUT on a Raspberry Pi to talk with UPS


## Agent tooling

Coding agents here use RTK, Ponytail and Graphify. What they do and how to install them: [agents/README.md](agents/README.md).


## Incidents

Stuff I broke and how I fixed it. Copy [the template](incidents/TEMPLATE.md) to start a new one.

- [AdGuard LXC ate every free IP on the network](incidents/adguard-dhcp-ip-exhaustion.md)
