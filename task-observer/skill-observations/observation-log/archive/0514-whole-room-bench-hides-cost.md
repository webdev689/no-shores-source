---
id: 514
title: "A whole-room ticks-per-second bench hid a per-foe path search; only a microbench on real walks showed it"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["tools/claude-toolkit/workers/brief-common-template.md"]
siblings_checked: "checked: no brief template asks for a microbench of the changed hot path"
area: "perf"
date: 2026-11-29
session_context: "foes-answer round 3: 144 to 57.5 us per walk, invisible in the room's ticks per second"
parked_until:
proposed_rule: "A change on a per-foe per-tick path is timed by a microbench of that path on real inputs, not only the whole room's rate."
reference: "foes-answer report, rounds 2 and 3, 2026-11-29"
commands_verified: "worker's own report"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a change on a per-foe or per-tick path is timed by a microbench of that path on real inputs; a whole room's rate hides it."
---
