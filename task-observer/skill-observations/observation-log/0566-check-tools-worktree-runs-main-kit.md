---
id: 566
title: "check-tools.sh run from a worktree tests the main checkout's kit when KIT_DIR is set in the session, so a worker's `--worker` run checks the wrong kit"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/check-tools.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the target is a kit script, not a skill; audit.py is run with an explicit worktree path and is unaffected"
area: "no-shores-source, worker self-checks"
date: 2026-12-04
session_context: "Observations review apply phase, kit-workers worker (decisions 4, 5, 7, 14): its report's OBSERVATIONS line."
parked_until:
resolved:
resolution:
---
# check-tools from a worktree reads KIT_DIR's kit

The kit-workers worker ran `check-tools.sh --worker` in its worktree. KIT_DIR, set in the session's environment by
install-all.sh's run from the main checkout, made the script check the main checkout's kit, not the worktree's
changed one. Its result was green for a kit it had not changed. Reported by the worker, not re-run here (unchecked).

Proposal: check-tools.sh takes the kit beside itself (`dirname "$0"`) unless KIT_DIR is given on its own command line,
or names the kit it checks in its first line.

The brief's "runs the pinned tests" was also read by the worker as "checks the transcript and resumes", as result-B F
designs it: no change needed.
