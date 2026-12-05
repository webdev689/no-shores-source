---
id: 533
title: "A scratch worktree built into the main tree's target dir left build scripts that read the worktree's path, and combat's lib from the worktree's sources; the main tree's tests then failed or ran stale code"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "CLAUDE.md"]
siblings_checked: "family: checks that build another tree (a pin's switch-off check, an audit's pinned tree, a revert check). The fingerprints file says to switch a change off to check a moved value; nothing says where to build the switched-off tree."
area: "no-shores-source, checking a moved fingerprint by switching the change off"
date: 2026-12-02
session_context: "PR #348's merge of main (the weapon tiers): to show each merged pin moves only with the Animas' two new statuses, main plus the status layout alone was built in a scratch worktree with CARGO_TARGET_DIR set to the main tree's target, to reuse its dependencies. Back in the main tree, room's and dungeon's build scripts panicked reading content under the removed worktree, and after cleaning those, room failed to compile against a combat lib with no `anima` module (the worktree's). Cleaning every workspace package in both profiles (6.9 GiB) fixed it; the pinned suites then passed."
parked_until:
reference: "PR #348, merge 86160217"
commands_verified: "CARGO_TARGET_DIR=<main>/target cargo test in the worktree: run; cargo test -p room-wasm --release door in the main tree: run, 'failed to run custom build command for room' (path under layout-wt), then E0433 'cannot find anima in combat'; cargo clean -p <every workspace package> and --release: run; the door and agree tests: run, pass"
resolved: 2026-12-04
resolution: "#381 (4e368be0), #382 (5a456230): kit/hooks/rtk-guard.py:204-214 refuses a build whose CARGO_TARGET_DIR or --target-dir lies in another checkout; Testing.md:103-105; switch-off in place via kit/mutate.sh"
---

**Issue:** Cargo keyed the worktree's workspace crates to the same artifacts as the main tree's, so a scratch tree
sharing the target dir replaced the main tree's build-script binaries (which bake in `CARGO_MANIFEST_DIR`) and a
library, and cargo did not rebuild them when the main tree ran next. Tests then failed for reasons that were not in
the code, or could have passed on stale code.

**Suggested improvement:** The Toolkit note says: build a switched-off or pinned tree in its own target dir (or
`cargo clean` every workspace package in both profiles before trusting the main tree's next run); never share the
main tree's.

**Principle:** A build cache is part of the tree it was built from; lending it to another tree makes every later
result from it suspect until it is cleaned.
