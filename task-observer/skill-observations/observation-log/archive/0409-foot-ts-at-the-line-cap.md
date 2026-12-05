---
id: 409
title: "foot.ts, players.rs, messages.ts and fighting.ts sit at 595-599 lines: each new feature first has to move code out"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["client/src/game/foot.ts", "crates/room/src/players.rs", "client/src/network/messages.ts", "client/src/combat/fighting.ts"]
siblings_checked: "checked: the Hand-off's Next names the five longest notes, not these four source files"
area: "small-files"
date: 2026-11-30
session_context: "PR #308 needed a dozen lines in foot.ts: the hold and the arms moved to helpers (gatherHold.ts footHold, footGear.ts armsOf) to stay at 599."
parked_until:
proposed_rule: "The hand-off lists source files within 10 lines of the cap, so a split is planned in its own change before a feature needs it."
reference: "PR #308"
commands_verified: "wc -l client/src/game/foot.ts crates/room/src/players.rs client/src/network/messages.ts client/src/combat/fighting.ts"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Making a Change.md step 2: a file within about 20 lines of its cap (600, 800 for a test file) is split first."
---
