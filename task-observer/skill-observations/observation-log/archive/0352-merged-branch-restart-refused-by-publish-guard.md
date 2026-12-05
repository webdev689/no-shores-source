---
id: 352
title: "A branch cannot take main in, by a restart or by a merge to clear a conflict, once main changed a publishing path since the branch's old head"
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: #348 (branch pushes starting publishing workflows) is the guard's reason; this is its cost on a branch whose PR merged"
area: "pushing"
date: 2026-11-28
session_context: "PR #263 merged as 1b1c5d8d. The session may push only to claude/rubber-banding-desync-fix-esqorf; restarted from main for a one-line hand-off change, the push's range from the old head ff3b18ee holds #259's tools/wreck changes, so wreck.yml would publish from the branch. Earlier the same guard refused merging main (#256 #259) into the open PR, so #263 merged at a head behind main, main's ci re-checking it. A force push was also refused by the auto-mode classifier.; also PR #323 (subreddit app): merging main to clear a hand-off conflict was refused for modules.yml"
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
reference: "PR #263; main 1b1c5d8d; local commit 096aa44c"
commands_verified: "git merge-base --is-ancestor origin/<branch> HEAD (fast-forward), then git push: pre-push names wreck.yml"
---
A session pinned to one branch name loses the hand-off rewrite after its PR merges whenever main touched a publishing
path in between. Proposal for the owner: the hand-off rewrite rides in the PR before its merge (as #256 did), or a
merged branch may be deleted on origin and pushed anew, so the push's range starts at main.

Seen again 2026-11-28 (#272): merging main into the branch to clear a conflict was refused for six publishing workflows; kept the branch clear of conflicts by placing its note lines beside main's rewrapped ones instead, checked with `git merge-tree --write-tree HEAD origin/main`.

**Another instance (PR #323):** merging `origin/main` into an open PR branch to clear a one-line conflict in
`bible/Hand-off.md` was refused, because main had changed a path `modules.yml` publishes from. Worked around
without the owner's yes: the unpushed merge was undone and the hand-off line placed where main's appended line could
not touch it, so GitHub merges the PR cleanly without the branch taking main in.
