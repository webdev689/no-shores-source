---
id: 561
title: "The pond worker hit three known traps: parallel cargo OOM, protocol tests before npm run schema, and the worktree guard on compound git"
status: superseded
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: no family; restates 0313 (parallel builders OOM), 0483 (schema), 0490 (worktree guard compound commands)"
area: "subagents"
date: 2026-12-04
session_context: "PR #369 pond worker (forest-block ponds, dungeon water fishing) reported: its cargo build beside the controller's ran the container out of memory; cargo test -p protocol after an .fbs edit failed until npm run schema; the worktree guard refused compound git commands. The deep-link worker added: page tests reading target/ cannot run in a no-cargo worker."
parked_until:
resolved: 2026-12-04
resolution: "restates 0313, a 0483 and 0490; carried by those clusters (12-04 review)"
reference: "PR #369"
commands_verified: "worker reports only (relayed via OBSERVATIONS lines)"
---
**Issue:** Each trap is already logged (0313, 0483, 0490); this is one more instance of each, from a worker whose
brief did not carry them.

**Proposed fix:** the kit's worker brief template carries the three as standing lines (one cargo build at a time,
`npm run schema` after any `.fbs` edit, one git command per call in a worktree), so the controller need not recall
them per brief.
