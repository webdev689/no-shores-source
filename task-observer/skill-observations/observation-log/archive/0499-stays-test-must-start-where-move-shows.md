---
id: 499
title: "A test that something stays put must start it where the move it guards against would show"
status: actioned
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: crates/room/src/sea_keeping_tests.rs (fixed), crates/world/src/regions.rs (lists only, strong); not swept across other 'stays' tests"
area: "tests"
date: 2026-12-03
session_context: "The sea's 'ship stays where it was kept' test kept the ship at the Beacon Shore's anchorage, the same place a patrol zone left would move it, so counting Underbough a patrol zone left it passing. Kept off the Weirlands, the same mutation fails it."
parked_until:
resolved_by:
proposed_rule: "For each new list entry in a 'nothing changes' test, mutate the code so that entry would change it and see the test fail; where it does not, move the fixture's start away from where the change would put it."
reference: "crates/room/src/sea_keeping_tests.rs:555"
commands_verified: "cargo test -p room --lib back_from_anything"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a test that something stays put starts it away from where the guarded-against change would put it, and is seen to fail with that change made."
---

A no-change test whose start equals the changed result cannot fail.

Partly done by #381 (4e368be0) (2026-12-04 review): kit/mutate.sh gives the mutation run the rule asks for; left: no line says a no-change test starts where the change would show, and NEVER FAILS cannot see it (such a test passes on the base by design)
