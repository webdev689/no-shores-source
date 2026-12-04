---
id: 362
title: "Subagents in worktrees whose cargo builds land in the main checkout's target leave build scripts with a removed worktree's path baked in"
status: open
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no family; Toolkit.md's worker rows name worktrees but not the target directory"
area: "subagents"
date: 2026-11-28
session_context: "PR #265 audit: three reviewer agents ran with isolation worktree and ran cargo tests; one reported its build output went into /home/user/no-shores-source/target. Afterwards cargo test -p room in the main checkout failed: crates/dungeon/build.rs could not read content/dungeon/landmarks.json (env!(CARGO_MANIFEST_DIR) of a removed worktree). cargo build -p dungeon passed; cargo clean -p dungeon -p room fixed the test profile."
parked_until:
resolved:
resolution:
reference: "PR #265"
commands_verified: "cargo test -q -p room --lib <name>: build.rs panic NotFound; cargo clean -q -p dungeon -p room then the same test passed"
---
**Issue:** A reviewer agent given its own git worktree still built into the main checkout's target directory, and a
build script compiled there with the worktree's manifest path was reused after the worktree was removed.

**Suggested improvement:** Toolkit.md's worker guidance: a worker in a worktree builds with CARGO_TARGET_DIR inside its
worktree (or runs no cargo at all for a read-only review); after workers finish, `cargo clean -p` the crates whose
build scripts read files by manifest path if a build script panics with NotFound.

**Principle:** Isolating a worker's checkout does not isolate its build cache; a shared cache keyed only partly on the
path can hand stale, path-baked artefacts back to the main tree.

**Another instance (2026-12-04, PR #369):** removing twelve finished agent worktrees after an audit pass left room's
and dungeon's build scripts in the shared `target/` pointing at a removed worktree; the next `npm run -s wasm` failed
with "the content file: NotFound" until `cargo clean --release -p dungeon -p room`. A worktree removal step in the kit
that cleans those two packages afterwards would close it.

Partly done by #381 (4e368be0), #382 (5a456230) (2026-12-04 review): a read-only reviewer gets its own target/ copy, never a link (kit/workers/page-worker-setup.sh:14,18-24; Toolkit.md:148-152), and a CARGO_TARGET_DIR in another checkout is refused (kit/hooks/rtk-guard.py:204-214); left: the `cargo clean -p room -p dungeon` cure after removing worktrees is unwritten and no kit removal step runs it

Partly done by #386 (7d11ee98) (2026-12-04 review): Toolkit.md: the cargo clean -p cure for a killed build. Left: a removed worktree's build scripts in the shared target/ (NotFound), unchecked in this pass.
