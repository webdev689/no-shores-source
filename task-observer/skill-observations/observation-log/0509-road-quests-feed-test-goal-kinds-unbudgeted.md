---
id: 509
title: "Removing the houses' roads meant reworking many room and page tests that used the road quests as their only source of goal kinds; nothing in the hand-off said so, and git checkout <file> is blocked by the kit's guard even to restore HEAD"
status: open
type: process-gap
skill: []
proposes_skill: []
target_file: ["bible/Hand-off.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the hand-off's 'Left by the houses' quests' paragraph names the rules in the way but no tests; Toolkit.md does not name `git show HEAD:path > path` as the guard-safe restore"
area: "planning"
date: 2026-12-05
session_context: "#369 local worker houses-quests reported it in OBSERVATIONS; the tests now walk crates/room/src/test_roads.json. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "~/wt/reports/houses-quests.md"
commands_verified: "read the report"
---
A removal brief should list the tests that read the content being removed (grep the content ids across *_tests.rs and *.test.ts) so the work is budgeted. The guard-safe restore of one file is `git show HEAD:path > path`.
