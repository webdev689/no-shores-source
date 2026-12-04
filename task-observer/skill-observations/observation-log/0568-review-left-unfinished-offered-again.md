---
id: 568
title: "A review whose session ended before Step 7 is offered again after a restart, and a second pass runs"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/task-observer/task-observer-start.py"]
siblings_checked: "checked: the target is the kit's SessionStart hook, not a skill; no family applies"
area: "review start and finish across a container restart"
date: 2026-12-04
session_context: "PR #380's session: the owner said yes to the review; the worker found the first 12-04 pass (reviews/2026-12-04/REVIEW.md, the owner's 'All 14') had never written Step 7, so review-started.txt still read 'started 2026-12-04' and the hook offered a new review."
parked_until:
resolved:
resolution:
reference: "skill-observations/reviews/2026-12-04/REVIEW.md (Second pass); skill-updates/2026-12-04/repo-patches/05-observer-hook-names-unfinished-review.patch"
commands_verified: "none"
---
**Issue:** The first review pass of 2026-12-04 ended its session without Step 7 while its apply phase ran on (PRs
#378, #379 merged, #381 open). After the 14:55 restart, the SessionStart hook read `review-started.txt` as a due
review and offered it again; a second pass ran, using the first's verdicts.

**Suggested improvement:** The kit's task-observer SessionStart hook names an unfinished review and its record
(`review-started.txt` not `completed`, plus the newest `reviews/<date>/REVIEW.md`) instead of offering a new one.
Staged as patch 05 with a test (`task-observer-start-test.sh`) that fails on the old hook.

**Principle:** A start marker without its finish marker is an unfinished run to resume, never a due run to begin.
