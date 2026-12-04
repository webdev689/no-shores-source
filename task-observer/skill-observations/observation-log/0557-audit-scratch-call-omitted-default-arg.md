---
id: 557
title: "An audit worker marked a lock-out CONFIRMED from a scratch call of arrives() that left out an argument production always passes (the place last stood in); with it, every case was admitted"
status: open
type: correction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: applies to every audit or review brief that lets a worker reproduce by calling a function directly; not specific to one tool"
area: "workers"
date: 2026-12-04
session_context: "PR #369 life-skills audit, finding 1: 'a reload mid-trip locks the character out'. The worker's scratch node test called arrives(room, from, ship, reach, passages) without the sixth argument stood (default null); server/worker.ts:316 always passes stoodIn(body), and Underbough's social room keeps the spot every tick, so arrives() returns true at its stood check. The controller's own scratch run with stoodIn gave true for the hub from a block (same week, week turned) and from its dungeon."
parked_until:
resolved:
resolution:
proposed_rule: "An audit brief says: reproduce through the real caller's call (its arguments as production builds them), or say which defaulted arguments the scratch call left out; a CONFIRMED verdict that calls the function bare is PLAUSIBLE at most."
reference: "server/arrival.ts arrives(); server/worker.ts:316; server/forest.test.ts 'a reload mid-trip ... logs back in at the hub town last stood in'"
commands_verified: "node --test --test-reporter=spec on a scratch test calling arrives() with stoodIn(body): true, true, true for the three relog cases"
---

## Issue

The audit's most severe finding was a false positive. Its reproduction was real but called the function with a
defaulted parameter left at its default, which the only production caller never does. The verdict read CONFIRMED,
in the same register as the true findings, and would have sent a fix after a bug that is not there.

## Improvement

The audit brief's verdict scale should tie CONFIRMED to a reproduction through the production call path (or the
function called exactly as its caller calls it). A pinning test of the real path was added to the repo, so the
behaviour is now covered.

Partly done by #381 (4e368be0) (2026-12-04 review): a finding must say "reproduced: <test or command>" or "unchecked" (template:129-130, FINDING UNSHOWN); left: nothing ties CONFIRMED or "reproduced:" to the production caller's call with its real arguments
