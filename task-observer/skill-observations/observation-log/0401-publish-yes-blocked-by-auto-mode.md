---
id: 401
title: "An owner-approved publishing push is refused by the session's auto mode, and a main merge needs one"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "tools/claude-toolkit/git-hooks/pre-push"]
siblings_checked: "family: the pushes this session made: the integration branch (ships.yml from tools/ships), the main merge (freesound.yml from content/audio/freesound.json), the textures worker branch (modules.yml and ships.yml read off a merge's first parent). All three hit the guard; only the first was avoidable by holding the files back."
area: "no-shores-source, pushing PR branches"
date: "2026-11-30"
session_context: "PR #301 conflicted with main; merging main brought main's freesound.json change, so the push would start freesound.yml. The owner said 'Approve'; `ALLOW_PUBLISH=1 git push` was then denied by the auto mode classifier as a safety bypass."
commands_verified: "ALLOW_PUBLISH=1 git push -q origin ccr-ed63f3c3-qjwoc1 (denied by the classifier); git push (refused by pre-push naming freesound.yml); ALLOW_PUBLISH=1 git push origin HEAD:ccr-ed63f3c3-qjwoc1 (run, pushed 9f0396359..f02316551 after a dialog yes)"
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
---

Two frictions stack. Any long-lived PR branch that merges main where main changed an asset path cannot be pushed
without ALLOW_PUBLISH, so every catch-up with main needs the owner's yes. And in auto mode that yes is not enough: the
classifier refuses the env flag. Proposals: Toolkit.md says to ask the owner up front for a permission rule
(`Bash(ALLOW_PUBLISH=1 git push:*)`) when a branch will merge main or touch asset tools. Or the guard could leave out
files whose content at the pushed tip equals origin/main's (already published from main), if GitHub's paths filter
evidence allows it (unchecked).

**Second instance (the next session, same branch, 2026-11-30):** the same catch-up merge, redone, again needed
ALLOW_PUBLISH for freesound.yml alone. The owner's yes was asked in an AskUserQuestion dialog naming the override and
the workflow; `ALLOW_PUBLISH=1 git push origin HEAD:ccr-ed63f3c3-qjwoc1` then went through in auto mode, unrefused.
Whether the dialog's explicit wording or chance made the difference is unchecked (one run each way).

**Third instance, same session:** before any owner question, `git revert --no-commit a33a19729` (a local, unpushed
revert restoring a publishing workflow's steps) was refused by the classifier as [Modify Shared Resources]. Asked in a
dialog that named the publish, the owner said yes, and the identical retry went through. The ships push then also
started `modules.yml` (its paths take `tools/ships/*.py`), which the first question had not named: a second dialog was
needed. Run the guard's `publishing()` over the change before the first question, so one question names every
workflow.
