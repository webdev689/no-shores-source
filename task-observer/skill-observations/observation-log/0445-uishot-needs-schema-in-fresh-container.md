---
id: 445
title: "In a fresh container or a scratch merge worktree, uiShot and the page tests fail until npm run -s schema and npm run -s wasm (npm run -s fixtures does both); a main session is told nowhere"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "tools/uiShot.mjs header; Toolkit.md 'Interface pictures' row; the workers' setup runs npm run -s fixtures, a main session does not"
area: "no-shores-source, interface pictures"
date: 2026-12-01
session_context: "Destiny UI sweep: 28 menu screens drawn headless. The first run died on an unresolved generated/messages import; itemMenu failed on wasm's MIME type until npm run -s wasm. Also #348's pickup (2026-12-01): npm run types failed on generated/messages until npm run -s schema, and 19 of 513 page tests failed (room_wasm.wasm and movement_wasm.wasm not built) until npm run -s fixtures; 628 of 628 passed after. Also #368 (2026-12-03): a scratch merge worktree with generated/ and client/public/room.wasm copied still failed 4 dungeon page test files (ENOENT target/wasm32-unknown-unknown/release/room_wasm.wasm and target/protocol/room-numbers.json), read at first as merge regressions; 330 of 330 passed once both were copied."
parked_until:
resolved:
resolution:
proposed_rule: "Toolkit.md's Running the kit says: in a fresh container, and after every merge, run npm run -s fixtures (schema, wasm, the protocol's fixtures) before types, page tests or uiShot; the install could run it once."
reference: "branch ccr-088bf71c-q3i7a2"
commands_verified: "npm run -s schema; npm run -s wasm; node tools/uiShot.mjs target/destiny-sweep/all.json"
---

**Another instance (2026-12-03, vast dungeons, CC0 pipeline worker).** In a fresh worktree `npm run -s types` failed
until `npm run -s schema` created `generated/messages`. The worker briefs should say to run it first.

Partly done by #382 (5a456230) (2026-12-04 review): Testing.md:52-58 says run fixtures after every merge before any test, and builtFile names it for page tests; left: `npm run -s types` and uiShot in a fresh container still fail without naming it, and the install does not run fixtures once
