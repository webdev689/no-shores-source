---
type: system
status: retired
code:
  - crates/passage/src/web.rs#Web
  - crates/passage/src/zone.rs#Zone
  - crates/passage/src/island.rs#Island
  - crates/passage/src/plan.rs#Plan
  - crates/passage/src/under.rs#layings
  - crates/passage/src/walk.rs#Walk
  - crates/passage/src/hollow.rs#Hollow
  - crates/passage/src/lib.rs#levels
  - content/passages/saltmere.json
  - crates/passage/src/lib.rs#lamp_number
  - crates/passage/src/lib.rs#strength
  - crates/passage/src/zone.rs#Current
  - crates/gear/src/dive.rs#Dive
  - crates/gear/src/dive.rs#Haul
  - crates/gear/src/dive.rs#begin_dive
  - crates/gear/src/dive.rs#go_on
  - crates/gear/src/lamps.rs#pay_cache
  - crates/gear/src/lamps.rs#light_lamp
  - crates/gear/src/lamps.rs#keep_haul
  - crates/gear/src/lamps.rs#go_home
  - crates/gear/src/atheric_bounty.rs#Bounty
  - crates/gear/src/atheric_bounty.rs#roll_find
  - crates/gear/src/atheric_bounty.rs#toward_bounties
  - crates/gear/src/bounties.rs#PASSAGES
  - crates/gear/src/gate.rs#Place
  - content/gear/atheric_bounties.json
  - crates/bake/src/sites.rs#doors_of
  - crates/protocol/src/passage_wire.rs#passages_of
  - client/src/game/dungeonDressing.ts#passagePiecesLaid
  - client/src/network/passageMessages.ts#passagesOf
  - client/src/network/passageMessages.ts#passageSeenOf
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

These stand until the Downs' rewards have their new sources, then go:

- **Rules**: the `passage` crate (the week's web, a zone laid, its walk, which the room's band measures walk a dungeon
  by), and in `gear` the dive and its haul, the lamps and caches, the passages' bounties, objectives, refusals, dice
  purpose, lore find and gate place, and the band's passage rows.
- **Wire**: `crates/protocol/src/passage_wire.rs` (the asks' numbers, the dive and the islands' lamps in the gear),
  the FlatBuffers fields `dive`, `island_lamps` and `passage`.
- **Server**: the passage arrivals and room names (`arrival.ts`, `roomNames.ts`), keeping's dives and `lastPlace.ts`.
- **Page**: `network/passageMessages.ts`, `rules/passageRules.ts`'s readers and types, the dungeons' passage-piece
  drawing, the held map's lamps (`passageMap.ts`), and the way between places (`passages/wayBetween.ts`), which the
  crossings between patrol zones play.
- **Characters**: a dive kept from before stays in the character, never paid nor ended; the page is still told it.
- **Quests' sources**: Lanternfall's and Deepwatch's Keeper's Lens name the passages, which drop neither ([[Quests]]).
- **Content and tools**: `content/passages/saltmere.json`, the kits' `passage` packs and the dungeon tools' passage
  catalogue.
