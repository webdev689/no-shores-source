---
id: 536
title: "A WGSL error (textureSample under an if) shipped past every test; only a picture run's console showed the terrain failing to draw"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["client/src/terrain/groundColour.ts"]
siblings_checked: "unchecked: whether any other shader module has a compile test"
area: "client-tests"
date: 2026-12-03
session_context: "#335 S12: a review fix put the flags' texture read under an if; WGSL refused it and v13's pictures drew no terrain"
parked_until:
resolved:
resolution:
proposed_rule: "A test compiles each WGSL module the page builds (naga or the headless device) and fails on any error."
reference: "PR #335, ~/wt/reports/s12-city.md, The terrain shader"
commands_verified: "S12 report: v13 removed; reverted in 61c1943b"
---
