# Agent tooling: RTK, Ponytail, Graphify, SkillSpector

Coding agents (Claude Code mainly) in this repo use three tools, and every skill they load is
checked with a fourth. The repo side is
already set up in `.claude/settings.json`, `.claude/skills/graphify/` and `CLAUDE.md`.
What's left is installing the tools on each machine you code from.

| Tool | What it does | Repo side |
|---|---|---|
| [RTK](https://github.com/rtk-ai/rtk) | Compresses command output (git, tests, ls, grep...) before the agent reads it, so fewer tokens per command. | `PreToolUse` hook on Bash in `.claude/settings.json`, short note in `CLAUDE.md` |
| [Ponytail](https://github.com/DietrichGebert/ponytail) | Makes the agent write the smallest change that works: reuse first, no extra abstractions, keep validation and tests. Adds `/ponytail-review` and `/ponytail-audit`. | Plugin marketplace + `enabledPlugins` in `.claude/settings.json` |
| [Graphify](https://github.com/Graphify-Labs/graphify) | Builds a knowledge graph of the repo so the agent can query it (`graphify query`, `graphify explain`) instead of grepping. Code is parsed locally, no LLM. | `/graphify` skill in `.claude/skills/`, hooks in `.claude/settings.json`, rules in `CLAUDE.md`, graph in `graphify-out/` |
| [SkillSpector](https://github.com/NVIDIA/SkillSpector) (NVIDIA) | Security scanner for agent skills: prompt injection, exfiltration, risky code, YARA signatures. | `tools/skill-guard/` scans new or changed skills at session start (`SessionStart` hook) |

Every hook is wrapped in `command -v`, so on a machine without the tool it does nothing.

## One-time setup on your machine

Windows (PowerShell):

```powershell
winget install rtk-ai.rtk          # RTK
winget install astral-sh.uv        # needed for graphify
uv tool install graphifyy          # Graphify (note the double y)
uv tool install --python 3.13 skillspector   # SkillSpector
```

macOS / Linux: `brew install rtk` (or the RTK install script), then `uv tool install graphifyy`
and `uv tool install --python 3.13 skillspector`.

Check: `rtk gain` shows a savings dashboard (not "command not found"), `graphify --help` works, and `skillspector --version` prints a version.

Optional, to have them in every project, not just this one:

```bash
rtk init -g --agent claude         # global RTK hook in ~/.claude/settings.json
graphify install                   # /graphify skill for your user
python tools/skill-guard/skill_guard.py --install-hook   # scan skills in every project
```

Ponytail needs nothing extra: the first time you open this repo in Claude Code it
asks to trust the `ponytail` marketplace and install the plugin. Say yes. To install
it by hand: `/plugin marketplace add DietrichGebert/ponytail`, then
`/plugin install ponytail@ponytail`.

## Keeping the graph fresh

`graphify-out/graph.json` and `GRAPH_REPORT.md` are committed. After code changes run
`graphify update .` (local, free). To rebuild it on every commit and checkout, run
`graphify hook install` once per clone. `/graphify .` in Claude Code does a fuller build
that also reads the Markdown docs with the model.

## Checking skills with SkillSpector

`tools/skill-guard/skill_guard.py` finds every skill under `~/.claude/skills` and
`~/.claude/plugins`, and runs `skillspector scan --no-llm` on the ones that are new or
changed since the last run (it keeps a content hash per skill in `~/.claude/skill-guard/`).
The session-start hook gives it 90 seconds, says nothing when nothing changed, and tells
Claude to warn you when a skill is flagged. The full report is in
`~/.claude/skill-guard/last-report.md`.

```bash
python tools/skill-guard/skill_guard.py                 # scan new/changed skills now
python tools/skill-guard/skill_guard.py --all           # rescan everything (about 10 min)
python tools/skill-guard/skill_guard.py path/to/skill   # check a skill before you install it
```

Static scans are noisy: SkillSpector's score hits 100 for most real skills because a doc
that says `rm -f tmp.json` counts as HIGH. The script only raises CRITICAL findings and HIGH
ones from the rule families that matter (YARA, instruction override, exfiltration, tainted
data flows, memory poisoning). Read those by hand before deciding.

`--no-llm` keeps skill contents on your machine. For a second opinion from a model, run
`skillspector scan <skill>` with `SKILLSPECTOR_PROVIDER=claude_cli` (uses your Claude Code
login) or `anthropic` plus `ANTHROPIC_API_KEY`. Static scans still look up dependency
versions on osv.dev.
