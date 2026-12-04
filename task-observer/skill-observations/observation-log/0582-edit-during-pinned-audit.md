---
id: 582
title: "The controller switched branch and committed in the tree a read-only auditor was reading; a clone without a fetch refspec has no origin/* refs"
status: open
type: own-slip
skill: []
proposes_skill: []
target_file: []
siblings_checked: "not checked: written without a closed header; header completed at save by another session"
area: "Stargrim (Bevy stage)"
date: 2026-12-04
session_context: "A Stargrim session; its header was left open (id only), so every save refused the log. Header completed, body unchanged, by the no-shores pending-observations session."
parked_until:
resolved:
resolution:
---

While a read-only audit agent read the Stargrim checkout, I switched its branch and committed bible, kit and CI
changes in the same tree; the auditor noticed and had to report against the old commit. The Toolkit's Audits rule
says pin the auditor to a commit (a worktree at it) and make no edit in the pinned tree until it reports.
Lesson: start an auditor on its own worktree at the commit (git worktree add), so the controller can keep working
in the main checkout. Also: a clone made without a fetch refspec has no origin/* refs, so pr-state.sh and
`cargo xtask decisions` fail ("no origin/main"); set remote.origin.fetch after such a clone.
