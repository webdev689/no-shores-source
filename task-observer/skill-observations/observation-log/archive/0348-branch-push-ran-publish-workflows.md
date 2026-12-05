---
id: 348
title: "Pushing two review branches ran three publishing workflows from branches: dungeon-modules, island-modules and modules (bake and publish to R2)"
status: actioned
type: user-correction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/git-hooks/pre-push"]
siblings_checked: "checked: #130 is this same slip (a branch push starting a publishing workflow); #239's pre-push hook refuses it, but it was not yet installed, and the controller pushed the helpers' branches without checking their paths"
area: "pushing"
date: 2026-11-27
session_context: "claude/review-check-and-ci (#240) edited dungeon-modules.yml and island-modules.yml and test_envelope.py; claude/review-test-hooks (#243) edited tools/modules/bake.py and render.py and tools/freesound/*. Runs 45930578803, 45930578895 and 45935626942 published to R2 from the branches; freesound's publish was skipped."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
reference: "PRs #240, #243; #239's pre-push publish guard"
commands_verified: "a paths check (scratchpad pubcheck.py) of each branch's diff against origin/main named the four workflows"
---
A RECUR of #130, by the controller. Until #239 is merged and installed, check each push's diff against every
publishing workflow's push paths before pushing.

2026-12-03, ccr-3f3435ba-yqd2se (#369), handled without a slip: the audit's fixes to tools/islands/kits/wilds.py and
content/islands/kits.json were held uncommitted, because pushing them starts island-modules.yml, which publishes to R2
when CLOUDFLARE_TOKEN is set, and the owner's yes covered only the earlier pack. The rules, client and bible commits
were pushed alone (caa1d5e1f). #239's guard is installed here: the kit's pre-push hook refuses a push from a branch
that would start a publishing workflow unless ALLOW_PUBLISH=1, so this path is now behind a barrier. Left open: work
held back this way lives only in the container until the owner answers, since any branch carrying it publishes.
