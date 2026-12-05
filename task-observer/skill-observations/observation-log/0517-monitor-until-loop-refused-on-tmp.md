---
id: 517
title: "A local worker's Monitor refused an until-loop on /tmp files, so its waits ran as foreground timeout bash -c"
status: open
type: tool-gap
skill: []
proposes_skill: []
target_file: ["/root/wt/briefs/common-369.md"]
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
Workers' brief could name the scratchpad for wait files, or Bash run_in_background with an until-loop.
