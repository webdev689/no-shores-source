---
id: 516
title: "Two workers' Rust builds and the controller's ran the 15 GB container out of memory and restarted it"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/run-worker.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Workers section caps live workers at 2 (WORKERS_MAX) and disk at 15 GB, but sets nothing on build jobs or memory; run-worker.sh starts claude with no CARGO_BUILD_JOBS"
area: "workers"
date: 2026-12-01
session_context: "PR #321: widows-walk and saltfang built and tested the room crate while the controller ran `cargo test -p room --lib` for an audit fix; the controller's build died with exit 137, the container restarted, both workers stopped mid-item and an incremental cache was left half-written (rust-lld undefined hidden symbols until `cargo clean -p room`). Resumed with CARGO_BUILD_JOBS=2, the next hours ran without a restart; widows-walk and saltfang both reported the same in OBSERVATIONS."
parked_until:
resolved:
resolution:
proposed_rule: "run-worker.sh exports CARGO_BUILD_JOBS=2 for each worker, Toolkit.md says the controller builds with CARGO_BUILD_JOBS=2 while workers run, and a link failure on undefined hidden symbols after a killed build is cured by `cargo clean -p <crate>`."
reference: "PR #321, commit 960a358e4; workers widows-walk and saltfang"
commands_verified: "free -g: 15 total; a killed build left `cargo test -p room` failing to link until `cargo clean -q -p room`; after it, 1469 room tests passed with CARGO_BUILD_JOBS=2 beside two workers"
---

**Another instance, without a restart (2026-12-04, #368):** with cargo builds held to one at a time, a page worker's
`node --test` runs (dungeon-sized meshes, one failing `assert.deepEqual` over large typed arrays that was SIGKILLed)
met the kernel's out-of-memory notice twice while the lead's cargo tests ran. Node test runs count against the same
memory; the one-build rule does not cover them.

Partly done by #381 (4e368be0) (2026-12-04 review): one build at a time (kit/cargo-lock.sh:21) holds memory to one build; left: no CARGO_BUILD_JOBS export, the `cargo clean -p <crate>` cure for undefined hidden symbols is unwritten (grep "cargo clean" over bible and tools: empty), node test runs take no lock

Partly done by #386 (7d11ee98) (2026-12-04 review): Toolkit.md: a build killed midway (undefined hidden symbols) is cured by cargo clean -p <crate> in the failing profile. Left: no CARGO_BUILD_JOBS export; node test runs share the memory.
