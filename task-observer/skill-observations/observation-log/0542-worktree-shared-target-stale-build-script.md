---
id: 542
title: A baseline measured in a scratch git worktree sharing the main target dir leaves a build script pointing at the removed worktree
status: open
skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (vast dungeons, phase 1)
---

**Issue.** To measure a test's old numbers, a worktree of HEAD was added under the scratchpad and its tests run with
`CARGO_TARGET_DIR` set to the main checkout's `target/`. After `git worktree remove`, the next `cargo test -p dungeon`
in the main checkout failed in the crate's build script (`content/dungeon/landmarks.json` not found), because the
cached build-script run had been made from the worktree's path. `cargo clean -p dungeon` fixed it.

**Proposed.** In the Toolkit note's testing tips: measure a baseline in a worktree with its own target dir, or run
`cargo clean -p <crate>` in the main checkout after removing the worktree.

Routed at the 2026-12-04 review: `skill:` read task-observer, which does not perform this fix; the fix goes to `target_file:`.
