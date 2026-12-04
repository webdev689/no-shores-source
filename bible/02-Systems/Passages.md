---
type: system
status: retired
code:
  - content/passages/saltmere.json
  - crates/gear/src/old_dive.rs#take
  - crates/bake/src/sites.rs#doors_of
  - client/src/game/dungeonDressing.ts#passagePiecesLaid
  - server/roomNames.ts#passageRoomName
  - client/src/game/passages/passagePieces.ts#pieceMesh
  - client/src/game/passages/passageWay.ts#wayAt
  - client/src/game/passages/wayBetween.ts#WayBetween
  - client/src/game/passages/wayOverlay.ts#wayNode
  - client/src/game/passages/passageMarks.ts#depthTrack
  - client/src/game/passages/passageMap.ts#passageSheet
  - server/roomNames.ts#passageRoom
---
# Passages

The passages are gone from the game, with every patrol zone and the Saltgrass Downs they led out of
([[Every Patrol Zone Goes With All It Holds, and the Passages With It]]). No room stands a passage zone, the server
opens none, and no page plays one: the patrol zone's sealed doors lead nowhere, and a player the accounts say a passage
zone held last arrives at Overlook. Their design is the decisions'
([[Passages Web Out From the Patrol Zone Across Its Island]], [[Passages as Claude Builds Them]]).

## What of their code stands

These stand until the rest of the passages' code goes:

- **Wire**: the FlatBuffers fields `dive`, `island_lamps` and `passage`, kept deprecated so the tables' field numbers
  hold; nothing writes or reads them. The passages' ask numbers (91 to 96), refusals (173 to 182 and 184), board
  places (15 and 16) and dice purpose (1,200) are retired and never used again.
- **Server**: the passage arrivals and room names (`arrival.ts`, `roomNames.ts`), keeping's dives and `lastPlace.ts`.
- **Page**: `rules/passageRules.ts`'s readers and types, the dungeons' passage-piece drawing, the held map's lamps
  (`passageMap.ts`), and the way between places (`passages/wayBetween.ts`), which the crossings between patrol zones
  play.
- **Characters**: a character kept mid-dive is paid its haul once as it is read, as a haul taken home from a lit lamp
  is paid, and holds no dive after (`gear/src/old_dive.rs`).
- **Content and tools**: `content/passages/saltmere.json`, the kits' `passage` packs and the dungeon tools' passage
  catalogue.
