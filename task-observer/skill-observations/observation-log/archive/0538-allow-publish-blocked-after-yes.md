---
id: 538
title: "The auto-mode classifier refused the push guard's ALLOW_PUBLISH=1 push after the owner's yes in AskUserQuestion; it passed after the owner wrote 'Merge and deploy' in chat"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the pre-push hook's message names ALLOW_PUBLISH=1 as the owner-approved path"
area: "push-guard"
date: 2026-12-03
session_context: "#335: merging main into the branch brought sprite-forge and freesound paths; the merge was pushed with [skip ci] so no publishing run started"
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "To push past the guard, ask the owner in chat (not only a picker) to say 'push with ALLOW_PUBLISH=1', and mark the merge commit [skip ci] pushed alone, then push the next commit for CI."
reference: "PR #335, merge 7d1ffde94"
commands_verified: "runs list after the push: no workflow run on 7d1ffde94"
---
