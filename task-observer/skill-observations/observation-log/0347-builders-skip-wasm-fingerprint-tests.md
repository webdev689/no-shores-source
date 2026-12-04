---
id: 347
title: "Builders who changed room rules ran their crate's tests but not room-wasm's, so pinned fingerprints broke only in the lead's full check"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the passage fingerprint (room-wasm passage_room_door_tests PASSAGE_HASH) moved twice, by shield regrowth and by the ledge fix"
area: "parallel builders"
date: 2026-11-27
session_context: "PR #234: the foes builder and the rust fixer each changed rules a passage zone's scripted fight runs through; neither ran cargo test -p room-wasm; each full check after merging failed on PASSAGE_HASH and a bisect found the cause."
parked_until:
reference: "PR #234 commits bd0dcb385, 183748462"
commands_verified: "bisect by probe commits in a worktree with a private target"
resolved: 2026-12-04
resolution: "#381 (4e368be0), #382 (5a456230): PINS NOT RUN for room-wasm when a changed crate is in its reach (audit_checks.py:61-88), resumed once (run-worker.sh:146-148); pre-push:129-132"
---
Proposed: a builder who touches crates/room, crates/foes, crates/combat or crates/movement also runs
cargo test -p room-wasm (the pinned fingerprints) before reporting.
