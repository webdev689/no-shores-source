---
id: 467
title: "The page suite fails 26 tests in a fresh container until the Rust tests have written their fixtures"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Testing.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: `npm run fixtures` rebuilt room.wasm and the schema but left target/protocol/room-numbers.json, schedule.json, art_levels.json and the native layouts unwritten; `cargo test -p room -p protocol -p room-wasm` wrote them"
area: "testing"
date: 2026-12-02
session_context: "PR #358 (Mission 1 deeper): `npm test` after `npm run fixtures` failed 26 tests, 12 of them ENOENT on target/protocol/room-numbers.json, others asking for `cargo test -p room` or `-p room-wasm` first, 7 on ship meshes refused 429 by their host."
parked_until:
proposed_rule: "Before reading a full `npm test` in a fresh container, run the Rust tests that write the page's fixtures (room, protocol, room-wasm), or have `npm run fixtures` write them; a failure naming a missing target/ file is the order, not the change."
reference: "PR #358, /tmp/claude-0/npmtest.log of that session"
commands_verified: "npm run -s fixtures; npm test (26 fail); cargo test -p room -p gear -p protocol -p xtask -p room-wasm; npm test again"
resolved: 2026-12-04
resolution: "#382 (5a456230): package.json:18 fixtures writes the room, protocol and room-wasm fixtures; builtFile says \"missing: run npm run -s fixtures\" (server/builtForTests.ts:37); Testing.md:52-58 (its 429 mesh failures are outside the proposal)"
---

The failures sorted by error: 12 ENOENT room-numbers.json, 7 meshes 429, one each asking for schedule.json,
art_levels.json and the native layouts, and three that were the change's own (the new dig's layout), fixed in #358.
