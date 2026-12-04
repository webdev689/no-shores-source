---
id: 569

The owner answered "may I merge PR #1?" with "This is all you. Be as detailed as possible setting this repo up".
The auto-mode classifier refused the merge (gh api PUT pulls/1/merge) as "Merge Without Review", and then refused
two unrelated read-only commands right after. Work went on as a stacked PR (#2 based on #1's branch) so CI and
review could run while the merge waits on the owner.
Lesson: a merge in auto mode needs the owner to merge or to add a permission rule; a delegating answer in chat is
not enough for the classifier. Say so in the report rather than retrying; stack dependent work instead of waiting.
