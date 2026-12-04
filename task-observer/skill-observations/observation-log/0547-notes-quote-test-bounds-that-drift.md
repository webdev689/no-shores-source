---
id: 547
title: "System notes quote shares and sample sizes that tests later loosen, and nothing catches the drift"
status: open
skill: []
target_file: ["bible/04-Procedures/Writing Notes.md"]
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (review of the great spaces and arenas)
---

**Issue.** The independent review found the Dungeons note saying "one block storey in twenty" great rooms, "about half"
galleries and "over 500 Elite Dungeons" while the tests had been changed to bound 0.02-0.04, 0.15-0.4 and 400 seeds,
and "two to five blocks" after the constant became (3, 5). Each test change was right; the note beside it was not
touched, and no check links a note's number to the test that measures it.

**Proposed.** When a change moves a test's bound or a constant, grep the bible for the old number and the measured
quantity in the same commit; or have the measuring test print its measured value so the note can quote the
measurement, not the bound.

Routed at the 2026-12-04 review: `skill:` read task-observer, which does not perform this fix; the fix goes to `target_file:`.

Partly done by #381 (4e368be0) (2026-12-04 review): NOTE QUOTES (audit_checks.py:125-146) names a note line quoting a number a worker's diff removed; left: only worker audits run it, only on notes naming the changed file, and word quantities ("one in twenty", "two to five") are not read
