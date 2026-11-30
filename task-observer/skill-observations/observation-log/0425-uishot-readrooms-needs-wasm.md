---
id: 425
title: "uiShot's island shots fail with seaShots' `before: readRooms` until the room module is built"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "client/src/game/seaShots.ts"]
siblings_checked: "checked: Toolkit.md's Interface pictures row names no build step; tools/uiShot.mjs's header names none"
area: "browser-qa"
date: 2026-11-30
session_context: "PR #313: picturing the island's tiles with seaShots.islandOutpostsShot and before readRooms failed: WebAssembly.compile got Vite's index.html (/room.wasm missing, `npm run wasm` never run in the container). Dropped `before`; the region's dungeons then show their style keys as names."
parked_until:
resolved:
resolution:
proposed_rule: "The Interface pictures row says a shot whose `before` reads /room.wasm needs `npm run -s wasm` first, or readRooms says so when /room.wasm answers HTML."
reference: "PR #313"
commands_verified: "node tools/uiShot.mjs target/ui-outposts/shots.json: FAIL CompileError expected magic word 00 61 73 6d, found 3c 21 64 6f"
---
