---
id: 428
title: "An audit's revert check that restores a Rust file by moving or untarring a saved copy back leaves cargo running the reverted build"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Audits section says to revert each fix's own lines and see its assertion fail; it says nothing of how to restore the file"
area: "testing"
date: 2026-11-30
session_context: "PR #314's audit: each fix was reverted by copying the file aside, writing the revert, running the test, then shutil.move of the copy back. The copy's mtime was older than the reverted write, so cargo saw no change and the next `cargo test -p naval` failed `bare_yards_set_no_sail` with the reverted code's result (rung 2) until the restored files were touched. Also PR #348's rules worker (2026-12-01): sources restored with `tar xf` after a revert check kept their old mtimes, so cargo reused the reverted build and the new tests failed until the files were touched. Also PR #368's lead (2026-12-04): a mutation script restored each file with `mv \"$f.keep\" \"$f\"`; the crate run after the last mutation reused that mutant build and failed the chapel water law until the files were touched. Also PR #368's lead (2026-12-04, design pass): a probe's restore `cat $S/model.ts.saved > model.ts` ran with the copy saved elsewhere ($S unset in the earlier call), so the shell's redirect emptied model.ts; git diff showed 141 deletions and the real copy was found and written back."
parked_until:
resolved: 2026-12-04
resolution: "#381 (4e368be0): kit/mutate.sh saves to a path it owns, refuses old text not there once or a copy never written back, writes the text back and touches the file (:13,24,40); Toolkit.md:122-125; template:85-87"
proposed_rule: "Third instance, so a barrier rather than wording: a kit script (tools/claude-toolkit/mutate.sh <file> <old> <new> <test filter>) that applies one mutation, runs the filtered test, writes the saved text back and touches the file, so no hand-rolled restore can keep an old mtime. Until it exists: after a revert check, restore the file by writing its saved text back (not moving a copy over it), or touch it, so cargo rebuilds from the restored source; rerun the crate's tests once after the last restore."
reference: "PR #314"
commands_verified: "cargo test -q -p naval --lib bare_yards_set_no_sail failed with left 2 after the move-back; passed after touch crates/naval/src/fight_helm.rs crates/naval/src/captain/mod.rs"
---

**Another instance (PR #348, 2026-12-01):** the rules worker saved its sources with `tar` and restored them with
`tar xf`, which keeps the saved mtimes: cargo reused the reverted build and the worker's new tests failed until it
touched the files. The controller's own revert check in the same pull request `touch`ed the restored file.

**Third instance (PR #368, 2026-12-04):** the lead's own dungeon mutation script used `cp f f.keep; sed -i ...; mv
f.keep f`. Each later mutation rebuilt the crate (its own sed gave a new mtime), so only the final whole-crate run was
stale: it failed `a_flooded_chapel_rises...` with the water mutation's 0.3 m until `touch crates/dungeon/src/*.rs`. The
room's mutation script, which wrote the saved text back with Python, had no such trouble. The earlier entry was in the
log and the scan printed its title; nothing at the moment of writing the script brought it to mind.

**A restore that destroys (2026-12-04, #368 lead):** a probe saved `model.ts` with `cp f $PWD/../f.saved || cp f
$S/f.saved`; the first copy succeeded, so the restore `cat $S/model.ts.saved > model.ts` read a missing file and the
redirect emptied `model.ts` (141 lines). `git diff --stat` showed it at once and the copy was written back. The
proposed `mutate.sh` should save and restore by one path it owns, refuse a restore whose copy is missing, and touch.
