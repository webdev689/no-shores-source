---
id: 445
title: "uiShot in a fresh container fails until npm run -s schema; the item page also needs npm run -s wasm"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "tools/uiShot.mjs header; Toolkit.md 'Interface pictures' row; the workers' setup runs npm run -s fixtures, a main session does not"
area: "no-shores-source, interface pictures"
date: 2026-12-01
session_context: "Destiny UI sweep: 28 menu screens drawn headless. The first run died on an unresolved generated/messages import; itemMenu failed on wasm's MIME type until npm run -s wasm."
parked_until:
resolved:
resolution:
proposed_rule: "The Toolkit's Interface pictures row says: in a fresh container run npm run -s schema (and npm run -s wasm for screens that load the rules) before uiShot."
reference: "branch ccr-088bf71c-q3i7a2"
commands_verified: "npm run -s schema; npm run -s wasm; node tools/uiShot.mjs target/destiny-sweep/all.json"
---
