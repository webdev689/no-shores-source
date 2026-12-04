---
id: 570
title: "Nothing calls task-observer's skill-load.sh, so checkpoints.log holds no 'loaded' line and the review's load audit cannot run"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/task-observer/task-observer-start.py", "tools/claude-toolkit/install-all.sh"]
siblings_checked: "checked: the target is the kit's hook and install, not a skill; no family applies"
area: "skill-load logging"
date: 2026-12-04
session_context: "PR #380's session, the review's second pass: its load-lookup audit found no 'loaded <skill>' line in checkpoints.log."
parked_until:
resolved:
resolution:
reference: "skill-observations/checkpoints.log"
commands_verified: "grep -c '^loaded' checkpoints.log: 0 (the worker's run, reported)"
---
**Issue:** The review's audit of which skills were loaded reads `loaded <skill>` lines from `checkpoints.log`, written
by task-observer's `scripts/skill-load.sh`. Neither the kit's hook nor CLAUDE.md calls that script, so the log holds
none and the audit has nothing to read.

**Suggested improvement:** The kit's task-observer hook (or install) calls `skill-load.sh` as a skill loads, or the
review drops the audit where the log holds no such line and says so.

**Principle:** An audit whose input nothing writes is not a check; wire the writer or remove the audit.
