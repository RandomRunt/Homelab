<h1 align="center"> James' Homelab 🖥️ </h1>

<div align="center">
<img alt="GitHub commit activity" src="https://img.shields.io/github/commit-activity/w/RandomRunt/Homelab">
<img alt="GitHub Repo stars" src="https://img.shields.io/github/stars/RandomRunt/Homelab">
</div>

# About Me

My journey into working with computers and technology started with troubleshooting home networking and hosting Minecraft servers on an old pc. That led me to learning about DNS, DHCP, IP routing. Eventually, when I wanted to learn more about servers and related technologies, it led to me starting my own homelab. 

## Project overview

This [HomeLab](https://en.wikipedia.org/wiki/Home_server) project has provided a hands on learning experience to improve my skills and gain practical knowledge through experimentation with different technologies, services and software. 

### 🚀 Project Status: **IN DEVELOPMENT**

## Hardware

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
| [Proxmox VE](services/proxmox.md) | Host `pve` | Hypervisor for everything below |
| [OPNsense](services/opnsense.md) | VM 112 | Firewall and router |
| [WireGuard](services/wireguard.md) | LXC 100 | VPN back into the network |
| [Tailscale](services/tailscale.md) | LXC 109 | Mesh VPN for remote access |
| [AdGuard Home](services/adguard.md) | LXC 106 | DNS and ad blocking |
| [Cloudflare DDNS](services/cloudflare-ddns.md) | LXC 101 | Keeps my DNS pointed at my home IP |
| [TrueNAS Scale](services/truenas.md) | VM 105 | NAS / file storage |
| [Docker](services/docker.md) | VM 103 | Containers that don't get their own LXC |


## Touchscreen

A custom home screen for the 1080p touchscreen on the server's USB-C video output, with buttons for Home Assistant and Jellyfin. Setup is in [touchscreen/README.md](touchscreen/README.md).


## Arr stack

Radarr, Sonarr, Prowlarr, qBittorrent, Bazarr and Seerr on the Docker VM, feeding Jellyfin libraries for movies, shows, Chinese-language movies and shows (Mandarin and Cantonese), and anime, with English and Chinese subtitles. Media lives on TrueNAS. Setup is in [arr/README.md](arr/README.md).


## Network

TODO: diagram goes here.

TODO: VLANs, subnets and the main firewall rules. Most of this lives in OPNsense, see [opnsense.md](services/opnsense.md).


## Storage and backups

Proxmox storage on `pve` is `local`, `local-lvm` and `localnetwork`. RAID / ZFS details are in [proxmox.md](services/proxmox.md) and [truenas.md](services/truenas.md).

TODO: what gets backed up, where to, how often, and the last time I actually tested a restore.


## Software and Guides


| Area | Guide | Purpose |
| --- | --- | --- |
| Virtualisation | [Proxmox](services/proxmox.md) | Hosts and three-node cluster |
| Networking | [OPNsense](services/opnsense.md) | Router/firewall plan |
| Remote access | [WireGuard](services/wireguard.md) | VPN access |
| Containers | [Docker](services/docker.md) | Application hosting |
| Automation | [[Jenkins_Setup]] | CI/CD |
| Monitoring | [[Telegraf_Config]], [[VictoriaMetrics_Config]] | Metrics collection and storage |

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

Coding agents here use RTK, Ponytail and Graphify. What they do and how to install them: [docs/agent-tooling.md](docs/agent-tooling.md).


## Incidents

Stuff I broke and how I fixed it. Copy [the template](incidents/TEMPLATE.md) to start a new one.

- [AdGuard LXC ate every free IP on the network](incidents/adguard-dhcp-ip-exhaustion.md)
