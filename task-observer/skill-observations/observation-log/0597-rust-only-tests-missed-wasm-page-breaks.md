---
id: 597
title: "A room change went green on the Rust tests alone and broke two page tests that open rooms through the wasm"
status: open
type: workflow-gap
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "unchecked: whether Toolkit.md names the page tests that open rooms through room-wasm"
area: "testing"
date: 2026-12-05
session_context: "#369 cloud worker rm-patrol commit 2e2809ea broke page garrison tests, fixed in 35a29cbe after a later full page run. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "w369/rm-patrol commits 2e2809ea, 35a29cbe"
commands_verified: "none run by the controller"
---
When a change touches crates/room or room-wasm, the tests of what changed include the page tests that load room.wasm
(`grep -l room_wasm.wasm client/src -r`), after `npm run -s fixtures`.
