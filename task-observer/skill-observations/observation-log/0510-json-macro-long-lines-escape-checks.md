---
id: 510
title: "Rust lines over 120 characters inside json! (which rustfmt does not wrap) pass cargo fmt --check; a reviewer found two"
status: open
type: check-gap
skill: []
proposes_skill: []
target_file: ["xtask/src/repo.rs"]
siblings_checked: "unchecked: whether cargo xtask repo measures .rs line length at all (the worker says it does not catch these)"
area: "checks"
date: 2026-12-05
session_context: "#369 cloud worker daily-forest: crates/room-wasm/src/run_door.rs:158 and :340 inside json!; fixed by the worker after its reviewer. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "w369/daily-forest commit 09f20e0c"
commands_verified: "none run by the controller"
---
A line-length check over .rs files (rustfmt's max_width) in cargo xtask repo would catch macro bodies rustfmt leaves alone; a new check needs the owner's agreement.
