---
id: 540
title: "npm test fails the Elite Dungeon agreement test when target/room-wasm/elite_layouts.json predates a crate change: npm run fixtures does not rewrite it"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["package.json"]
siblings_checked: "checked: fixtures = schema && wasm && cargo test -p protocol; room-wasm's native file is written only by cargo test -p room-wasm"
area: "fixtures"
date: 2026-12-03
session_context: "#335: npm test at dc06a9df3 failed 1 (krakens-grotto) with a Dec 1 native file; the merge's run after cargo test -p room-wasm passed"
parked_until:
resolved:
resolution:
proposed_rule: "The test's error names the file's age against the crates', or fixtures runs cargo test -p room-wasm when crates/ changed."
reference: "client/src/rules/dungeonRules.test.ts:69"
commands_verified: "ls -l target/room-wasm/elite_layouts.json: 2026-12-01; grep fixtures package.json"
---
