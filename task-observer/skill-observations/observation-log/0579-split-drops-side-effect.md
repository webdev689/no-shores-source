---
id: 579

Splitting an 800-line render script into modules dropped a side effect: the old glove step also hid the forge's
own hands (hand_*, armour_gauntlets.*); the split's hands.build did not, so the support close-up showed the wrong
hand. Caught only by re-rendering and comparing each shot side by side with the pre-split renders.
Lesson: after splitting a script, re-run it and compare its outputs against the pre-split outputs before committing;
a check that only compiles or lints the modules will not see a lost side effect.
