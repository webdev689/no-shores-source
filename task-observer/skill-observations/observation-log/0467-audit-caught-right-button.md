---
id: 467
date: 2026-12-02
status: open
skill: none (pointer-lock work in no-shores-source, PR #357)
kind: correction
---
# An independent audit caught a gap a self-review and headless runs missed

The owed pointer lock was taken only by a `click` or a key. A browser fires `click` for the left button alone, so
the right button (the swing) did nothing while the pointer was hidden. Headless runs pressed only the left button
and keys; my own trace of "every screen" looked at screens, not at input kinds. The independent reader, briefed
with the code and the owner's words but none of my conclusions, found it by tracing the binds.

Lesson: when a change gates on a DOM event, list every input that should pass it (each mouse button, each key
class, pad, touch) and test each; `click` is not "any press". Reviewer's own note: browser activation rules
(modifier keys, a second request in flight) cannot be checked offline.
