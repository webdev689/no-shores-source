---
id: 512
title: "A slice-based replace whose end index came before its start gave an empty needle and mangled a file"
status: open
type: tool-misfire
skill: []
proposes_skill: []
target_file: []
siblings_checked: "unchecked"
area: "editing"
date: 2026-12-05
session_context: "#369 cloud worker rm-patrol; it restored the file from HEAD. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "w369/rm-patrol report"
commands_verified: "none run by the controller"
---
A scripted replace should assert its needle is non-empty and occurs exactly once before writing (the controller's
own resolve scripts do: `assert s.count(old) == 1`).
