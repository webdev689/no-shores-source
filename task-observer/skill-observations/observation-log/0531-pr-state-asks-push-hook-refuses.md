---
id: 531
title: "pr-state.sh says \"push it\" for a branch not checked out, and the pre-push hook refuses any push of a branch that is not the worktree's HEAD"
status: open
type: tool-misfire
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/pr-state.sh", "tools/claude-toolkit/held-branches.sh"]
siblings_checked: "checked: held-branches.sh listed nothing for it; the branch's 10 commits are ancestors of #369's head"
area: "kit"
date: 2026-12-05
session_context: "#369 controller, end-of-session step 4, branch ccr-36554dd6-f6nzkz. (session_01YQSt7xDQaF3vHPu6Skjunb)"
parked_until:
resolved:
resolution:
reference: "pre-push: refusing the push: refs/heads/ccr-36554dd6-f6nzkz ... dc4b4f430 is not its HEAD (3287b158b)"
commands_verified: "git merge-base --is-ancestor dc4b4f43020a HEAD"
---
pr-state could say "whole in <branch>, nothing to push" when the head is an ancestor of a pushed branch.
