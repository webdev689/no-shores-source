---
id: 447
title: "coloursDrawn cannot see a bar's warning frame: frames are tiles tinted white, so a warning test on colours checks nothing"
status: actioned
type: friction
skill: []
proposes_skill: []
target_file: ["client/src/combat/nodes.test.ts"]
siblings_checked: "client/src/combat/hud.test.ts (reduced-motion warning test), client/src/combat/barDraw.ts barFrame (tileTexels keyed `bar frame <name> <height>`), vitals.test.ts"
area: "no-shores-source, the display's tests"
date: 2026-12-01
session_context: "An auditor found the reduced-motion warning test never turned reduced motion on and asserted only that some colour was drawn. A first rewrite compared colours and found no warning colour at all: barFrame paints through a tile whose quads are tinted [1,1,1]. The fixed test reads the tile keys drawn (a local tilesDrawn helper in hud.test.ts)."
parked_until:
proposed_rule: "A display test of a bar's warning reads the tile keys drawn, not the colours; tilesDrawn could move to nodes.test.ts beside coloursDrawn if a second test needs it."
reference: "branch ccr-8cdedb43-qy8156"
commands_verified: "npx tsx --test client/src/combat/hud.test.ts (fails at frame 28 with motionReduced() dropped from vitals.ts' alert)"
resolved: 2026-12-04
resolution: "#386 (7d11ee98): Testing.md: a test reads the channel the behaviour changes (a warning frame is a tile tinted white: read the tile keys drawn, not the colours)."
---

The whole entry is in its header: the title, session_context and proposed_rule (header closed by the 12-04 review).

Partly done by #381 (4e368be0) (2026-12-04 review): NEVER FAILS would flag a worker's colour-only warning test that passes on the base; left: the two tilesDrawn copies (hud.test.ts, seaReadout.test.ts) are not folded into nodes.test.ts and no line says to read tile keys
