---
id: 571
title: "A red test for a fix that guards a wait shows as a hang, not a failure: race it against a timeout; and a WebAssembly.Instance stand-in records a wasm export's calls"
status: open
type: methodology
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Testing.md"]
siblings_checked: "checked: no open entry names a red test that hangs; 0454 is about a wasm main-thread bound, not a stand-in"
area: "no-shores-source, tests"
date: 2026-12-04
session_context: "Observations review apply phase, kit-pictures worker round 2 (decisions 8, 9): its OBSERVATIONS line."
parked_until:
resolved:
resolution:
---
# A red test for a wait hangs

The kit-pictures worker's test that a plan aimed at another checkout is refused before the picture lock is waited for:
with the fix taken out, the test did not fail, it hung until its file's timeout killed it, which reads as a stuck run,
not a red test. Racing the awaited call against a short timer (refused within 300 ms) makes the red a failure with a
message.

Same worker: a stand-in made with `Object.create(WebAssembly.Instance.prototype)` passes `instanceof`, so a test
can wrap a real module's exports and record what one receives (the held room's `room_epoch` calls).

Proposal: two lines in Testing.md (a test of a wait races it against a timer; recording a wasm export's calls).
