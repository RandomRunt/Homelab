# Graph Report - Homelab  (2026-12-20)

## Corpus Check
- 35 files · ~15,985 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 3, .example 1, .service 1)

## Summary
- 273 nodes · 375 edges · 22 communities (20 shown, 2 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6f03b034`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- TZ
- README.md
- app.js
- keyboard.js
- Arr stack: movies, shows, Chinese, anime
- skill_guard.py
- YYYY-MM-DD: Short title of what broke
- About Me
- seerr
- Proxmox VE
- Tailscale
- touchscreen
- Touchscreen
- Cloudflare DDNS
- OPNsense
- TrueNAS Scale
- logos/README.md
- manifest.json
- kiosk.sh
- Homelab: notes for coding agents
- Docker

## God Nodes (most connected - your core abstractions)
1. `Arr stack: movies, shows, Chinese, anime` - 14 edges
2. `main()` - 11 edges
3. `About Me` - 11 edges
4. `applyLanguage()` - 9 edges
5. `press()` - 9 edges
6. `scan()` - 8 edges
7. `seerr` - 8 edges
8. `buildTile()` - 8 edges
9. `YYYY-MM-DD: Short title of what broke` - 8 edges
10. `TODO date: AdGuard LXC ate every free IP on the network` - 8 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (22 total, 2 thin omitted)

### Community 0 - "TZ"
Cohesion: 0.06
Nodes (45): container_name, environment, image, ports, restart, volumes, PGID, PUID (+37 more)

### Community 1 - "README.md"
Cohesion: 0.06
Nodes (24): Agent tooling: RTK, Ponytail, Graphify, SkillSpector, Checking skills with SkillSpector, Keeping the graph fresh, One-time setup on your machine, How I fixed it, Impact, Summary, Timeline (+16 more)

### Community 2 - "app.js"
Cohesion: 0.25
Nodes (19): applyLanguage(), buildRailButton(), buildTile(), closeApp(), findApp(), goHome(), icon(), loadApp() (+11 more)

### Community 3 - "keyboard.js"
Cohesion: 0.25
Nodes (19): backspace(), build(), deepActiveElement(), dock(), enter(), fireKey(), hide(), insertText() (+11 more)

### Community 4 - "Arr stack: movies, shows, Chinese, anime"
Cohesion: 0.14
Nodes (14): 10. Jellyfin (LXC 104), 11. Seerr, 1. Storage on TrueNAS, 2. Mount the share on the Docker VM, 3. Start the stack, 4. qBittorrent, 5. Prowlarr, 6. Custom formats (Radarr and Sonarr) (+6 more)

### Community 5 - "skill_guard.py"
Cohesion: 0.14
Nodes (8): find_skills(), hash_dir(), install_hook(), load_state(), main(), render(), save_state(), scan()

### Community 6 - "YYYY-MM-DD: Short title of what broke"
Cohesion: 0.18
Nodes (9): Incidents, How I fixed it, Impact, Summary, Timeline, What caused it, What I changed so it doesn't happen again, What I learnt (+1 more)

### Community 7 - "About Me"
Cohesion: 0.17
Nodes (12): About Me, Agent tooling, Arr stack, Hardware, Incidents, Network, Project overview, 🚀 Project Status: **IN DEVELOPMENT** (+4 more)

### Community 8 - "seerr"
Cohesion: 0.22
Nodes (9): LOG_LEVEL, container_name, environment, image, init, ports, restart, volumes (+1 more)

### Community 9 - "Proxmox VE"
Cohesion: 0.25
Nodes (8): Cluster and quorum, Hardware, Notes / TODO, Proxmox VE, Storage, Things that have gone wrong, Touchscreen kiosk, What it does

### Community 10 - "Tailscale"
Cohesion: 0.29
Nodes (6): How it's set up, Notes / TODO, Tailscale, Things that have gone wrong, What it does, Why I run it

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

### Community 18 - "manifest.json"
Cohesion: 0.33
Nodes (5): content_scripts, description, manifest_version, name, version

### Community 19 - "kiosk.sh"
Cohesion: 0.70
Nodes (4): kiosk.sh script, start_browser(), start_sway(), watch_for_sleep()

### Community 21 - "Homelab: notes for coding agents"
Cohesion: 0.29
Nodes (6): graphify, /graphify skill, Homelab: notes for coding agents, Ponytail, RTK: command output, SkillSpector: skill checks

### Community 23 - "Docker"
Cohesion: 0.33
Nodes (6): Docker, How it's set up, Notes / TODO, Things that have gone wrong, What it does, Why I run it

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Arr stack: movies, shows, Chinese, anime` connect `Arr stack: movies, shows, Chinese, anime` to `README.md`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Should `TZ` be split into smaller, more focused modules?**
  _Cohesion score 0.06280193236714976 - nodes in this community are weakly interconnected._
- **Why does `About Me` connect `About Me` to `README.md`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `README.md` be split into smaller, more focused modules?**
  _Cohesion score 0.06417112299465241 - nodes in this community are weakly interconnected._
- **Should `Arr stack: movies, shows, Chinese, anime` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Should `skill_guard.py` be split into smaller, more focused modules?**
  _Cohesion score 0.14461538461538462 - nodes in this community are weakly interconnected._