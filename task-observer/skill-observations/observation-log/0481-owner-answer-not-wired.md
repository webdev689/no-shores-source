---
id: 481
title: "An owner's answer recorded in the bible was not yet in the code: after recording one, trace each path it governs before calling the work done"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures/Recording a Decision.md"]
siblings_checked: "checked: Recording a Decision.md says how to quote and file the owner's words, not that the code the decision governs be traced afterward; instance-specific beyond that"
area: "decisions"
date: 2026-12-03
session_context: "Mission 2's audit: the owner chose the harbour is left 'Only by their ship'. The note recorded it, but dungeonTrips.ts intoLand's way out still went back onto the Downs (ontoPatrol). Found only while verifying the layout agent's report, hours after the answer was recorded."
parked_until:
proposed_rule: "Recording a Decision.md: once a decision is recorded, list each code path it governs (grep the behaviour, not the note's words) and either change it with a test or list it as not yet built in the hand-off."
reference: "client/src/game/dungeonTrips.ts intoLand; dungeonTrips.test.ts 'a harbour mission’s mouth goes into its run … and out of it back aboard'; commit deaff259"
commands_verified: "the test failed with the old way out and passed after: node --test client/src/game/dungeonTrips.test.ts, 27 passed"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Recording a Decision.md: once a decision is recorded, list each code path it governs (grep the behaviour) and change each with a test, or list it in the hand-off."
---

Of the three answers recorded in one note, only the name and Kerra's return were traced into code at the time; the
leaving path was no finding of the audit, so nothing pointed at it.
