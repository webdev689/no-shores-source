---
id: 438
title: "The page kept a fighter's offsets by hand, so a Rust layout change misread arms, blows and action with every test green but one"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "client/src/combat/fighting.ts (ARMS_AT, BLOWS_AT, ACTION_AT, MISSED_PARRY_AT), fighters.test.ts, others.test.ts, footRevive.test.ts, swingTiming/fissureSpires/wreckEdges fixtures"
area: "no-shores-source, the fight's wire layout"
date: 2026-12-01
session_context: "Grace closed up crates/combat/src/floats.rs; the page's fighters.ts was moved, but fighting.ts kept BODY_FLOATS + 21/23/19 by hand. Only playerFight.test's swing chain caught it; a reviewer found three fixtures still laid out the old way."
parked_until:
resolved:
resolution: "The offsets now live in fighters.ts alone and the page and tests import them."
proposed_rule: "A change to a FLOATS file greps the page for `BODY_FLOATS + ` and fixed indices before its first commit; the layout's offsets are exported from fighters.ts only."
reference: "branch ccr-8cdedb43-qy8156"
commands_verified: "grep -rn 'BODY_FLOATS + [0-9]' client/src; node --test client/src/combat/playerFight.test.ts"
---

The whole entry is in its header: the title, session_context and proposed_rule (header closed by the 12-04 review).
