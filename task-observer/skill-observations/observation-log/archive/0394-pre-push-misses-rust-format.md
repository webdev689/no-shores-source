---
id: 394
title: "The pre-push guard's quick checks run no cargo fmt --check, so a push of unformatted Rust fails CI's check (rest)"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: pre-push runs cargo xtask repo, npm run -s schema when stale, npm run -s types and eslint on changed files; no Rust format step"
area: "pre-push"
date: 2026-11-29
session_context: "Boarding deck goals (#295): the first push passed pre-push and every Rust test in CI, but check (rest) failed on format (Rust) for deck_goals.rs, crews.rs and deck_goals_tests.rs.; also PR #369 (2026-12-03): cargo fmt -p wilds formatted the new crate but not the lines added to room-wasm/src/lib.rs and xtask/src/checks/crates.rs; two pushes passed the hook and CI check (rest) failed on format (Rust)"
parked_until:
proposed_rule: "pre-push runs cargo fmt --all --check when any .rs file changed (it takes about a second), naming the files to format."
reference: "PR #295, CI run 46286491878 job 141420223283"
commands_verified: "cargo fmt --all --check after the fix: clean; CI check (rest) green on 89f4d9730"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/git-hooks/pre-push:113-114 runs `cargo fmt --all -- --check` when Rust changed (its output names the files) and refuses with \"Run `cargo fmt --all`\"; Toolkit.md:88 Push guard row"
---

A session also type-checked with `npx tsc --noEmit -p .`, which skips the test files' tsconfig; `npm run -s types`
(as Toolkit says) caught an assertion-narrowed test type the other missed. The pre-push hook already runs it.

**Another instance (2026-12-03, vast dungeons session).** Commit 08e045fc failed CI's "format (Rust)": a renamed test's
signature ran past 120 characters. `cargo xtask repo` and the pre-push hook's `cargo check` both passed. Second
occurrence of this finding (also logged as 0489, now folded in here): the proposal stands as a structural barrier,
`cargo fmt --all -- --check` in the pre-push quick checks.
