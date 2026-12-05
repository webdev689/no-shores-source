---
id: 413
title: "Deploy-path tests and clippy's disallowed methods fail only in CI: twice in one session a Worker's import list drifted"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "family: the checks the pre-push gate runs (cargo xtask repo, schema, types, eslint, cargo check); the brief template's per-commit checks (types, lint, format, fmt, repo, targeted tests). Neither runs clippy nor server/*Deploy*.test.ts; both misses reached CI."
area: "no-shores-source, checks before a push"
date: 2026-11-30
session_context: "PR #301: CI 1624 failed on accountsDeploy.test.ts (keeping.ts gained an import of a new keeperWords.ts, not in the accounts' deploy paths); CI 1652 failed on roomsDeploy.test.ts (worldData.ts gained a type import of layouts.ts, pulling the city into the rooms' imports) and on clippy::disallowed_methods (f64::hypot in a room integration test). Each was a worker's or an earlier session's change, tested by 'the tests of what changed'."
parked_until:
reference:
commands_verified: "node --test server/accounts/accountsDeploy.test.ts (run: red, then green after the fix); node --test server/roomsDeploy.test.ts server/accounts/accountsDeploy.test.ts server/keepingDeploys.test.ts (run: 11 pass after the fix); cargo clippy -q -p room --all-targets -- -D warnings (run: clean after libm::hypot)"
resolved: 2026-12-04
resolution: "#381 (4e368be0), #382 (5a456230): kit/git-hooks/pre-push:122-125 runs the four deploy tests (DEPLOY_TESTS :92) when a .ts under client/src or server, or a workflow, changed; :119-121 clippy -D warnings in place of cargo check; :114 fmt; :129-132 room-wasm agreement pins on any crate or content change (4th instance); for workers kit/workers/audit_checks.py:61-88 PINS NOT RUN"
---

**Issue:** The deploy-path tests (`server/roomsDeploy.test.ts`, `server/accounts/accountsDeploy.test.ts`,
`server/keepingDeploys.test.ts`, `server/bot/botDeploy.test.ts`) check that every file a Worker imports lies under its
workflow's deploy paths. They fail when any file in a Worker's import closure gains an import, often a client file,
whose own tests are "the tests of what changed". Clippy's `disallowed_methods` (f64::hypot, powf and the rest, for
numbers alike on every platform) is not in the pre-push gate, which runs `cargo check`, nor in the worker brief's
per-commit checks. Both kinds failed in CI on one pull request in one session, each found only after a 20-minute run.

**Suggested improvement:** The pre-push gate runs the four deploy tests (under 2 s together) whenever a pushed file
is a `.ts` under `client/src` or `server`, or a workflow; and `cargo clippy -q --workspace --all-targets -- -D warnings`
in place of `cargo check` when Rust changed (or clippy on the changed crates). A barrier, since this is the second
miss of the deploy-path family.

**Principle:** A check whose subject is a file's reach, not its content, never runs as "the tests of what changed":
put it in the gate every push passes.

**Third instance, same session, the controller's own:** CI on b1966b4a7 failed `format (Rust)`: the controller's own
`sed` edit (`.hypot` to `libm::hypot`) left a line rustfmt wraps, and neither the controller nor the pre-push gate ran
`cargo fmt --all --check` (the hand-off already lists the missing format check as the owner's to agree). Running
`cargo xtask check rest` locally (about the time of one CI round) caught it with every other non-test step: a session
that pushes a fix to a long-running pull request saves rounds by running that one part before the push.

**Fourth instance, a worker's:** the vaults worker made a candle-bearing table unbreakable, which changes the room's
dungeon door's answer, and re-ran only `cargo test -p room` after that round; room-wasm's
`the_agreed_dungeons_read_as_the_bytes_the_browser_checks` (pinned in content/fingerprints.txt) failed on the
controller's merged tree. A change under crates/room or crates/dungeon reaches the room-wasm and browser agreement
pins: the brief's "tests that pin code you change are yours" names them, but nothing runs them.
