---
id: 395
title: "A merged branch restarted from main cannot be pushed: the push guard sees main's publishing paths, and the proxy refuses branch deletes"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: pre-push changed() diffs the remote branch's old head against the pushed head; a delete is unchecked by the guard but git push --delete gets HTTP 403 from the agent proxy"
area: "hand-off after a merge"
date: 2026-11-29
session_context: "#295 merged (eb48e770). The harness says to restart the branch from main; the hand-off commit on origin/main was refused (freesound.yml paths in 86c6bdfc..main), and deleting the remote branch first got 403."
parked_until:
resolved: 2026-12-04
resolution: "#378 (542c30dc): the seven asset workflows publish on a push to main only, so a branch push or a merge of main starts none and the push guard no longer refuses it"
proposed_rule: "After a merge, build the hand-off commit on the branch's old merged head, check git merge-tree --write-tree origin/main HEAD is clean and its diff is only the hand-off, and push it as a fast-forward."
reference: "PR #298"
commands_verified: "git merge-tree --write-tree origin/main HEAD: clean, 3-line diff; push of 3c8077a23 and ac8a2d980 passed pre-push"
---

The guard is right to refuse: a force-push from the old head to main's tree would make GitHub's paths filter see
main's freesound changes and run that workflow with the R2 token.
