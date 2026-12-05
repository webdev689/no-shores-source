---
id: 490
title: "Client tests and types fail with no hint until schema, wasm and protocol fixtures are built"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: only cues.test.ts names `cargo test -p protocol` in its failure message"
area: "client tests"
date: 2026-12-03
session_context: "Underbough workers: in a fresh worktree `npm run types` failed until `npm run -s schema`; several node tests failed until `npm run -s wasm`; messages.test.ts and others reading target/protocol/*.bin failed until `cargo test -p protocol` ran, which `npm run wasm` does not build."
parked_until:
proposed_rule: "Toolkit.md lists the three builds a fresh worktree needs before client tests (schema, wasm, protocol fixtures), and tests reading target/protocol name the command in their failure."
reference: ""
commands_verified: "npm run -s schema; npm run -s wasm; cargo test -p protocol"
resolved: 2026-12-04
resolution: "#382 (5a456230): Testing.md:52-58 lists the builds behind one command (package.json:18), and the target/ readers name it through builtFile (server/builtForTests.ts:37,48)"
---
