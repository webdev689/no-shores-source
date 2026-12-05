---
id: 600
title: "The kit blocks npm ci in a local worker's worktree because its node_modules is a link to the main tree's"
status: open
type: kit-bug
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/run-worker.sh"]
siblings_checked: "unchecked: reported by worker fix-audit1, not reproduced by the controller"
area: "workers"
date: 2026-12-05
session_context: "#369 worker fix-audit1's OBSERVATIONS (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "none"
commands_verified: "none"
---
Either the worker rules say not to run npm ci in a linked worktree, or the block names why.
