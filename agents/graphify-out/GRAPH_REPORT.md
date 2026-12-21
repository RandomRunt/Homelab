# Graph Report - Homelab  (2026-12-21)

## Corpus Check
- 38 files · ~19,475 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 4, .toml 2, .example 1)

## Summary
- 346 nodes · 514 edges · 24 communities (21 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a0b66817`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- TZ
- README.md
- app.js
- keyboard.js
- pxe_server.py
- skill_guard.py
- YYYY-MM-DD: Short title of what broke
- About Me
- seerr
- Agent tooling: RTK, Ponytail, Graphify, SkillSpector
- Tailscale
- touchscreen
- Touchscreen
- Cloudflare DDNS
- OPNsense
- TrueNAS Scale
- logos/README.md
- PXE install: Proxmox VE on the Lenovo Tiny nodes
- manifest.json
- kiosk.sh
- TODO date: AdGuard LXC ate every free IP on the network
- Homelab: notes for coding agents
- render_answer

## God Nodes (most connected - your core abstractions)
1. `proxy_reply()` - 11 edges
2. `serve()` - 11 edges
3. `main()` - 11 edges
4. `applyLanguage()` - 9 edges
5. `press()` - 9 edges
6. `buildTile()` - 8 edges
7. `append_cpio()` - 8 edges
8. `scan()` - 8 edges
9. `seerr` - 8 edges
10. `localized()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `5. Build the boot files` --references--> `serve()`  [INFERRED]
  pxe/README.md → pxe/pxe_server.py

## Import Cycles
- None detected.

## Communities (24 total, 3 thin omitted)

### Community 0 - "TZ"
Cohesion: 0.06
Nodes (45): container_name, environment, image, ports, restart, volumes, PGID, PUID (+37 more)

### Community 1 - "README.md"
Cohesion: 0.05
Nodes (32): 10. Jellyfin (LXC 104), 11. Seerr, 1. Storage on TrueNAS, 2. Mount the share on the Docker VM, 3. Start the stack, 4. qBittorrent, 5. Prowlarr, 6. Custom formats (Radarr and Sonarr) (+24 more)

### Community 2 - "app.js"
Cohesion: 0.25
Nodes (19): applyLanguage(), buildRailButton(), buildTile(), closeApp(), findApp(), goHome(), icon(), loadApp() (+11 more)

### Community 3 - "keyboard.js"
Cohesion: 0.25
Nodes (19): backspace(), build(), deepActiveElement(), dock(), enter(), fireKey(), hide(), insertText() (+11 more)

### Community 4 - "pxe_server.py"
Cohesion: 0.08
Nodes (18): append_cpio(), header(), pad(), boot_file(), build(), dhcp_options(), Handler, load_config() (+10 more)

### Community 5 - "skill_guard.py"
Cohesion: 0.17
Nodes (8): find_skills(), hash_dir(), install_hook(), load_state(), main(), render(), save_state(), scan()

### Community 6 - "YYYY-MM-DD: Short title of what broke"
Cohesion: 0.18
Nodes (9): Incidents, How I fixed it, Impact, Summary, Timeline, What caused it, What I changed so it doesn't happen again, What I learnt (+1 more)

### Community 7 - "About Me"
Cohesion: 0.15
Nodes (13): About Me, Agent tooling, Arr stack, Hardware, Incidents, Network, Project overview, 🚀 Project Status: **IN DEVELOPMENT** (+5 more)

### Community 8 - "seerr"
Cohesion: 0.22
Nodes (9): LOG_LEVEL, container_name, environment, image, init, ports, restart, volumes (+1 more)

### Community 9 - "Agent tooling: RTK, Ponytail, Graphify, SkillSpector"
Cohesion: 0.33
Nodes (5): Agent tooling: RTK, Ponytail, Graphify, SkillSpector, Checking skills with SkillSpector, Keeping the graph fresh, One-time setup on your machine, Where the agent files live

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

### Community 17 - "PXE install: Proxmox VE on the Lenovo Tiny nodes"
Cohesion: 0.08
Nodes (25): 1. Before reinstalling a node that's in the cluster, 2. BIOS settings on the Lenovo Tiny, 3. Addresses, 4. Set up the PXE server on `pve`, 5. Build the boot files, 6. Install, 7. After the install, Boot order (+17 more)

### Community 18 - "manifest.json"
Cohesion: 0.33
Nodes (5): content_scripts, description, manifest_version, name, version

### Community 19 - "kiosk.sh"
Cohesion: 0.70
Nodes (4): kiosk.sh script, start_browser(), start_sway(), watch_for_sleep()

### Community 20 - "TODO date: AdGuard LXC ate every free IP on the network"
Cohesion: 0.25
Nodes (8): How I fixed it, Impact, Summary, Timeline, TODO date: AdGuard LXC ate every free IP on the network, What caused it, What I changed so it doesn't happen again, What I learnt

### Community 21 - "Homelab: notes for coding agents"
Cohesion: 0.29
Nodes (6): graphify, /graphify skill, Homelab: notes for coding agents, Ponytail, RTK: command output, SkillSpector: skill checks

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PXE install: Proxmox VE on the Lenovo Tiny nodes` connect `PXE install: Proxmox VE on the Lenovo Tiny nodes` to `README.md`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `serve()` (e.g. with `serve_proxy_dhcp()` and `serve_tftp()`) actually correct?**
  _`serve()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `TZ` be split into smaller, more focused modules?**
  _Cohesion score 0.06280193236714976 - nodes in this community are weakly interconnected._
- **Why does `About Me` connect `About Me` to `README.md`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `README.md` be split into smaller, more focused modules?**
  _Cohesion score 0.05226480836236934 - nodes in this community are weakly interconnected._
- **Should `pxe_server.py` be split into smaller, more focused modules?**
  _Cohesion score 0.08244680851063829 - nodes in this community are weakly interconnected._
- **Should `PXE install: Proxmox VE on the Lenovo Tiny nodes` be split into smaller, more focused modules?**
  _Cohesion score 0.07666666666666666 - nodes in this community are weakly interconnected._