---
type: system
status: retired
code:
  - crates/gear/src/old_dive.rs#take
  - client/src/game/passages/passageWay.ts#wayAt
  - client/src/game/passages/wayBetween.ts#WayBetween
  - client/src/game/passages/wayOverlay.ts#wayNode
  - client/src/game/passages/passageMarks.ts#depthTrack
---
# Passages

The passages are gone from the game, with every patrol zone and the Saltgrass Downs they led out of
([[Every Patrol Zone Goes With All It Holds, and the Passages With It]]). No room stands a passage zone, the server
opens none, and no page plays one: the patrol zone's sealed doors lead nowhere, and a player a passage zone's room
held last logs back in at the place their character keeps (`lastPlace.ts`). Their design is the decisions'
([[Passages Web Out From the Patrol Zone Across Its Island]], [[Passages as Claude Builds Them]]).

## What of their code stands

- **Wire**: the FlatBuffers fields `dive`, `island_lamps` and `passage`, kept deprecated so the tables' field numbers
  hold; nothing writes or reads them. The passages' ask numbers (91 to 96), refusals (173 to 182 and 184), board
  places (15 and 16) and dice purpose (1,200) are retired and never used again.
- **Characters**: a character kept mid-dive is paid its haul once as it is read, as a haul taken home from a lit lamp
  is paid, a cold lantern in it held as found (Lanternfall at its first step, where neither held nor finished), and
  holds no dive after (`gear/src/old_dive.rs`).
- **The patrol zones' crossings**, which go with the patrol zones: the way between places (`passages/wayBetween.ts`,
  `passageWay.ts`) and the flow's `onward` and `home` happenings it names, its overlay and marks (`wayOverlay.ts`,
  `passageMarks.ts`, which nothing draws), and the bake's sealed doors of a patrol area's runs (`doors_of`).
