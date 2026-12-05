---
id: 512
title: "A strike sweep that restored only the foes leaked turn-board state and found 38 false stuck archers"
status: actioned
type: correction
skill: []
proposes_skill: []
target_file: ["crates/room/src/answer_tests.rs"]
siblings_checked: "checked: the test now restores board, director and groups"
area: "tests"
date: 2026-11-29
session_context: "foes-answer's sweep"
parked_until:
resolved: 2026-12-04
resolution: "answer_tests.rs:185 restores the board, director and groups (12-04 review)"
proposed_rule: "A sweep restoring room state between cases restores every table the foes' turn reads: board, director, groups."
reference: "foes-answer report"
commands_verified: "worker's own report"
---
