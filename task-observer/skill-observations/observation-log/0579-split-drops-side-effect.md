---
id: 579
title: "Splitting an 800-line render script into modules dropped the glove step's side effect (hiding the forge's own hands); only a side-by-side re-render caught it"
status: open
type: lesson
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

Splitting an 800-line render script into modules dropped a side effect: the old glove step also hid the forge's
own hands (hand_*, armour_gauntlets.*); the split's hands.build did not, so the support close-up showed the wrong
hand. Caught only by re-rendering and comparing each shot side by side with the pre-split renders.
Lesson: after splitting a script, re-run it and compare its outputs against the pre-split outputs before committing;
a check that only compiles or lints the modules will not see a lost side effect.
