---
id: 401
title: "An owner-approved publishing push is refused by the session's auto mode, and a main merge needs one"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/git-hooks/pre-push"]
siblings_checked: "family: the pushes this session made: the integration branch (ships.yml from tools/ships), the main merge (freesound.yml from content/audio/freesound.json), the textures worker branch (modules.yml and ships.yml read off a merge's first parent). All three hit the guard; only the first was avoidable by holding the files back."
area: "no-shores-source, pushing PR branches"
date: "2026-11-30"
session_context: "PR #301 conflicted with main; merging main brought main's freesound.json change, so the push would start freesound.yml. The owner said 'Approve'; `ALLOW_PUBLISH=1 git push` was then denied by the auto mode classifier as a safety bypass."
commands_verified: "ALLOW_PUBLISH=1 git push -q origin ccr-ed63f3c3-qjwoc1 (denied by the classifier); git push (refused by pre-push naming freesound.yml)"
---

Two frictions stack. Any long-lived PR branch that merges main where main changed an asset path cannot be pushed
without ALLOW_PUBLISH, so every catch-up with main needs the owner's yes. And in auto mode that yes is not enough: the
classifier refuses the env flag. Proposals: Toolkit.md says to ask the owner up front for a permission rule
(`Bash(ALLOW_PUBLISH=1 git push:*)`) when a branch will merge main or touch asset tools. Or the guard could leave out
files whose content at the pushed tip equals origin/main's (already published from main), if GitHub's paths filter
evidence allows it (unchecked).
