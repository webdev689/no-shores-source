---
id: 455
title: "Testing a pull request merged with main in the main checkout leaves it dirty, and the cloud stop hook asks to commit and push the merge the push guard refuses"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit's Audits section pins an auditor in a worktree and says `git merge-tree` for a conflict check, but says nothing of where to build and test a merge of main; the hand-off's 'Publishing from a branch' forbids pushing such a merge without the owner's yes"
area: "git-workflow"
date: 2026-12-01
session_context: "Picking up #335 (World 2.0's towns): main had taken #333 to #347 since the pull request's CI ran. A `git merge --no-commit origin/main` in the main checkout let the town, layout, city, bake, land-wasm and room tests and the JavaScript suite run on the merged tree (all pass), but each turn's end met the stop hook 'There are uncommitted changes... commit and push', which the push guard (modules.yml) and the hand-off's rule forbid; the session had to wait in the foreground to stop the hook repeating, then abort the merge."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "To test a branch merged with main without pushing the merge, merge in a scratch worktree (`git worktree add --detach target/merge-wt <branch>`, merge origin/main there, link node_modules, its own CARGO_TARGET_DIR), so the main checkout stays clean and the stop hook stays quiet."
reference: "PR #335, head 766d03d3"
commands_verified: "git status during the run: 'merge in progress. no conflicts', 416 files staged; after `git merge --abort` HEAD equals origin/ccr-66213cb2-0rv19j (8569971a)"
---
