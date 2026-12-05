---
id: 598
title: "The pre-push hook refuses pushing any commit that is not the worktree's HEAD, so a briefs-only branch for cloud workers cannot be published; cloud-rules.md still describes one"
status: open
type: doc-drift
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/hooks", "/root/wt/briefs/cloud-rules.md"]
siblings_checked: "checked: git push of a commit-tree commit to w369/briefs refused (pre-push: not its HEAD); --no-verify refused by the Bash guard"
area: "workers"
date: 2026-12-05
session_context: "#369 controller starting rm-patrol2; the prompt went inline instead. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "none"
commands_verified: "git push origin <commit-tree sha>:refs/heads/w369/briefs (refused)"
---
Either cloud workers' briefs go inline (as every #369 cloud worker's did) and cloud-rules.md says so, or a briefs
branch is pushed from a worktree that has it checked out.
