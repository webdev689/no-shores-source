---
id: 421
title: "The page's copies of the room's numbers drifted from the room's (a ride's 1.5 m against 2 m; a way tried every 1 m against a 0.2 m stride) and no test held them together; only a four-reviewer audit found it"
status: actioned
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures/Porting from DFO.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the asks' numbers are held to the protocol's (asks_written_tests.rs), the whistle's was not until this audit"
area: "room-page-agreement"
date: 2026-11-30
session_context: "PR #308 audit at 745a582: footHorses RIDE_RISE_M 1.5 vs horses.rs 2.0; horses.rs way_clear SAMPLE_M 1.0 vs the gallop's 0.2 m stride; ASKS.whistle missing from asks.json. All three passed every test; each now has a test that fails without the fix."
parked_until:
resolved: 2026-12-04
resolution: "Testing.md:36-37: the page reads Rust-written room numbers, never the Rust (12-04 review)"
proposed_rule: "A number the page keeps as a copy of the room's (a reach, a time, an ask) is read from what the room writes for the page's tests, or a test names both and holds them equal."
reference: "PR #308, audit findings P7/R5b, R1, R6"
commands_verified: "revert-checks: each fix reverted makes its test fail (node --test, cargo test -p room)"
---
