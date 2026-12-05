---
id: 587
title: "The perf plans start measuring after a fixed wait; when loading runs long the 'idle' window measures the loading screen's 30+30 ms budgets and p95 jumps 13 to 42 ms for the same code"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/webgpu-perf.cjs"]
siblings_checked: "checked: #339/#537 are the probe's port; this is when a window starts, instance-specific to the probe"
area: "performance"
date: 2026-12-05
session_context: "hub.json ({wait:25} then measure hub-idle): one run idle p95 13.5 worst 29; later runs of both this branch and main p95 41.5/42.4 worst ~100, all the slow frames in the window's first 3.5 s, profile keepNature/field update at 30 ms budgets (VEILED_BUDGET_MS) — the load's tail, not play."
parked_until:
resolved:
resolution:
reference: "PR #391"
commands_verified: "node perf-debug.cjs <dist> hub.json <out>; per-second buckets of <name>.timeline.json"
---
Proposal: a plan step that waits for play itself (an `until` on a QA hook reading the veil down and drawnWhole),
used by the shipped plans in place of a fixed wait, so a window never starts inside the load.
