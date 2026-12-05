---
id: 511
title: "A worker checked out the base commit while its page suite ran in the background, voiding that run; it compared against the base in the same worktree"
status: open
type: workflow-gap
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "unchecked: whether the worker rules say to compare against a base in a separate worktree"
area: "workers"
date: 2026-12-05
session_context: "#369 cloud worker house-forest reported it; its first page run was void. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "w369/house-forest report"
commands_verified: "none run by the controller"
---
Comparing a failing test against the base belongs in a separate worktree (git worktree add), never a checkout in the
worktree a background suite is reading. A line in the worker rules (common-369.md, Toolkit.md Workers) would carry it.
