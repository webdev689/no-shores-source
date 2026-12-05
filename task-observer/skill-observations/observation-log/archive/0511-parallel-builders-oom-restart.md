---
id: 511
title: "Nine builders compiling at once on a 15 GB, 4-core container ran it out of memory and restarted it"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: free -g shows 15 GB, nproc 4"
area: "parallel sub-agents"
date: 2026-11-27
session_context: "Nine background builders (some with private target dirs) ran cargo and node suites together; the lead's cargo xtask repo died with 137 and the container restarted, stopping every agent and background task."
parked_until:
reference: "PR #234"
commands_verified: "free -g; nproc"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Brief template: commit a checkpoint after each part that builds; uncommitted work is the easiest to lose, and only a push outlives the container."
---
Proposed: at most four Rust builders at once on this container, every cargo run under one flock with
CARGO_BUILD_JOBS=3, node tests per file with --test-concurrency=2, and commits after each item so a restart loses
nothing.

Partly done by #381 (4e368be0) (2026-12-04 review): one cargo build at a time (kit/cargo-lock.sh:21, install-all.sh:158); left: no CARGO_BUILD_JOBS, no node --test concurrency cap, no commit after each item in the template
