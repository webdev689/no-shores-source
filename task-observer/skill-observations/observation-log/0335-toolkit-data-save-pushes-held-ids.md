---
id: 335
title: "toolkit-data.sh save pushes a log where ids are held twice (six on 11-27, 38 by 12-04), loses an appended body, and two sessions ran one review unaware"
status: open
type: internal
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/toolkit-data.sh", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the target is a kit script and the Toolkit note, not a skill; restore and save are the only writers of the branch"
area: "carrying the observation log over between sessions"
date: 2026-11-27
session_context: "#232's audit session, running the task-observer review asked for by the owner; its save met the branch's 7573222e. Again 2026-12-04, the observations review: 38 ids held by two or more live files (42 with archive/). Third, the same day: two saves after the renumber (fdc8c0a5 13:13, f6f73fb1 13:57) each added a note as 0508, already held, and set archive/.id-floor back from 563 to 508; moved to 0564 and 0565. Fourth, 14:34:57 (479113d1): the floor set back from 566 to 564."
parked_until:
resolved:
resolution:
reference: "toolkit-data branch 7573222e (the clashes), 35d37a82 (the fix); reviews/2026-11-27/second-reading.md"
commands_verified: "grep -h '^id:' over the branch's 7573222e log | sort | uniq -d: printed 1, 321, 322, 323, 324, 325; after the fix, nothing"
---
What happened: the branch's tip 7573222e ("numbers another session took, moved on") held two observations at each of
ids 1 and 321 to 325 (e.g. 0321-dfo-source-repo-unnamed and 0321-worker-brief-graphify-out-untracked). `renumber()`
moves only files the save adds whose number the tip already has; nothing checks the tree it pushes, so a clash made any
other way goes out. Fixed by hand at 35d37a82 (the newcomers moved to 329 to 334, floor 334).

Separately, two sessions ran the 2026-11-27 review at once, each reading all ~290 entries with four readers;
`review-started.txt` is written only in a session's own container, so neither saw the other's. The second learned of it
only when its save failed to merge, and spent the merge reconciling two renumberings.

Proposal (kit, standing order): (1) `save` refuses to push when any id is held twice in the final tree, naming them;
(2) a review saves `review-started.txt` to the branch as it starts, and `restore` (or the review's Step 0) says
"a review started <date> in another session" when the branch's says so.

**Second instance (2026-12-04, observations review):** after restore, 38 four-digit ids are each held by two or more
files in `observation-log/` (0457 by four, 0494 by three) and 42 counting `archive/`; `ls [0-9]*.md | grep -oE
'^[0-9]+' | sort | uniq -d | wc -l` printed 38. And a save wrote a fragment as an entry: on 11-30 one save moved
0406-deploy-path-and-clippy-misses-reach-ci.md to 0413 (cc2cc6f9) and the next (60f7cafe) wrote a new 0406 holding
only a paragraph another container had appended, no header; it was renamed 0434 later (4eae5fdd). Nothing was
lost: the fragment is folded into 0413. The same commit cc2cc6f9 moved 0405-controller-fixtures-miss-room-numbers to
0412, and 0433 is that note's appended paragraph alone: a paragraph appended to a note another save renumbers comes
back as a headerless file at the old path (traced in the branch's history, not re-run). Why 38 ids are shared is
unchecked. The
proposal's (1) stands and is now failed twice, so it is a barrier: `save` refuses a tree holding an id twice or a
numbered file with no header.

Third instance (2026-12-04, after the renumber at c7141d05): two other sessions' saves each added a note numbered
0508, which the renumber had just given 0309, and each wrote archive/.id-floor back from 563 to 508. save's
renumber() should have moved them past the highest number; why it did not is unchecked (those sessions' kit version
is unread). The `rebase -X theirs` lets a stale container's floor win over the branch's. Fixed by hand: 0564, 0565,
floor 565. The refusal kit-workers adds (decision 14) catches the duplicate at the next save; a floor that only rises
would stop the cause.

Fourth, 2026-12-04 14:34:57 (commit 479113d1): a save set archive/.id-floor back from 566 to 564. The save's
`rebase -X theirs` takes the saving session's lower floor, and `renumber()` (27aa470c) never raises it. The review's
second pass raised it by hand to 567. #381 changes the save but not the floor: after the rebase and the renumber, the
save should write the higher of the floor and the highest number.

Partly done by #381 (4e368be0) (2026-12-04 review): save refuses a tree holding a number twice or a headerless note (kit/toolkit-data.sh:68-78,133), folds a paragraph left at a renumbered path (:49-66,131), and restore and save report a started review (:80-85); left: the save never raises archive/.id-floor, so a stale container's lower floor wins the rebase (its fourth instance)
