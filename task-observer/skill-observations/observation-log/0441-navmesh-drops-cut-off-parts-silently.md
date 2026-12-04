---
id: 441
title: "The navmesh keeps only its largest connected part and collision drops thin ledges, both silently"
status: open
type: friction
skill: []
proposes_skill: []
target_file: ["bible/02-Systems/Navmesh.md", "bible/03-Code/Toolkit.md"]
siblings_checked: "checked: Navmesh.md and Toolkit.md say nothing of a probe test after a new walkable piece"
area: "testing"
date: 2026-12-01
session_context: "PR #321's widows-walk worker: a 1.5 m gap in Grey Point Light's gallery rail cut the gallery off the navmesh, which keeps only its largest connected part, and collide's STEPPED_OVER_M dropped the first 0.4 m gallery from collision; no error either time, only a probe test walking up the stair and round the gallery showed them."
parked_until:
resolved:
resolution:
proposed_rule: "A new walkable piece (a stair, a gallery, a deck) ships with a probe test that finds a path onto it and stands a body on its top, as widows_walk's navmesh test does."
reference: "PR #321, worker widows-walk OBSERVATIONS"
commands_verified: "the worker's widows_walk navmesh test (path up the stair and round the gallery) failed until the rail gap and gallery height were fixed"
---

Partly done by #386 (7d11ee98) (2026-12-04 review): Testing.md: the navmesh half (crates/navmesh/src/lib.rs:140). Left: the collision half (STEPPED_OVER_M exists only in a test).
