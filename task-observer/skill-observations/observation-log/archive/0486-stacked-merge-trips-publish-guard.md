---
id: 486
title: "Merging a stacked base that touched a publishing path makes your own branch's push start the publishing workflow: rebuild on your pushed head instead"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the pre-push guard's own doc names a merge of main bringing a publishing path in; it says nothing of a stacked branch merging its base PR's branch, nor the way round"
area: "git"
date: 2026-12-03
session_context: "#372 is stacked on #369. I merged #369's newest head (which carried the wilds kit under tools/islands/**) to stay current; the push of my branch was refused because island-modules.yml would run from it and publish to R2. My commits did not need the merged work."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "Toolkit.md, stacked branches: merge the base branch only when your work needs its new commits; if the push guard names a publishing workflow the merge brought in, rebuild the branch on its own pushed head (cherry-pick your commits) rather than pushing with ALLOW_PUBLISH, which needs the owner's yes. CI on the PR still tests against the base's latest."
reference: "tools/claude-toolkit/git-hooks/pre-push; .github/workflows/island-modules.yml (on.push.paths tools/islands/**); PR #372 pushed ab6f15ab..398d0546"
commands_verified: "git cherry-pick 00c35527 0950ffbe onto origin/ccr-149968db-3j67oy; git range-diff showed the code commits identical; git push passed the guard and its quick checks"
---

The guard did its job. The cost was a merge that added nothing my commits used, made only to keep the branch current;
the pull request's CI merges head into base anyway.
