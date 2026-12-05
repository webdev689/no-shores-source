---
id: 519
title: "The kit's Bash guard refuses a whole command when a test's output is piped into head or a commit follows a ';', and runs none of it, edits earlier in the same command included; a worker's test rewrite was silently not applied"
status: open
type: kit-bug
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks"]
siblings_checked: "unchecked: reported by cloud worker fix-audit2, not reproduced by the controller"
area: "workers"
date: 2026-12-05
session_context: "#369 worker fix-audit2's OBSERVATIONS (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "none"
commands_verified: "none"
---
The refusal could say plainly that nothing in the command ran, so an edit in it is redone.
