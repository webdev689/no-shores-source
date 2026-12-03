---
id: 476
title: "The client's layer check (layout may import only city) is not stated before it fails"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Code Map.md"]
siblings_checked: "checked: crates/xtask/src/checks/layers.rs holds the rule"
area: "client layers"
date: 2026-12-03
session_context: "Underbough's C2 worker had to move the social types from game/nodes.ts to city/plan.ts when the layer check refused layout importing game."
parked_until:
resolved:
resolution: ""
proposed_rule: "The Code Map names each client layer's allowed imports, from layers.rs."
reference: "crates/xtask/src/checks/layers.rs"
commands_verified: "cargo xtask repo"
---
