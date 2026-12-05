---
id: 400
title: "Merging main into a feature branch (to fix CI, or only to refresh it) pulls main's asset paths and trips the publish guard"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Push guard row says a merge of main that brings such a path is refused"
area: "pre-push"
date: 2026-11-29
session_context: "PR #299 (2026-11-30): main merged only to have CI run against today's main; the push was refused naming freesound.yml; the merge was dropped, since ci.yml runs on pull_request and its merge ref already holds current main. PR #300: CI merged the head with main, whose new rankUps.test.ts failed against the branch's emblem catalogue; fixing it needed main's file, so main was merged, and main's content/audio/freesound.json change made the push start freesound.yml from the branch."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "A path main already published (its change is on origin/main) should not count against a branch's merge of main; the guard compares the push's asset-path diff against origin/main, not against the branch's old head."
reference: "PR #300, push of 6d03081b5 with the owner's ALLOW_PUBLISH yes"
commands_verified: "git push refused naming freesound.yml; ALLOW_PUBLISH=1 git push succeeded"
---

**Second instance (PR #299, 2026-11-30):** a branch that merged cleanly with main was merged with main only to get a CI run on today's main. ci.yml runs on `pull_request`, whose merge ref already merges the current main, so any push to the PR re-runs CI against it: the merge was unneeded, and dropping it (cherry-picking the new commit onto the PR head) let the push through without ALLOW_PUBLISH.

**Principle:** before merging the base into a branch, check whether CI already tests the merge with the current base; merge only for a conflict or a change the branch needs from it.

**Third instance (PR 299, 2026-11-30):** the branch conflicted with main only where both appended a line to the end of the decisions index. Merging main to resolve it tripped the guard again (freesound.yml). Moving the branch's new line beside related entries, away from the end main appends to, made the branch merge cleanly, so CI ran on the pull request's merge with no merge of main pushed and no publish started.
