---
id: 468
title: "uiShot pictures that start the room module on the page fail on Chrome's 8 MB synchronous WebAssembly limit"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/uiShot.mjs"]
siblings_checked: "checked: tools/claude-toolkit/webgpu-shot.cjs drives the game, whose room module runs in gameWorker.ts, where the limit does not apply; only uiShot runs module builds on the main thread"
area: "pictures"
date: 2026-12-02
session_context: "Passages audit: passageShots' loadDoor opens the passages' room module on the page; Chromium refused `new WebAssembly.Instance` over 8 MB on the main thread (RangeError), so every passage picture failed. Fixed in uiShot's launch args with --enable-features=WebAssemblyUnlimitedSyncCompilation; the live game is unaffected (worker)."
parked_until:
resolved: 2026-12-02
resolution: "actioned: the flag is in tools/uiShot.mjs's chromium.launch args, with a comment saying why (commit 1e4f6715)"
proposed_rule: ""
reference: "tools/uiShot.mjs"
commands_verified: "node tools/uiShot.mjs <after.json> wrote all 8 passage pictures"
---
