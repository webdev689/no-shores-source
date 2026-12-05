---
id: 604
title: "page-worker-setup.sh links the worker's generated/ to the main checkout's; the worker's start regenerates the wire code through the link, so the main tree's room_wasm.wasm reads stale and 88 page test files fail"
status: resolved
type: kit-bug
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/page-worker-setup.sh"]
siblings_checked: "checked: generated/messages/rust/*.rs mtimes 02:53:33, the UI worker's start; wasm 02:52:15; server/builtForTests.ts reads the wasm's .d sources; client/public is linked the same way"
area: "workers"
date: 2026-12-05
session_context: "#369 controller, page suite on dd7a2a0a9 run while the ui-pass worker started (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved: 2026-12-05
resolution: "page-worker-setup.sh copies generated/ (commit on #369)"
reference: "none"
commands_verified: "ls -la --time-style=full-iso over room_wasm.d's sources newer than the wasm"
---
Copy generated/ into the worktree (as target/ is copied, never linked), or have the worker's start skip the schema
step when generated/ is a link. Fixed by hand here: the link replaced with a copy.
