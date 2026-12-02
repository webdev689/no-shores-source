---
id: 428
title: "An audit's revert check that restores a Rust file by moving or untarring a saved copy back leaves cargo running the reverted build"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Audits section says to revert each fix's own lines and see its assertion fail; it says nothing of how to restore the file"
area: "testing"
date: 2026-11-30
session_context: "PR #314's audit: each fix was reverted by copying the file aside, writing the revert, running the test, then shutil.move of the copy back. The copy's mtime was older than the reverted write, so cargo saw no change and the next `cargo test -p naval` failed `bare_yards_set_no_sail` with the reverted code's result (rung 2) until the restored files were touched. Also PR #348's rules worker (2026-12-01): sources restored with `tar xf` after a revert check kept their old mtimes, so cargo reused the reverted build and the new tests failed until the files were touched."
parked_until:
resolved:
resolution:
proposed_rule: "After a revert check, restore the file by writing its saved text back (not moving a copy over it), or touch it, so cargo rebuilds from the restored source; rerun the crate's tests once after the last restore."
reference: "PR #314"
commands_verified: "cargo test -q -p naval --lib bare_yards_set_no_sail failed with left 2 after the move-back; passed after touch crates/naval/src/fight_helm.rs crates/naval/src/captain/mod.rs"
---

**Another instance (PR #348, 2026-12-01):** the rules worker saved its sources with `tar` and restored them with
`tar xf`, which keeps the saved mtimes: cargo reused the reverted build and the worker's new tests failed until it
touched the files. The controller's own revert check in the same pull request `touch`ed the restored file.
