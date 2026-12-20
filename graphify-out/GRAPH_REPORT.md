# Graph Report - homelab  (2026-12-20)

## Corpus Check
- 33 files · ~11,120 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 2, .example 1, .service 1)

## Summary
- 236 nodes · 317 edges · 23 communities (20 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `17ecba1b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- services
- README.md
- app.js
- keyboard.js
- Arr stack: movies, shows, Chinese, anime
- TZ
- YYYY-MM-DD: Short title of what broke
- About Me
- seerr
- TODO date: AdGuard LXC ate every free IP on the network
- Proxmox VE
- touchscreen
- Touchscreen
- Cloudflare DDNS
- OPNsense
- TrueNAS Scale
- WireGuard
- sonarr
- manifest.json
- kiosk.sh
- CLAUDE.md
- .claude/CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `Arr stack: movies, shows, Chinese, anime` - 14 edges
2. `About Me` - 10 edges
3. `applyLanguage()` - 9 edges
4. `press()` - 9 edges
5. `seerr` - 8 edges
6. `buildTile()` - 8 edges
7. `YYYY-MM-DD: Short title of what broke` - 8 edges
8. `TODO date: AdGuard LXC ate every free IP on the network` - 8 edges
9. `Proxmox VE` - 8 edges
10. `Touchscreen` - 8 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (23 total, 3 thin omitted)

### Community 0 - "services"
Cohesion: 0.07
Nodes (27): container_name, image, ports, restart, volumes, container_name, image, ports (+19 more)

### Community 1 - "README.md"
Cohesion: 0.08
Nodes (18): AdGuard Home, How it's set up, Notes / TODO, Things that have gone wrong, What it does, Why I run it, Docker, How it's set up (+10 more)

### Community 2 - "app.js"
Cohesion: 0.25
Nodes (19): applyLanguage(), buildRailButton(), buildTile(), closeApp(), findApp(), goHome(), icon(), loadApp() (+11 more)

### Community 3 - "keyboard.js"
Cohesion: 0.25
Nodes (19): backspace(), build(), deepActiveElement(), dock(), enter(), fireKey(), hide(), insertText() (+11 more)

### Community 4 - "Arr stack: movies, shows, Chinese, anime"
Cohesion: 0.14
Nodes (14): 10. Jellyfin (LXC 104), 11. Seerr, 1. Storage on TrueNAS, 2. Mount the share on the Docker VM, 3. Start the stack, 4. qBittorrent, 5. Prowlarr, 6. Custom formats (Radarr and Sonarr) (+6 more)

### Community 5 - "TZ"
Cohesion: 0.39
Nodes (12): environment, PGID, PUID, TORRENTING_PORT, TZ, UMASK, WEBUI_PORT, environment (+4 more)

### Community 6 - "YYYY-MM-DD: Short title of what broke"
Cohesion: 0.18
Nodes (9): Incidents, How I fixed it, Impact, Summary, Timeline, What caused it, What I changed so it doesn't happen again, What I learnt (+1 more)

### Community 7 - "About Me"
Cohesion: 0.18
Nodes (11): About Me, Arr stack, Hardware, Incidents, Network, Project overview, 🚀 Project Status: **IN DEVELOPMENT**, Software and Guides (+3 more)

### Community 8 - "seerr"
Cohesion: 0.22
Nodes (9): LOG_LEVEL, container_name, environment, image, init, ports, restart, volumes (+1 more)

### Community 9 - "TODO date: AdGuard LXC ate every free IP on the network"
Cohesion: 0.25
Nodes (8): How I fixed it, Impact, Summary, Timeline, TODO date: AdGuard LXC ate every free IP on the network, What caused it, What I changed so it doesn't happen again, What I learnt

### Community 10 - "Proxmox VE"
Cohesion: 0.25
Nodes (8): Cluster and quorum, Hardware, Notes / TODO, Proxmox VE, Storage, Things that have gone wrong, Touchscreen kiosk, What it does

### Community 11 - "touchscreen"
Cohesion: 0.25
Nodes (7): services, touchscreen, container_name, image, ports, restart, volumes

### Community 12 - "Touchscreen"
Cohesion: 0.25
Nodes (8): Day to day, Features, How it fits together, Install, Not done yet, Settings, Touchscreen, Troubleshooting

### Community 13 - "Cloudflare DDNS"
Cohesion: 0.29
Nodes (6): Cloudflare DDNS, How it's set up, Notes / TODO, Things that have gone wrong, What it does, Why I run it

### Community 14 - "OPNsense"
Cohesion: 0.29
Nodes (6): How it's set up, Notes / TODO, OPNsense, Things that have gone wrong, What it does, Why I run it

### Community 15 - "TrueNAS Scale"
Cohesion: 0.29
Nodes (6): How it's set up, Notes / TODO, Things that have gone wrong, TrueNAS Scale, What it does, Why I run it

### Community 16 - "WireGuard"
Cohesion: 0.29
Nodes (6): How it's set up, Notes / TODO, Things that have gone wrong, What it does, Why I run it, WireGuard

### Community 17 - "sonarr"
Cohesion: 0.33
Nodes (6): sonarr, container_name, image, ports, restart, volumes

### Community 18 - "manifest.json"
Cohesion: 0.33
Nodes (5): content_scripts, description, manifest_version, name, version

### Community 19 - "kiosk.sh"
Cohesion: 0.70
Nodes (4): kiosk.sh script, start_browser(), start_sway(), watch_for_sleep()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Arr stack: movies, shows, Chinese, anime` connect `Arr stack: movies, shows, Chinese, anime` to `README.md`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `services` be split into smaller, more focused modules?**
  _Cohesion score 0.07142857142857142 - nodes in this community are weakly interconnected._
- **Why does `About Me` connect `About Me` to `README.md`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `README.md` be split into smaller, more focused modules?**
  _Cohesion score 0.08262108262108261 - nodes in this community are weakly interconnected._
- **Why does `services` connect `services` to `seerr`, `sonarr`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Arr stack: movies, shows, Chinese, anime` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._