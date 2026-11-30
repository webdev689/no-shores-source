---
id: 400
title: "Merging main into a feature branch to fix CI pulls main's asset paths and trips the publish guard"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's Push guard row says a merge of main that brings such a path is refused"
area: "pre-push"
date: 2026-11-29
session_context: "PR #300: CI merged the head with main, whose new rankUps.test.ts failed against the branch's emblem catalogue; fixing it needed main's file, so main was merged, and main's content/audio/freesound.json change made the push start freesound.yml from the branch."
parked_until:
resolved:
resolution:
proposed_rule: "A path main already published (its change is on origin/main) should not count against a branch's merge of main; the guard compares the push's asset-path diff against origin/main, not against the branch's old head."
reference: "PR #300, push of 6d03081b5 with the owner's ALLOW_PUBLISH yes"
commands_verified: "git push refused naming freesound.yml; ALLOW_PUBLISH=1 git push succeeded"
---
