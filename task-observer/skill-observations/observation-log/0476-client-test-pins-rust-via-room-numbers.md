---
id: 476
date: 2026-12-03
status: open
type: tool-misfire
skill: client fixtures (no-shores-source)
---
# A client test pinned to a fixture CI's page runner never writes

A client test had to check that the hull mouths the page draws match the rules' arms. Reading the Rust source is
refused by `xtask repo`. So the first fixture tried was one written by a naval test. CI's page runner writes
`target/protocol/` only from the room's `written_for_the_page` / `written_for_the_clients_test` tests, protocol, and
room-wasm's `writes_them_for_the_browser`. A naval-written file would pass offline (left over from a local run) and
fail in CI.

**Lesson:** before pinning a client test to a fixture, check `.github/workflows` for which tests the page runner runs.
Add the numbers to a fixture one of those already writes, such as `room-numbers.json` from
`crates/room/src/public/page_numbers_tests.rs`. Then check the test against a fresh `target/protocol/`, not a leftover.
