---
id: 469
title: "22 wire round-trip tests in server/ and client/src/network/ fail locally until the Rust tests that write their fixtures have run"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "none: the target is the toolkit note's testing advice, no skill family"
area: "testing what changed"
date: 2026-12-02
session_context: "PR #356 round two: `node --test \"server/**/*.test.ts\" \"client/src/network/*.test.ts\"` showed 22 failures (ENOENT on target/protocol/room-numbers.json and similar). Stashing the change gave the identical 22, so they were not the change's; the fixture files are written by crates/protocol and crates/room tests, which `cargo xtask check` (client_tests.rs) runs before the node tests."
parked_until:
reference: "crates/xtask/src/checks/client_tests.rs; crates/protocol/src/protocol_tests.rs"
commands_verified: "node --test server/**/*.test.ts client/src/network/*.test.ts (with and without the change, same 22 failures)"
resolved: 2026-12-04
resolution: "#382 (5a456230): Testing.md:52-58 names what the wire tests read and the one command; builtFile refuses a missing or stale fixture by name (server/builtForTests.ts:37,47-48)"
---

**Issue:** Running the node tests of what changed, without first running the Rust tests that write `target/protocol/*`, gives a block of unrelated failures. Each session must stash and rerun to show they are not its own, or report them as unexplained.

**Suggested improvement:** In the toolkit note's testing advice, say that the node wire tests read fixtures written by `cargo test -p protocol` (and the room crate's page-number tests), and either run those first or compare the failure list with and without the change.

**Principle:** A test run that depends on another suite's outputs should name that dependency where sessions read how to test, so a missing fixture is not mistaken for a regression.
