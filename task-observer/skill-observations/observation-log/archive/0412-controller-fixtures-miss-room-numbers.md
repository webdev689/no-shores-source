---
id: 412
title: "`npm run -s fixtures` leaves the room's written fixtures stale, so a page test fails in the controller's checkout after a merge"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/workers/brief-common-template.md", "package.json"]
siblings_checked: "family: the fixture steps the kit names: run-worker.sh (runs fixtures then `cargo test -q -p room written_for`: a worker is covered), the brief template's rule (`npm run -s fixtures` alone), Toolkit.md's Workers section (names both for a worker's start). The controller's own checkout follows only the template wording."
area: "no-shores-source, testing a merge in the controller's checkout"
date: 2026-11-30
session_context: "Merging the breakables-out worker into #301, then running its 13 page test files in the main checkout after `npm run -s fixtures`: patrolBreakables.test.ts 'the page's props that smash are the room's' failed, reading target/protocol/room-numbers.json written by an earlier room run. The worker's own run had passed: run-worker.sh also runs `cargo test -q -p room written_for`."
parked_until:
reference:
commands_verified: "npm run -s fixtures (run; exit 0); node --test game/patrolBreakables.test.ts (run; 1 fail, stale room-numbers.json); cargo test -q -p room written_for (run; then 5/5 pass)"
resolved: 2026-12-04
resolution: "#382 (5a456230): package.json:18 fixtures also runs `cargo test -p room --lib -- written_for` and room-wasm's elite writer (run-worker.sh now runs fixtures alone); the second instance's stale wasm is refused by builtFile (server/builtForTests.ts:47-48, read by server/dwellingHost.test.ts)"
---

**Issue:** `npm run -s fixtures` is schema, wasm and the protocol crate's tests. The room crate's `written_for` tests
write other files the page's tests read (`target/protocol/room-numbers.json`, the schedule, the arts' first levels).
run-worker.sh runs both, so a worker never sees this. The brief template and the controller follow the wording
"run `npm run -s fixtures`" alone, and a merge that changed what the room writes leaves a stale file: a page test
fails for a reason that is not the code.

**Suggested improvement:** Make `npm run -s fixtures` also run `cargo test -q -p room written_for` (one command for
everyone, the structural fix), or name both steps wherever the kit says "fixtures".

**Principle:** When one setup step has two halves and only the automated path runs both, the hand-run path will
miss the second: put both halves behind the one name people type.

**Second instance, same session:** after merging a worker whose fix changed gear's `settle_words`, the controller's
checkout ran `server/dwellingHost.test.ts` on its old `target/` WebAssembly room and the new refund test failed
(1 of 13); `npm run -s fixtures` rebuilt it and all 13 passed. Any merge that touches `crates/` needs the fixtures
rebuilt in the controller's checkout before its page or server tests mean anything.
