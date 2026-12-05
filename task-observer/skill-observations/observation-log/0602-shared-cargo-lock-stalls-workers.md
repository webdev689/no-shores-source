---
id: 602
title: "The shared cargo flock held by the controller's whole-workspace test stalled a local worker's builds about 10 minutes"
status: open
type: process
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
Expected with one 4-core machine; the controller can run its whole-workspace tests between a worker's build steps, or the worker reports the wait.
