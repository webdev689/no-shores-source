---
id: 572
title: "A branch built on #369's branch cannot be pushed: its dungeon-modules workflow lacks main's branch filter"
status: open
type: tool-clash
skill: []
proposes_skill: []
target_file: [".github/workflows/dungeon-modules.yml", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the guard is right (the base's own head ran the publish at 15:20 UTC on push); main's #378 adds branches: [main], which #369's branch has not merged"
area: "no-shores-source, stacked pull requests"
date: 2026-12-04
session_context: "Removing the dead Character::gather on a branch based on ccr-3f3435ba-yqd2se (#369). The pre-push guard refused the first push: the new branch would start dungeon-modules.yml, which publishes to R2 and runs Blender on Actions."
parked_until:
resolved:
resolution:
proposed_rule: "When #369's branch merges main it takes the branch filter and stacked branches push freely; until then a session building on it asks the owner for ALLOW_PUBLISH=1 before its first push, or waits. Hand-off could name this for any branch stacked on a pull request that changed a publishing workflow's paths."
reference: "pre-push refusal on claude/inspiring-johnson-n16ixm; dungeon-modules run on c1ab01fda"
commands_verified: "git diff HEAD origin/main -- .github/workflows/dungeon-modules.yml shows main's branches: [main]; gh api .../workflows/dungeon-modules.yml/runs?branch=ccr-3f3435ba-yqd2se: c1ab01fda push success"
---
