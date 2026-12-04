---
id: 443
title: "A merge of main that resolves cleanly can still clash: a dice purpose's number taken twice, a builder's new parameter, a test file over the cap, a vault in the hollow wall's rooms"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: 0353 and 0356 cover the main-merge loop and publishing; none covers number spaces (dice purposes, refusals, foe types, asks, wire fields) that two branches extend at once"
area: "merging"
date: 2026-12-01
session_context: "PR #321's merge of main (166 commits, 33 conflicts): furniture took dice purpose 3_400 as the Atheric quests had; `dungeon_ground` gained `unbroken`, breaking the Throat's call; protocol_tests.rs reached 804 lines; main's hidden vault sat in the very rooms the hollow wall is drawn from."
parked_until:
resolved:
resolution:
proposed_rule: "After merging main into a long branch, list each number space both sides extended (dice purposes, refusals, asks, foe types, event kinds, wire fields, marks) and check it for one value twice, then build every crate and run `cargo xtask repo` before the first test run."
reference: "PR #321, merge 80ea10cc8 and fix eb1d13a86"
commands_verified: "the dungeon test failed at the new assertion before the fix and passed after; the room failed to compile on E0061 until `&[]` was passed"
---

Partly done by #387 (e1403bbe) (2026-12-04 review): The protocol check refuses an ask number used twice, read from every wire file. Left: the other number spaces (dice purposes, refusals, foe types, event kinds, marks); gear's dice purposes already overlap through roll(purpose + nth), in the hand-off.
