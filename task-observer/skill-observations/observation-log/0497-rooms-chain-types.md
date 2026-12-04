---
id: 497
title: "Moving a client type the rooms' Workers read must keep both the layers rule and the rooms' import chain"
status: open
type: pattern
skill: []
proposes_skill: []
target_file: ["bible/03-Code/Toolkit.md"]
siblings_checked: "checked: server/roomsDeploy.test.ts walks every relative import, `import type` included (deployReadyForTests.ts importedFrom); crates/xtask/src/checks/layers.rs lets layout import only city; .github/workflows/rooms.yml CODE lists client files one by one"
area: "client types"
date: 2026-12-03
session_context: "Underbough moved StationInfo, Ways and Post from game/nodes.ts to city/plan.ts so the layout could read them; nodes.ts then type-imported plan.ts, whose type import of walkGrain.ts reached mesh.ts and cityModels.ts, so roomsDeploy.test.ts failed. Moving them back made `cargo xtask repo` refuse layout importing game. The fix was a file of its own under city/ that imports nothing, named in rooms.yml's CODE."
parked_until:
resolved:
resolved_by:
resolution:
proposed_rule: "Before moving a type that game/nodes.ts or game/worldData.ts reads, run `node --test server/roomsDeploy.test.ts` and `cargo xtask repo`: a type import counts as an import for the rooms' chain, and layout may import only city. A shared type goes in a city file that imports nothing, listed in rooms.yml's CODE."
reference: "server/roomsDeploy.test.ts:53"
commands_verified: "node --test server/roomsDeploy.test.ts; cargo xtask repo"
---

A type-only import still pulls its file, and every file it imports, into the rooms' deploy chain.

Partly done by #382 (5a456230) (2026-12-04 review): roomsDeploy.test.ts now runs at every push touching a client/src or server .ts (kit/git-hooks/pre-push:122-125); left: no note says a type-only import counts in the rooms' chain or that a shared type goes in a city file listed in rooms.yml's CODE (Server.md, Toolkit.md unchanged on this)

Partly done by #386 (7d11ee98) (2026-12-04 review): Server.md: type-only imports (importedFrom follows them, deployReadyForTests.ts:29). Left: point 2, one room-side helper for where the sky is drawn, a pull request of its own.
