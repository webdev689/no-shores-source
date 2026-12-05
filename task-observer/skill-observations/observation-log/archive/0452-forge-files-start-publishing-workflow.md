---
id: 452
title: "A change that mixes the forge's Python with rules and browser code cannot be pushed without the owner's yes: the push guard sees modules.yml start on tools/forge/tools/sprite-forge/**, and the whole branch had to be split"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md", "bible/04-Procedures/Porting from DFO.md"]
siblings_checked: "checked: Toolkit.md names the push guard and ALLOW_PUBLISH; nothing says, before work starts, that a forge file in a feature branch holds back the whole branch's push"
area: "forge"
date: 2026-12-01
session_context: "The roaming Animas: rules, browser, notes and the forge's Anima moves (animas.py, layers.py, sheaths.py, keys/version.json) were built on one branch; the first push was refused for modules.yml. The forge commit was moved to a held branch (ccr-ef02f0b2-ciavt1-forge) over the PR head, its notes and comments reworded on the PR branch so nothing points at the held file, and the patch put in the PR body."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "When a change needs both forge moves and other code, build the forge part on its own branch from the start (based on the feature branch's head), so the feature branch pushes without a publishing workflow and the forge waits for the owner's yes on its own."
reference: "branch ccr-ef02f0b2-ciavt1"
commands_verified: "git push refused by the pre-push guard naming modules.yml; after the split, git diff origin/main..HEAD --name-only shows no tools/forge path"
---
