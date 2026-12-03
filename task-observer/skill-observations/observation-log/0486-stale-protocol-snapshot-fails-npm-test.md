---
id: 486
title: "`npm test` reads target/protocol/snapshot.bin: rebuild it with `cargo test -p protocol` before a full run, or a cue test fails"
status: open
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: client/src/combat/cues.test.ts:134 reads ../../../target/protocol/snapshot.bin and failed with 'a snapshot' in a full run on a branch with main merged; after `cargo test -q -p protocol` the same test passed 8/8, and a second full `npm test` passed 7,432 of 7,432"
area: "Client tests"
date: 2026-12-03
session_context: "Underbough's houses: the full npm test failed 3 tests; one was the stale snapshot (not a code fault), two were real (a join test's room name, the rooms importing drawing code through a type)."
parked_until:
resolved:
resolved_by:
resolution:
proposed_rule: "Before a full `npm test` on a branch that merged main, run `cargo test -q -p protocol` so the wire snapshot the cue test reads is current."
reference: "CLAUDE.md Musts: Verify before claiming"
commands_verified: "cargo test -q -p protocol; node --test client/src/combat/cues.test.ts"
---

A failure from a stale build product reads like a code fault; rebuild the snapshot before judging the cue test.
