---
id: 436
title: "A new dice roll added to a shared pay path shifts every seed-pinned roll after it"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/workers/brief-template.md"]
siblings_checked: "family: crates/room pay paths (count_run, pay_cache, pay_clear, pay_kill, pay_chest, pay_find); the worker hit count_run"
area: "no-shores-source, rules changes that add a roll"
date: 2026-11-30
session_context: "The furniture-sources worker (a worker's OBSERVATIONS line) added a unique-furniture roll to count_run; 4 run_room_tests failed because the cache's pinned rolls moved. Fixed by rolling only where a piece can come, after the pay."
parked_until:
reference:
commands_verified: "cargo test -p room (worker's run: 4 run_room_tests failed, then passed after the roll moved)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a new roll shifts the pinned rolls after it."
---

**Issue:** Rolls drawn from one character's dice in sequence make a new roll in a shared path shift later rolls; the
failing tests read as unrelated pins.

**Suggested improvement:** A brief line: a new roll goes after the existing pay in its path, and only where it can pay
(as `count_run` now does), so existing pinned rolls stay put.
