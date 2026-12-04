---
id: 580
title: "The auto-mode classifier refused a merge the owner handed over in chat ('This is all you'), then two read-only commands after it"
status: open
type: tool-defect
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

The owner answered "may I merge PR #1?" with "This is all you. Be as detailed as possible setting this repo up".
The auto-mode classifier refused the merge (gh api PUT pulls/1/merge) as "Merge Without Review", and then refused
two unrelated read-only commands right after. Work went on as a stacked PR (#2 based on #1's branch) so CI and
review could run while the merge waits on the owner.
Lesson: a merge in auto mode needs the owner to merge or to add a permission rule; a delegating answer in chat is
not enough for the classifier. Say so in the report rather than retrying; stack dependent work instead of waiting.
