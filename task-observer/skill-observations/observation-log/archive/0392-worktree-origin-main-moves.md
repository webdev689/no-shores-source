---
id: 392
title: "A worker's diff against origin/main pulled in files it never touched, as main moved under the shared refs"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: the template names WORKER_BASE for the reviewer's diff, not for the worker's own"
area: "workers"
date: 2026-11-29
session_context: "foes-answer audit round"
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): template:127-129 the reviewer diffs `$WORKER_BASE...HEAD` (origin/main...HEAD only after merging a newer main, which keeps main's changes out) and audit.py diffs from base_of (audit_checks.py:15-27)"
proposed_rule: "Workers diff against $WORKER_BASE (or their merge-base), never origin/main, which other worktrees move."
reference: "foes-answer report, rounds 2 and 3, 2026-11-29"
commands_verified: "worker's own report"
---
