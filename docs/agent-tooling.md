# Agent tooling: RTK, Ponytail, Graphify

Coding agents (Claude Code mainly) in this repo use three tools. The repo side is
already set up in `.claude/settings.json`, `.claude/skills/graphify/` and `CLAUDE.md`.
What's left is installing the tools on each machine you code from.

| Tool | What it does | Repo side |
|---|---|---|
| [RTK](https://github.com/rtk-ai/rtk) | Compresses command output (git, tests, ls, grep...) before the agent reads it, so fewer tokens per command. | `PreToolUse` hook on Bash in `.claude/settings.json`, short note in `CLAUDE.md` |
| [Ponytail](https://github.com/DietrichGebert/ponytail) | Makes the agent write the smallest change that works: reuse first, no extra abstractions, keep validation and tests. Adds `/ponytail-review` and `/ponytail-audit`. | Plugin marketplace + `enabledPlugins` in `.claude/settings.json` |
| [Graphify](https://github.com/Graphify-Labs/graphify) | Builds a knowledge graph of the repo so the agent can query it (`graphify query`, `graphify explain`) instead of grepping. Code is parsed locally, no LLM. | `/graphify` skill in `.claude/skills/`, hooks in `.claude/settings.json`, rules in `CLAUDE.md`, graph in `graphify-out/` |

Every hook is wrapped in `command -v`, so on a machine without the tool it does nothing.

## One-time setup on your machine

Windows (PowerShell):

```powershell
winget install rtk-ai.rtk          # RTK
winget install astral-sh.uv        # needed for graphify
uv tool install graphifyy          # Graphify (note the double y)
```

macOS / Linux: `brew install rtk` (or the RTK install script), then `uv tool install graphifyy`.

Check: `rtk gain` shows a savings dashboard (not "command not found"), and `graphify --help` works.

Optional, to have them in every project, not just this one:

```bash
rtk init -g --agent claude         # global RTK hook in ~/.claude/settings.json
graphify install                   # /graphify skill for your user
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
