---
id: 380
title: "Main added a use of a sound cue the branch removed; only the whole test suite caught it after the merge"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures"]
siblings_checked: "checked: the pre-push quick checks do not run every TS test"
area: "merging"
date: 2026-11-29
session_context: "#251's drop chime used music.bell, which the Breach music change deleted; worldSounds.test caught it"
parked_until:
proposed_rule: "After each merge of main into a branch that deletes content ids, grep main's new code for those ids, then run the whole TS suite."
reference: "commit 5c7541304"
commands_verified: "run: npm test showed 'music.bell is one of the game's own recordings' failing"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Branches and Merging.md: after merging main into a branch that deletes ids, grep main's new code for them before the tests."
---
