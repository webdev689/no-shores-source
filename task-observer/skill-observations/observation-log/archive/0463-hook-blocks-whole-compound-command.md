---
id: 463
title: "The kit's Bash guard refused a whole compound command for its `git stash` during a merge, so an edit earlier in the same command never ran, and later steps assumed it had"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the guard's refusal names the merge and git stash; it says nothing of the other steps in the command, which a blocked PreToolUse call never runs"
area: "controller"
date: 2026-12-02
session_context: "PR #349: a python edit adding test cases and a `git stash` check of red-before were sent in one Bash call during an open merge; the guard blocked it, the edit was lost, and the next runs passed on the unedited test until a grep showed the edit missing."
parked_until:
proposed_rule: "During a merge or rebase, check red-before by copying the file aside (or `git show :<path>`), never `git stash`; and send an edit in its own call before any step a guard may refuse."
reference: "PR #349, controller session"
commands_verified: "grep showed the helm test lacked the edit after the blocked call; the edit, sent again alone, then made the test fail without the fix"
resolved: 2026-12-04
resolution: "#382 (5a456230): every refusal now starts \"Nothing in this command ran, edits in it included\" (kit/hooks/rtk-guard.py:249-250) and Toolkit.md:90 says to send such an edit again; the stash refusal already gave the copy-aside way"
---

The second, separate call went through and showed the test red without each fix and green with them.
