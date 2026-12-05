---
id: 390
status: actioned
type: tool-clash
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Toolkit.md's last worker rule says to merge main when a PR has no ci.yml run; its Push guard row says a branch merging main where main changed a publishing path is refused. Neither says what to do when both apply."
area: "pr-ci"
date: 2026-11-29
session_context: "#293 went dirty (a hand-off open-list conflict) after #278 merged; merging main brought content/audio/freesound.json, so the pre-push guard refused the push (it would start freesound.yml from a branch with the R2 token). Undid the unpushed merge (git reset --keep), set the branch's hand-off open list to main's lines with #293 under them, and merge-tree then merged clean; pushed with no publish and CI started."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
reference: "PR #293"
commands_verified: "git merge-tree --write-tree --name-only origin/main HEAD → CONFLICT in bible/Hand-off.md, then clean after the list matched main's; git push refused naming freesound.yml; ci.yml run started for 37b9e2bc"
---
Proposed (owner's to agree, as it touches deploy rules): Toolkit.md's merge-main step adds that when main's new commits change a publishing path, a conflict only in the hand-off is cleared by matching main's lines on the branch instead of merging main.
