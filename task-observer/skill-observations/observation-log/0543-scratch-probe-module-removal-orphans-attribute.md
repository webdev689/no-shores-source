---
id: 543
title: "Removing a scratch probe module by matching its `mod` line left its `#[cfg(test)]` attribute orphaned after cargo fmt"
status: declined
skill: task-observer
target_file: bible/03-Code/Toolkit.md
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (vast dungeons, phase 1b)
resolved: 2026-12-04
resolution: "one-off; the build refused the orphan (12-04 review)"
---

**Issue.** A throwaway probe was wired as `#[cfg(test)] mod zz_scratch_tests;` on one line; `cargo fmt` split it onto
two lines, and the cleanup that removed the `mod` line left `#[cfg(test)]` at the end of `crates/room/src/lib.rs`,
which then attached to nothing and broke the crate's build. Later probes this session were appended as an inline
`#[cfg(test)] mod zz_probe { ... }` block at a file's end and removed by cutting from that block's first line to the
end, which left nothing behind three times over.

**Proposed.** In the Toolkit note's testing tips: put a scratch probe in an inline `mod zz_probe { }` block at the end
of the file it probes, and remove it by cutting from its `#[cfg(test)]` line to the end; grep for `zz_` before a
commit.
