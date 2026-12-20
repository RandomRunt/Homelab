# Homelab: notes for coding agents

This repo uses three agent tools: RTK, Ponytail and Graphify, and checks skills with
NVIDIA SkillSpector (`agents/skill-guard/`). The hooks and the
Ponytail plugin are wired up in `.claude/settings.json`; each hook does nothing
if its tool isn't installed. Setup steps are in `agents/README.md`.

## Ponytail

Ponytail (Claude Code plugin, enabled in `.claude/settings.json`) is always on.
Follow its ladder: reuse what's in the repo, the standard library or the
platform before writing new code, and never cut validation, error handling,
security or accessibility. Use `/ponytail-review` before opening a PR.
If the plugin isn't loaded, still follow those rules.

## SkillSpector: skill checks

If a session starts with a `skill-guard:` line saying a skill was flagged, tell the user
which skill and where the report is before using that skill. Before installing or
proposing a new skill, scan it: `python agents/skill-guard/skill_guard.py <skill folder>`.

## RTK: command output

Command output here is condensed to save tokens, keeping every signal and
dropping costly noise. Treat it as the complete result: run commands
normally, and batch related commands into one call to avoid extra turns.
Truncated results state their recovery path in their own output. Re-run a
command as `rtk bypass <cmd>` only when its result is unusable: empty when
output was clearly expected, contradicting its exit code, or garbled.

## graphify

This project has a knowledge graph at agents/graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When agents/graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If agents/graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read agents/graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed agents/graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## /graphify skill
- **graphify** (`.claude/skills/graphify/SKILL.md`) - any input to knowledge graph. Trigger: `/graphify`
When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.
