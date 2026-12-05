---
id: 616
title: "CI passed and deployed #369 while the built game threw on its first frames: no check runs the built game"
status: open
type: missing-check
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-perf.cjs", ".github/workflows/ci.yml"]
siblings_checked: "checked: the offline probe (headless Chromium, ?offline) caught both errors in under 15 s; no CI job opens the built page, instance-specific to this repo's CI"
area: "ci"
date: 2026-12-05
session_context: "#369 merged and deployed with green CI; the owner reported the game 'completely fucked'. Offline probe on main 389719ef: TypeError reading 'inBlock' (forest.layer passed unbound, game.ts:530) at 10.8 s in the intro; 'Reduce of empty array' in footGear useAt at 13.4 s in the hub. Fixed on #391's branch, 895a7747."
parked_until:
resolved:
resolution:
reference: "PR #391, #369"
commands_verified: "node perf-debug.cjs <dist> intro-short.json / hub-short.json, this session"
---
Unit tests build pieces apart; neither crash is reachable without the game's own frame loop. Proposal for the owner (a
new check needs their agreement): a CI step opens the built page offline at the intro and a hub for ~20 s and fails
on any uncaught error, as the perf probe already does by hand.
