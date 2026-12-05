---
id: 548
title: "The pre-push quick checks run no `cargo fmt --check`, so an unformatted Rust line passes the push and fails CI's `format (Rust)`"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the pre-push hook printed `cargo xtask repo`, `npm run -s types`, eslint on the changed files and `cargo check -q --workspace --all-targets`; no rustfmt step. clippy and the tests passed locally; neither checks layout"
area: "git"
date: 2026-12-03
session_context: "PR #372's audit commit 15f95934 pushed past the hook; CI's `check (rest)` then failed `format (Rust)` on two long lines in crates/room/src/house_steps_tests.rs. Fixed with `cargo fmt --all` in 2bf0b915."
parked_until:
proposed_rule: "pre-push: add `cargo fmt --all --check` beside `cargo check` (it takes about a second). Until then, Toolkit.md: run `cargo fmt --all` before a commit that touches Rust. A new check needs the owner's agreement (CLAUDE.md)."
reference: "tools/claude-toolkit/git-hooks/pre-push; CI job 144468387294 on PR #372 (format (Rust) diff in house_steps_tests.rs:81 and :105)"
commands_verified: "cargo fmt --all; cargo fmt --all --check (clean); cargo test -p room --lib house_steps (2 passed); push of 2bf0b915 passed the hook"
resolved: 2026-12-04
resolution: "#382 (5a456230): same barrier: kit/git-hooks/pre-push:113-114 `cargo fmt --all -- --check` whenever a .rs changed; Toolkit.md:88"
---

The hook's quick checks caught nothing wrong, yet the push still cost a CI round. A one-second rustfmt check in the hook
would have refused it.
