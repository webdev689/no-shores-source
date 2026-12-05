---
id: 482
title: "An exact speedup leaned on a layout check that one caller skips: guard the shortcut inside the function and test it with input that breaks the check"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures/Porting from DFO.md"]
siblings_checked: "checked: no procedure note covers performance changes; the review checklist asks for same answers, not for which callers hold the invariant a shortcut assumes"
area: "performance"
date: 2026-12-03
session_context: "Load-time pass (#371): Waters::clear_of_land shared one side per coast-free disc, exact only for simple, apart coasts as world::check holds them. The server's room chart builds Traffic without that check. The code review caught it; the guard (coasts_apart, 1.5 ms on the world) and a crossing/nested-coasts test went in before the push."
parked_until:
proposed_rule: "When a speedup is exact only under an invariant another module checks, grep every caller of the function for that check; where one skips it, the function tests the invariant itself and falls back to the slow path, with a test whose input breaks it (and fails without the guard)."
reference: "crates/world/src/waters.rs coasts_apart, clear_of_land; waters_tests.rs crossing_or_nested_coasts_have_every_point_of_a_mask_measured; commit 1b86debd"
commands_verified: "with the guard disabled the new test failed (left != right); with it, cargo test -q -p world: 74 passed"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a speedup exact only under an invariant another module checks greps every caller for that check; where one skips it, the function tests the invariant itself."
---

The same-answers proof (hashes before and after on the world) could not catch it: the world's coasts pass the check,
so only an input that breaks the invariant shows the difference.
