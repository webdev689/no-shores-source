---
id: 534
title: "A page worker hit the 600-line file cap mid-item (two splits), and a budget test's first assert hid the failures after it"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: the Toolkit says nothing of checking a file's length before growing it, or of budget tests asserting each case"
area: "workers"
date: 2026-12-02
session_context: "#335 S7: cityView.ts and solidMesh.ts were split mid-item; ruinBudget asserted one place first, so the other places' overruns showed only after its fix"
parked_until:
proposed_rule: "A brief names the files near the 600-line cap it will grow; a budget test gathers every case's overrun before one assert."
reference: "PR #335, ~/wt/reports/s7-page.md OBSERVATIONS"
commands_verified: "git log: 863f2538 cityView split, 8a3b8e27 solidMesh split"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Making a Change.md step 2: a file within about 20 lines of its cap is split first; Testing.md: a budget test gathers every case's overrun before one assert."
---

2026-12-04 (PR #365, fourth audit): the branch grew `crates/room/src/lib.rs` and `players.rs` from 599 to 600, `crates/gear/src/quest_goals.rs` from 577 to 589 and `client/src/game/breachView.ts` from 582 to 585 without the split the brief template asks first ("A file within about 20 lines of the 600-line cap is split first, in its own commit"). The size check passes at 600, so nothing refuses it; the next line added to either room file fails CI. A barrier would be the size check warning past 580 on a file a branch grows.
