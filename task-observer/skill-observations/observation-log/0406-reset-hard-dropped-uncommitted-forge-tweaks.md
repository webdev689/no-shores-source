---
id: 406
title: "Reordering commits with git reset --hard dropped the design pass's uncommitted hair.py edits while a render was reading the file"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Push guard row says only that a push from a branch that touches a publishing path is refused; nothing on how to push part of a branch"
area: "git"
date: 2026-11-30
session_context: "PR #305: the owner said to push the page and notes only, since any push touching tools/forge/tools/sprite-forge/** starts modules.yml. Reordering so the forge commit came last used git reset --hard with the design pass's hair.py tweaks uncommitted; they were lost and re-applied from the transcript before the running render's next step read the file. Then pushing <sha>:branch was refused: the pre-push hook checks only the worktree's HEAD, so a separate worktree at the page commit was needed."
parked_until:
proposed_rule: "To push part of a branch past a publishing path, check the part out in its own worktree (node_modules and generated linked) and push from there; never reset --hard with uncommitted edits, commit them first."
reference: "PR #305"
commands_verified: "git worktree add --detach /home/user/wt-page ae9fe6f8; git push origin HEAD:refs/heads/ccr-a2527a21-u156av passed the hook"
resolved: 2026-12-04
resolution: "#382 (5a456230): kit/hooks/rtk-guard.py:90-96 refuses `git reset --hard` with tracked files modified; Toolkit.md:88 \"To push part of a branch, use a worktree of its own, never `git reset --hard` over work\""
---
