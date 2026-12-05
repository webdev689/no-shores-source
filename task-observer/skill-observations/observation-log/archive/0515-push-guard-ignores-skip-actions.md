---
id: 515
title: "The push guard refuses a [skip actions] merge of main whose forge changes no workflow would run for"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: pre-push's publishing() and changed() read no commit message; Toolkit.md's Push guard row names ALLOW_PUBLISH only; earlier merges of main (08a049185, 96e536199) carried [skip actions] before the guard read merges against their first parent"
area: "git"
date: 2026-12-01
session_context: "PR #321: merging main brought #305's tools/forge/tools/sprite-forge/** changes, so pushing the merge would start modules.yml from the branch. GitHub runs no push or pull_request workflow for a push whose head commit says [skip actions], so nothing would publish, but the guard refused it; the owner was asked and said yes to ALLOW_PUBLISH=1 with [skip actions], and CI ran on the next ordinary push."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "The push guard lets through a branch push whose pushed head's message carries [skip actions] or [skip ci] (GitHub starts no workflow for it), and Toolkit.md says to merge main that way when main's own changes touch a publishing path, then push an ordinary commit so CI runs."
reference: "PR #321, commit 1ce8bb128"
commands_verified: "git push refused: 'would start the publishing workflow .github/workflows/modules.yml'; ALLOW_PUBLISH=1 git push of the [skip actions] merge passed; the next push 422953f27 passed the guard unaided"
---
