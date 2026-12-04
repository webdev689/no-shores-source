---
id: 532
title: "A worker's background check that ran over 10 minutes (the room set) was stopped by its runner and its result lost"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked 0076 (parallel full checks contend, actioned) and 0322 (a GPU picture slow): neither covers a runner's cap on one background command"
area: "workers"
date: 2026-12-02
session_context: "#335 S5 round two: the room test set takes 10-15 minutes; one background run was stopped at the runner's limit and lost, another by a container restart"
parked_until:
resolved:
resolution:
proposed_rule: "A worker runs the room set as named test files in turn, each under 10 minutes, writing each file's result to a log in its worktree."
reference: "PR #335, ~/wt/reports/s5-layouts.md OBSERVATIONS"
commands_verified: "the worker's report: a background check over 10 minutes was stopped by its runner and lost once"
---
