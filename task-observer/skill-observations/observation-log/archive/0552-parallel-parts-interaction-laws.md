---
id: 552
title: "Parallel workers' parts each passed their own laws; where two parts meet (a mural on a collapse's wall, two walk_of methods, two GREAT_BRAZIER consts) only the lead's merge found it"
status: actioned
skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: checked — instance-specific, no propagation
session_context: No Shores session 2026-12-03 (vast dungeons, PR #368: merges of the collapses, grandeur and murals branches)
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Toolkit.md: parallel parts of one system name their private helpers with the part's own word; each pair laying into the same rooms gets one law of how they keep clear, seen failing first."
---

**Issue.** Four workers built the parts of one feature in parallel worktrees from the same base. Each committed with
its own laws green. At the merges: the grandeur and collapses branches both added a private `Dungeon::walk_of` (a
compile error, E0592); the grandeur and murals branches both exported `GREAT_BRAZIER_HALF_M`/`_TOP_M` for different
pieces (E0252); and the murals' dressing, laid after the collapses, stood a mural on the wall a leaning-wall collapse
is struck at (seed 0), which neither branch's laws could see, since neither branch held the other's part. The lead
found the last only by writing a cross-part law at merge time (it failed on seed 0, passed after the fix).

**Proposed.** In the lead's merge step for parallel parts of one system: for each pair of parts that lay into the
same rooms or the same type, write one interaction law at the merge (what one lays keeps clear of what the other
lays), and run it before the fix to see it fail. In the briefs: name a part's new private helpers and constants
with the part's own word, so two parts cannot take the same name.
