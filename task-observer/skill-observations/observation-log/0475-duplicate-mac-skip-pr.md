---
id: 475
date: 2026-12-03
status: open
skill: []
target_file: ["CLAUDE.md", "tools/claude-toolkit/pr-state.sh"]
kind: correction
siblings_checked: "none: the target is a repo file, not a skill; no family applies (checked at the 2026-12-04 review)"
---
# Two sessions built the same Mac skip; mine (#362) was closed as a duplicate of #363

After the owner said "Skip mac for now", I built and opened #362 without listing the account's running sessions.
Another session built the same change as #363 and it merged first; mine then conflicted on every file and was closed.
CLAUDE.md asks for the sessions list before resuming work from the hand-off; the owner's short directive reached
more than one session. Lesson: before starting a change the owner names in one line, list running sessions and
open pull requests for the same files (desktop.yml here), and stop if another already has it.

Routed at the 2026-12-04 review: `skill:` read none (CLAUDE.md "Every session" step 2, no-shores-source), which does not perform this fix; the fix goes to `target_file:`.
