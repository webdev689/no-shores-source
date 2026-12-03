---
id: 474
title: "Client tests and types fail with no hint until schema, wasm and protocol fixtures are built"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: only cues.test.ts names `cargo test -p protocol` in its failure message"
area: "client tests"
date: 2026-12-03
session_context: "Underbough workers: in a fresh worktree `npm run types` failed until `npm run -s schema`; several node tests failed until `npm run -s wasm`; messages.test.ts and others reading target/protocol/*.bin failed until `cargo test -p protocol` ran, which `npm run wasm` does not build."
parked_until:
resolved:
resolution: ""
proposed_rule: "Toolkit.md lists the three builds a fresh worktree needs before client tests (schema, wasm, protocol fixtures), and tests reading target/protocol name the command in their failure."
reference: ""
commands_verified: "npm run -s schema; npm run -s wasm; cargo test -p protocol"
---
