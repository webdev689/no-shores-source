---
id: 408
title: "A forge worker's sprite-forge change could not ride its pull request: the push guard named modules.yml's publish from a branch"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: modules.yml's push paths include tools/forge/tools/sprite-forge/** with no branch filter; the Toolkit's Push guard row names the refusal but not that forge code sets it off"
area: "pre-push"
date: 2026-11-30
session_context: "PR #308: the worker's whistle.py and layers.py edits were cherry-picked onto the branch; the push was refused, so they were dropped and held until the owner's yes, then pushed with ALLOW_PUBLISH=1."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "A brief that changes tools/forge/tools/sprite-forge/ says the push needs the owner's ALLOW_PUBLISH yes, so the controller asks before the push, not after it is refused."
reference: "PR #308"
commands_verified: "git push refused naming modules.yml; ALLOW_PUBLISH=1 git push succeeded after the owner's yes"
---
