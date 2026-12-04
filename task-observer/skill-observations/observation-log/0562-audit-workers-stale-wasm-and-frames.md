---
id: 562
title: "Auditors of #369: a stale room wasm silently tests old Rust; the room's frame and its sky's frame can drift; known worktree traps again"
status: open
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no family; restates 0483 (schema in a fresh worktree) and 0490 (worktree guard on compound git)"
area: "subagents"
date: 2026-12-04
session_context: "PR #369 audit pass: four auditors (room, page, Test Ground, Explore) reported OBSERVATIONS lines; relayed by the controller."
parked_until:
resolved:
resolution:
reference: "PR #369"
commands_verified: "worker reports only (relayed via OBSERVATIONS lines); the forest pond's sky drift was reproduced by a room test"
---
**Issue:** (1) Page tests that load `client/public/room.wasm` (forestAlone, room-backed scratch tests) pass against
the last `npm run -s wasm`, so a Rust change not rebuilt into the wasm is tested as the old code, silently. (2) A room
judged weather and daylight at its own frame's point while the page drew the sky at the hub region's centre (forest
blocks): nothing names where a room's sky is drawn, so a room-side rule can drift from the page (fixed for the forest
pond's bite; the Test Ground may share it, unchecked). (3) Under RTK, `console.log` from node:test prints as `# `
diagnostic lines, which a `^#` filter hides. (4) Restated: a fresh worktree cannot compile protocol until the schema is
generated (0483); the worktree guard refuses compound git and chained heredocs (0490); a cold release build of room's
tests takes about 4m45s.

**Proposed fix:** a page-test helper that refuses a room.wasm older than the newest `crates/room*/src` file, naming
`npm run -s wasm`; a single room-side helper for "the point and air a room's sky is drawn at", used by every weather
or daylight rule; the worker brief carries the worktree lines (as 0496 proposes).

Partly done by #381 (4e368be0), #382 (5a456230) (2026-12-04 review): (1) builtFile refuses a client/public/room.wasm older than its module or the module's sources (server/builtForTests.ts:35-48; every room.wasm test reads through it but roomsDeploy's name check); (4) the worktree shell lines come from the SubagentStart hook (kit/install-all.sh:136-141); left: (2) one room-side helper for where a room's sky is drawn; (3) the node:test "# " diagnostic-line note

Partly done by #386 (7d11ee98) (2026-12-04 review): point 3 in Testing.md (node:test prints a test's console.log as `# ` lines: never filter a test log with `^#`). Left: point 1 (stale room.wasm), point 2 (where a room's sky is drawn, 0497's point 2), point 4.
