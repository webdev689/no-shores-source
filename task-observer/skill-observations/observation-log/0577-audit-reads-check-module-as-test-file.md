---
id: 577
title: "The worker audit's NEVER FAILS reads a code file named *_tests.rs (xtask's client_tests.rs check) as a test file, keeps its code, and flags the file's new tests as never failing"
status: open
type: tool-defect
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/audit_checks.py"]
siblings_checked: "checked: the 0370/0447/0472/0499 hits name never-fails as test advice, not the audit's file rule; instance-specific"
area: "no-shores-source, kit"
date: 2026-12-04
session_context: "Observations review apply phase, kit-checks round 2 (decision 12) audit output."
parked_until:
resolved:
resolution:
---

## Issue

audit_checks.py's `TEST = (_tests?\.rs|/tests/.*\.rs|\.test\.(ts|mjs|cjs))$` matches
`crates/xtask/src/checks/client_tests.rs`, which is the "client tests" repo check itself, with its tests in a
`#[cfg(test)] mod tests` at its foot. `never_fails` takes back only the non-test files, so the check's code stayed as
the change made it and both new tests "passed with the change's code taken back". Reproduced by hand: the file's code
part taken back to 01f26c436 with its test module kept, `a_test_ci_runs_reading_more_than_the_messages_from_generated_is_refused`
panics (red, as it should); the other is a must-pass case that passes on the base by design.

The same holds for any Rust module whose name ends `_tests.rs` and holds code (room's `answer_tests.rs` and
`spread_tests.rs` hold only tests, so are rightly read as test files).

## Proposed fix

For a `.rs` file the name alone does not say test: read a file matching `_tests?\.rs` as a test file only when it
has no code before its `#[cfg(test)]` (or no `#[cfg(test)]` at all and every fn is a `#[test]`); else take back the part
above `#[cfg(test)]` and keep the test module, as the hand check did.
