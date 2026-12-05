---
id: 501
title: "The pre-push hook runs `cargo check`, not clippy: run clippy over the workspace's targets before pushing Rust"
status: actioned
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "CLAUDE.md"]
siblings_checked: "checked: the pre-push hook printed `cargo check -q --workspace --all-targets` only; CI's `check (rest)` runs `lints (Rust)` (clippy -D warnings) and failed on a redundant closure and one-letter names in test code"
area: "Rust checks"
date: 2026-12-03
session_context: "Underbough's audit pushed tests with `|name| f(name)` and `let o`/`|l|`; the push went through and CI's lints failed on 344412b43, costing a CI round."
parked_until:
resolved_by:
proposed_rule: "Before pushing Rust, run `cargo clippy -q --workspace --all-targets -- -D warnings` (or only the crates touched with -p) alongside `cargo xtask repo`; the pre-push hook does not lint."
reference: "CLAUDE.md Musts: Done means cargo xtask check passes"
commands_verified: "cargo clippy -q --workspace --all-targets -- -D warnings"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/git-hooks/pre-push:119-121 runs `cargo clippy -q --workspace --all-targets --locked -- -D warnings` when Rust changed (in place of cargo check); Toolkit.md:88"
---

The pre-push hook's quick checks leave Rust lints to CI.
