---
id: 402
title: "A worker branch that merged the controller's branch reads as a publish on push"
status: actioned
type: internal
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "family: worker branches pushed at the end: breakables-out (forked after the hold; pushed clean) and textures (forked before the hold, then merged the held branch; refused). Only a fork from before a revert of asset files trips it."
area: "no-shores-source, holding worker branches at a session's end"
date: "2026-11-30"
session_context: "held-branches.sh listed textures. Its push was refused for modules.yml and ships.yml, though its tip's tools/ships equalled the pushed branch's: the guard reads a new branch's merge against its first parent, and that parent still had the decorating worker's tools/ships edits the controller later held back."
commands_verified: "git push -u origin textures (refused); git cherry-pick -x of its 7 own commits onto origin/ccr-ed63f3c3-qjwoc1, git diff --quiet against textures (same tree), git push origin textures-push:textures (pushed)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: a worker branch the push guard refuses for files the controller held back is replayed by cherry-pick onto the pushed controller branch, trees compared, pushed under the worker's name."
---

The fix that worked: replay the worker's own commits onto the pushed controller branch, check the tree is identical,
and push that under the worker's branch name. Toolkit.md's Workers section could name it. Better still, when the
controller holds files back from its branch, merge that hold into each running worker's branch at once (inbox), so
no worker forks from a state that will look like a publish.
