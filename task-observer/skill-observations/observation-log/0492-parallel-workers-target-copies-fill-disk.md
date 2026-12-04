---
id: 492
title: "Five parallel workers each copying the 7.7 GB cargo target, plus incremental caches, filled the disk mid-run; command output was lost while it was full"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "0432 (three builds ran the container out of memory) is the same family, memory not disk; the worker brief template (brief-common.md) carries the copy-target step to every worker, so the fix is one line there and in Toolkit.md's worker section"
area: "no-shores-source, parallel workers"
date: 2026-12-03
session_context: "#368 vast dungeons: five worktrees (chambers, crossing, wiring, two audit fixers) each copied target/ (7.7 GB); two workers reported 'No space left on device' mid-run (the crossing and the dressing fixer), one freed its own target/debug/incremental and reran with CARGO_INCREMENTAL=0; the harness lost command output meanwhile, since /tmp/claude-0 is on the same volume. The lead freed 8 GB by removing merged worktrees and moving a finished worker's target into its merge worktree instead of copying."
parked_until:
resolved:
resolution:
proposed_rule: "The worker brief sets CARGO_INCREMENTAL=0 and caps parallel Rust workers by free disk (df / at least 10 GB per worker plus 10 GB); the lead removes each worktree once merged and reuses a finished worker's target for its merge (mv, not cp)."
reference: "branch ccr-4ee1b4d3-7gqppx"
commands_verified: "df -h /; du -sh .claude/worktrees/*; mv <worker>/target <merge>/target"
---

The brief's copy step was right for two workers and wrong for five: nothing checks free disk before a worker starts.
A barrier would be the spawn step refusing (or the brief's first command failing) when df shows less than the
per-worker need.
