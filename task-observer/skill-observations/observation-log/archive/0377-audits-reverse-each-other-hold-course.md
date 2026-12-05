---
id: 377
title: "Two audits pinned opposite behaviours for one rule (a stop before the keeper answers): the second's finding sat in the hand-off beside the first's test"
status: declined
type: open-source
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no observation names a hand-off finding that a standing test pins the other way"
area: "audits"
date: 2026-11-29
session_context: "Codebase audit: the hand-off listed 'a stop pressed before the ship is at sea is ignored (hold_course)' as a bug; commit 1dc7f2cbc had made that keep-the-course behaviour on purpose, with a test. Only the full room run showed it. Tracing the page (it sends a Face only with no voyage of its own) settled it, and the PR names the reversal."
parked_until:
resolved: 2026-12-04
resolution: "one-off with no proposal; Toolkit.md:110-111 measures each finding first (12-04 review)"
reference: "crates/room/src/sea_ports.rs hold_course; git 1dc7f2cbc"
commands_verified: "run: cargo test -p room --lib failed a_face_asked_before_the_keeper_answers_leaves_the_held_course_to_be_sailed"
---
