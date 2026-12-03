---
id: 462
title: "A page worker hit the 600-line file cap mid-item (two splits), and a budget test's first assert hid the failures after it"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the Toolkit says nothing of checking a file's length before growing it, or of budget tests asserting each case"
area: "workers"
date: 2026-12-02
session_context: "#335 S7: cityView.ts and solidMesh.ts were split mid-item; ruinBudget asserted one place first, so the other places' overruns showed only after its fix"
parked_until:
resolved:
resolution:
proposed_rule: "A brief names the files near the 600-line cap it will grow; a budget test gathers every case's overrun before one assert."
reference: "PR #335, ~/wt/reports/s7-page.md OBSERVATIONS"
commands_verified: "git log: 863f2538 cityView split, 8a3b8e27 solidMesh split"
---
