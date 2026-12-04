---
id: 476
date: 2026-12-03
status: actioned
type: tool-misfire
skill: []
target_file: ["bible/03-Code/Testing.md"]
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: CI's page part writes target/protocol/ only with the fixtures writers (toolchain.rs), so a client test reads only a file one of them writes, checked on a fresh target/protocol/."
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

Routed at the 2026-12-04 review: `skill:` read client fixtures (no-shores-source), which does not perform this fix; the fix goes to `target_file:`.

Partly done by #382 (5a456230) (2026-12-04 review): fixtures now runs the same writers as CI's page part (package.json:18 against crates/xtask/src/toolchain.rs:101-125) and builtFile names a missing file in a fresh checkout; left: a leftover fixture from another test still passes locally, and no note says a client test reads only what those writers write (Testing.md:52-58)
