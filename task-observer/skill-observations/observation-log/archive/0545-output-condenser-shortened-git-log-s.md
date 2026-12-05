---
id: 545
title: "The command-output condenser shortened `ls` and `git log -S` results a worker needed whole"
status: actioned
skill: []
target_file: ["/root/.claude/RTK.md"]
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (vast dungeons, page worker's report)
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md rtk row: the condenser shortens git log -s."
---

**Issue.** The page worker reported that the output condenser shortened some `ls` and `git log -S` results, which
made a search for callers of `setSection` harder to read; it had to rerun to be sure there were none.

**Proposed.** RTK.md says to rerun with `rtk bypass <cmd>` only when output is unusable; a pickaxe search (`git log
-S`) whose absence of results is the finding is such a case. Name `git log -S` / `git grep` for "is there any caller"
questions as ones to run bypassed, since a condensed empty-looking result is indistinguishable from a real absence.

Routed at the 2026-12-04 review: `skill:` read task-observer, which does not perform this fix; the fix goes to `target_file:`.
