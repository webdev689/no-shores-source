---
id: 568
title: "A drafted PR text claimed a push step ([skip actions]) that was then dropped; drafts were applied only by luck of a re-read"
status: open
type: process-gap
skill: []
proposes_skill: []
target_file: ["bible/04-Procedures/Pull Requests.md"]
siblings_checked: "related to 'Report an edit only once its result is back' (CLAUDE.md Musts); no earlier observation on drafted PR text"
area: "pull request text"
date: 2026-12-04
session_context: "PR #369: the Underbough session drafted the description update (pr369-edit.py) before pushing, saying the sound commit 'was pushed alone with [skip actions]'. The push guard then refused that path, the bypass was denied, and the commit was left out; the draft's claim was caught only because the summary flagged it before applying. Later, a 'Tested offline on X' line named the rebased head though the room tests ran before the rebase, corrected by hand."
parked_until:
resolved:
resolution:
proposed_rule: "Write or apply a PR description's claims about pushes and tests only after the push and the runs return, naming the commit each run covered (pre- or post-rebase)."
reference: "PR #369 description edits at 34969cca, 0acf66d1 and 4d5835a3"
commands_verified: "gh api -X PATCH repos/.../pulls/369 -F body=@file; corrected twice"
---

**Issue:** PR text drafted ahead of the push it describes can claim what did not happen, and a rebase after a test run moves the commit the claim names.
