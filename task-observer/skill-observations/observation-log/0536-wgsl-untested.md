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

Partly done by #382 (5a456230) (2026-12-04 review): kit/git-hooks/pre-push:126-128 runs `cargo xtask shaders` (naga validation of every written-out shader, crates/xtask/src/shaders.rs) when a .ts holding WGSL changed; left: unchecked whether that check refuses the shipped error (textureSample under an if): no run reproduces it
