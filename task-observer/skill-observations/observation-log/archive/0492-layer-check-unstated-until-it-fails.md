---
id: 492
title: "The client's layer check (layout may import only city) is not stated before it fails"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Code Map.md"]
siblings_checked: "checked: crates/xtask/src/checks/layers.rs holds the rule"
area: "client layers"
date: 2026-12-03
session_context: "Underbough's C2 worker had to move the social types from game/nodes.ts to city/plan.ts when the layer check refused layout importing game."
parked_until:
proposed_rule: "The Code Map names each client layer's allowed imports, from layers.rs."
reference: "crates/xtask/src/checks/layers.rs"
commands_verified: "cargo xtask repo"
resolved: 2026-12-04
resolution: "Already on main (found by the decision 13 worker): Code Map.md:232-245 lists each layer's allowed imports; #386 (7d11ee98) adds: read LAYERS before planning an import across folders, and ask the owner where it forbids one."
---
