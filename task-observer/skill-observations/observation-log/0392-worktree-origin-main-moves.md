---
id: 392
title: "A worker's diff against origin/main pulled in files it never touched, as main moved under the shared refs"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: the template names WORKER_BASE for the reviewer's diff, not for the worker's own"
area: "workers"
date: 2026-11-29
session_context: "foes-answer audit round"
parked_until:
resolved:
resolution:
proposed_rule: "Workers diff against $WORKER_BASE (or their merge-base), never origin/main, which other worktrees move."
reference: "foes-answer report, rounds 2 and 3, 2026-11-29"
commands_verified: "worker's own report"
---
