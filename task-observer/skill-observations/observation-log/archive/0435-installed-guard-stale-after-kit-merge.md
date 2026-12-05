---
id: 435
title: "A kit hook changed on main stays the old copy in ~/.claude/hooks until the installer runs again"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/install-all.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "family: every file install-all.sh copies into ~/.claude (hooks, skills); the guard is the one seen"
area: "no-shores-source, the kit's hooks after merging main mid-session"
date: 2026-11-30
session_context: "Main's 95a6ba227 let one gh read of CI through the guard. After merging main into #301, the read was still refused: the hook runs ~/.claude/hooks/rtk-guard.py, a copy install-all.sh made at session start. Copying the merged file in (the installer's own step) fixed it."
parked_until:
resolved: 2026-12-04
resolution: "post-merge:16 lays the installed guards again from origin/main; Toolkit.md:81 (12-04 review)"
reference:
commands_verified: "gh api repos/webdev689/no-shores-source/commits/e18a4d0ad/check-runs (refused, old copy); cp tools/claude-toolkit/hooks/rtk-guard.py ~/.claude/hooks/rtk-guard.py; same read passed"
---

**Issue:** A session that merges a kit change from main keeps running the kit as it was at session start, with no sign
that the copy is stale; the refusal message it printed was the old one.

**Suggested improvement:** The post-merge hook (or the guard itself) compares `~/.claude/hooks/*.py` with the repo's
`tools/claude-toolkit/hooks/` after a merge and says to re-run install-all.sh (or copies the hooks) when they differ.
