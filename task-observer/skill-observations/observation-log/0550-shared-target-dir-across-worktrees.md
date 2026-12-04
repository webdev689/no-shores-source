---
id: 550
title: "A scratch worktree of main built into the repo's own target/ overwrote the branch's test binaries and build-script outputs: same crate, same artifact names"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked — no skill covers switching a change off in a second checkout; the repo's fingerprint rule ('a value moves only once switching the change off restores the old one') invites exactly this."
area: "checking a pinned fingerprint by building the old code beside the branch"
date: "2026-12-03"
session_context: "Branch ccr-65133a48-fraycv (crouch removal). To prove each moved fingerprint came from the smaller float layout alone, main was checked out with `git worktree add` in the scratchpad, given only the new layout, and tested with CARGO_TARGET_DIR pointed at the repo's target/ to save a rebuild. Workspace crates got the same metadata hash in both checkouts, so the worktree's room-wasm test binary replaced the branch's while a long `cargo test` was running (it ran the old binary: old pins, old HEALTH index), its build-script OUT_DIRs pointed at the worktree (dungeon build.rs panicked once the worktree was removed), and a later build linked a stale `movement` rlib (E0560 no field `let_go`)."
commands_verified: "seen: room-wasm lib failures naming the old pins de012988/642a0493 in the branch's run; `cargo test -p room-wasm` panicking in crates/dungeon/build.rs on the removed worktree's content path; E0560 on `let_go` until `cargo clean -p <every workspace member>` (17.4 GiB removed)."
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/hooks/rtk-guard.py:204-214 refuses a CARGO_TARGET_DIR (inline or exported) or --target-dir inside another checkout; Testing.md:103-105, Toolkit.md:90"
---

A second checkout of the same workspace must build into its own target directory (a fresh CARGO_TARGET_DIR in the
scratchpad), never the repo's. Cargo names a workspace crate's artifacts by its package and profile, not by where
its source lives, so two checkouts sharing target/ overwrite each other's rlibs, test binaries and build-script
outputs, even under a run already in progress. If it happened: `cargo clean -p` each workspace member, then rerun
every test that ran while the second checkout was building.
