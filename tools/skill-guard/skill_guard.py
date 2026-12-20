#!/usr/bin/env python3
"""skill-guard: scan Claude Code skills with NVIDIA SkillSpector before they're trusted.

Finds every skill (a folder with a SKILL.md) under the Claude config folder
(~/.claude/skills and ~/.claude/plugins), and scans the ones that are new or
changed since the last run with `skillspector scan --no-llm`. Results are
cached by content hash, so an unchanged skill is never scanned twice.

Modes:
  skill_guard.py                 scan new/changed skills, print a report
  skill_guard.py --all           rescan everything, ignoring the cache
  skill_guard.py PATH [PATH...]  scan only these skill folders (e.g. before installing one)
  skill_guard.py --hook          SessionStart hook: same as the default, but time-boxed,
                                 quiet when nothing changed, and never fails the session
  skill_guard.py --install-hook  register --hook as a SessionStart hook in ~/.claude/settings.json

Static mode (--no-llm) keeps skill contents on this machine. SkillSpector's
static rules are noisy (an `rm -f tmpfile` in a doc counts as HIGH), so the
report leads with the findings that matter most: CRITICAL ones, YARA matches,
prompt injection, exfiltration and tainted credential flows. Everything else is
counted, and the full JSON is kept for a closer look.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

CLAUDE_DIR = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
STATE_DIR = CLAUDE_DIR / "skill-guard"
STATE_FILE = STATE_DIR / "state.json"
REPORT_FILE = STATE_DIR / "last-report.md"
SCAN_ROOTS = [CLAUDE_DIR / "skills", CLAUDE_DIR / "plugins"]
# Folders that hold copies or caches, not skills Claude loads.
SKIP_PARTS = {"node_modules", ".git", "__pycache__", "skill-guard"}

# Finding ids worth a person's attention even in static mode. Prefixes match
# SkillSpector's rule ids: YR = YARA signature, P1/P2 = instruction override,
# E1/E3/E4 = exfiltration, TT = tainted data flow, MP = memory poisoning.
SERIOUS_PREFIXES = ("YR", "P1", "P2", "E1", "E3", "E4", "TT", "MP")
HOOK_BUDGET_SECONDS = 90   # the hook stops starting new scans after this
SCAN_TIMEOUT_SECONDS = 300


def find_skills(roots: list[Path]) -> list[Path]:
    """Every folder under roots that holds a SKILL.md."""
    found = []
    for root in roots:
        if not root.is_dir():
            continue
        for skill_md in root.rglob("SKILL.md"):
            if SKIP_PARTS.isdisjoint(skill_md.parts):
                found.append(skill_md.parent)
    return sorted(set(found))


def hash_dir(folder: Path) -> str:
    """Hash of every file's relative path and bytes, so any edit changes it."""
    digest = hashlib.sha256()
    for path in sorted(p for p in folder.rglob("*") if p.is_file()):
        if not SKIP_PARTS.isdisjoint(path.parts):
            continue
        digest.update(str(path.relative_to(folder)).encode())
        try:
            digest.update(path.read_bytes())
        except OSError:
            digest.update(b"<unreadable>")
    return digest.hexdigest()


def load_state() -> dict:
    try:
        return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(state: dict) -> None:
    STATE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = STATE_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=1), encoding="utf-8")
    tmp.replace(STATE_FILE)


def scan(folder: Path) -> dict:
    """Run SkillSpector on one skill folder and boil the report down."""
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "report.json"
        cmd = ["skillspector", "scan", str(folder), "--no-llm", "--format", "json", "--output", str(out)]
        try:
            # Exit code 1 only means "findings"; the report file is what counts.
            subprocess.run(cmd, capture_output=True, timeout=SCAN_TIMEOUT_SECONDS, check=False)
            report = json.loads(out.read_text(encoding="utf-8"))
        except (OSError, ValueError, subprocess.TimeoutExpired) as err:
            return {"error": f"scan failed: {type(err).__name__}"}
    issues = report.get("issues", [])
    risk = report.get("risk_assessment", {})
    # Keep CRITICAL findings, and HIGH ones from the serious rule families.
    # One line per rule and file: repeats of the same match add nothing.
    serious, seen = [], set()
    for i in issues:
        sev, rule = i.get("severity"), str(i.get("id", ""))
        if not (sev == "CRITICAL" or (sev == "HIGH" and rule.startswith(SERIOUS_PREFIXES))):
            continue
        where_file = i.get("location", {}).get("file")
        if (rule, where_file) in seen:
            continue
        seen.add((rule, where_file))
        serious.append({
            "id": rule,
            "severity": sev,
            "pattern": i.get("pattern"),
            "where": f"{where_file}:{i.get('location', {}).get('start_line')}",
            "finding": str(i.get("finding", ""))[:160],
        })
    counts: dict[str, int] = {}
    for i in issues:
        counts[i.get("severity", "?")] = counts.get(i.get("severity", "?"), 0) + 1
    return {
        "score": risk.get("score"),
        "recommendation": risk.get("recommendation"),
        "counts": counts,
        "serious": serious,
        "scanned_at": time.strftime("%Y-%m-%d %H:%M"),
    }


def render(results: dict[str, dict]) -> str:
    """Markdown report: skills with serious findings first."""
    flagged = {k: v for k, v in results.items() if v.get("serious") or v.get("error")}
    lines = [f"# skill-guard report ({time.strftime('%Y-%m-%d %H:%M')})", ""]
    lines.append(f"Scanned {len(results)} skill(s); {len(flagged)} need a look.")
    for path, res in sorted(results.items(), key=lambda kv: (not kv[1].get("serious"), kv[0])):
        lines.append("")
        lines.append(f"## {path}")
        if res.get("error"):
            lines.append(f"- {res['error']}")
            continue
        lines.append(f"- score {res['score']}/100, {res['recommendation']}, findings {res['counts']}")
        for f in res["serious"]:
            lines.append(f"- **{f['severity']} {f['id']}** {f['pattern']} at `{f['where']}`: `{f['finding']}`")
    return "\n".join(lines) + "\n"


def install_hook() -> None:
    """Add this script as a SessionStart hook in the user's settings.json."""
    settings_path = CLAUDE_DIR / "settings.json"
    try:
        settings = json.loads(settings_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        settings = {}
    command = f'"{sys.executable}" "{Path(__file__).resolve()}" --hook'
    starts = settings.setdefault("hooks", {}).setdefault("SessionStart", [])
    if any("skill_guard.py" in h.get("command", "") for entry in starts for h in entry.get("hooks", [])):
        print(f"skill-guard hook already in {settings_path}")
        return
    starts.append({"matcher": "startup", "hooks": [{"type": "command", "command": command, "timeout": 120}]})
    if settings_path.exists():
        shutil.copy2(settings_path, settings_path.with_suffix(".json.bak"))
    settings_path.write_text(json.dumps(settings, indent=2), encoding="utf-8")
    print(f"Added skill-guard SessionStart hook to {settings_path}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("paths", nargs="*", type=Path, help="skill folders to scan (default: all installed)")
    parser.add_argument("--all", action="store_true", help="rescan everything, ignoring the cache")
    parser.add_argument("--hook", action="store_true", help="run as a SessionStart hook")
    parser.add_argument("--install-hook", action="store_true", help="register the SessionStart hook")
    args = parser.parse_args()

    if args.install_hook:
        install_hook()
        return 0
    if shutil.which("skillspector") is None:
        if not args.hook:
            print("skillspector not found: uv tool install --python 3.13 skillspector", file=sys.stderr)
        return 0 if args.hook else 2

    state = load_state()
    targets = [p.resolve() for p in args.paths] or find_skills(SCAN_ROOTS)
    started, results, skipped = time.monotonic(), {}, 0
    for folder in targets:
        key, digest = str(folder), hash_dir(folder)
        if not args.all and not args.paths and state.get(key, {}).get("hash") == digest:
            continue  # unchanged since its last scan
        if args.hook and time.monotonic() - started > HOOK_BUDGET_SECONDS:
            skipped += 1  # picked up next session
            continue
        res = scan(folder)
        results[key] = res
        if "error" not in res:
            state[key] = {"hash": digest, **res}
    save_state(state)

    if not results:
        if not args.hook:
            print("No new or changed skills since the last scan.")
        return 0
    report = render(results)
    REPORT_FILE.write_text(report, encoding="utf-8")
    flagged = [k for k, v in results.items() if v.get("serious") or v.get("error")]
    if args.hook:
        # SessionStart stdout reaches Claude, so keep it short and actionable.
        if flagged:
            print(f"skill-guard: SkillSpector flagged {len(flagged)} new or changed skill(s): "
                  + ", ".join(Path(k).name for k in flagged)
                  + f". Tell the user and point them to {REPORT_FILE} before using these skills.")
        if skipped:
            print(f"skill-guard: {skipped} skill(s) left to scan next session.")
        return 0
    print(report)
    return 1 if flagged else 0


if __name__ == "__main__":
    sys.exit(main())
