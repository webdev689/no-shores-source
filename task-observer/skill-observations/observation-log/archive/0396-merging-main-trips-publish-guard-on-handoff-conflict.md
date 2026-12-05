---
id: 396
title: "A hand-off line appended next to main's own edit makes the PR conflict, and merging main to fix it is refused by the publish guard"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["CLAUDE.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: pre-push refuses a branch that merged main where main changed a publishing workflow's path (freesound.yml); pr-state.sh names the conflict"
area: "hand-off"
date: 2026-11-29
session_context: "#299 appended its line after #295's; main replaced #295's line with #298's, so the PR conflicted. Merging main was refused by pre-push (it would start freesound.yml); undoing the unpushed merge by reset was refused by auto mode. Fixed by moving the line before #292 on a fresh branch at the pushed head."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "Before the last push, run pr-state.sh; on a hand-off-only conflict, move the PR's line off main's changed lines instead of merging main."
reference: "PR #299"
commands_verified: "git merge-tree --write-tree HEAD origin/main exits 0 after the move"
---
