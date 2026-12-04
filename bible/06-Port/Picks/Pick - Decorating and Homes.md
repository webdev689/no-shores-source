---
type: pick
area: Gameplay Systems
verdict: Cut, brought over by the owner's choice
effort: L
status: ported
dfo_paths:
  - src/net/decorLaw.js
  - src/net/homeLaw.js
  - src/systems/decor/decorPlacer.js
  - src/systems/decor/decorDraft.js
  - src/systems/decor/decorHotbar.js
  - src/systems/decor/decorRooms.js
  - src/systems/decor/decorLook.js
  - src/scenes/decor/decorTool.js
  - src/ui/decorPanel.js
  - server-account/src/decor.js
  - server-account/src/decorBatch.js
  - server-account/src/homes.js
dfo_commit: f0a0d06d49cfec2afa5a01c6a55776d825f109fc
---
# Pick - Decorating and Homes

DFO's housing: a player bought a home in a town at its door and furnished it from a catalogue, a placer standing each
piece (turned, lifted, nudged, sized, on a grid), a draft kept until Confirm sent it as one batch, prices by size with
half back, and a cap by the home's ground. The owner asked for it to come over, refined, for the ship's cabin and
Overlook's homes ([[The Ship's Cabin and Overlook's Homes Are Decorated as DFO's Was, Refined]]).

## What comes over, as a specification only

- The piece's law: a price by the piece's size, clamped, half back on removal, sized up paying the difference and
  sized down giving half of it back (`decorGoldMove`); a cap by the space's floor; a hair into a wall, never through.
- The placer's controls and steps: turn 15° (fine 1°), lift 5 cm (fine 1 cm) from a metre under to three over, nudge
  5 cm (fine 1 cm) along the axis nearest the look, size by a tenth, a quarter-metre grid snapping along a wall, never
  into it, a piece hung on a wall facing out of it.
- The draft: several edits of a piece are its last state, a piece put and taken down is none, Confirm sends the
  difference once, Discard puts the space back; a batch is all or none, at most 64 changes.
- The hotbar of ten pieces, kept on the device; a copy bought, never what the piece held.
- Homes: bought at their door by a second press, one an account in Overlook (DFO's three a region), sold back at 85%,
  who may come in (private, party, guild, public: ours private, company, guild, open), the owner always.
- The cases DFO's tests pinned (`decordraft`, `decordup`, `decorbatch`, `decor1`, `home1`, `account_homes`), as our own
  tests.

## What stays behind

- Daggerfall's catalogue (`decorCatalogue`, `decorScan`, `decorMods`, `decorFurnish`, `decorItems`): our catalogue is
  No Shores' own modules and forged furniture under ids of its own.
- Map ids, building keys and town layouts (`homeLaw`'s deeds, `decorDoorways`, `decorInteriorDoors`, `homeStranded`):
  our homes are the hub's range doors by keys of their own, each a room of its own.
- `decorUse`, `decorBase`, `trophyArt`, mounts of the player's own items, lights set by hand, storage in a piece,
  rent, home transfers and votes, guild halls (our outposts keep their own, [[Outposts]]), and the free camera within
  40 m (`decorTool`): our placer stands the ghost before the player as the outposts' does, its live preview in the room.
- DFO's per-op write limits and its client-minted 12-character ids: our ids are eight characters, a batch's size and
  the room's message budget bound what a page sends.

## Our version

[[Decorating]] (the law, the catalogue, the placer, the draft, homes and the cabin), [[Cities]] ("Homes", which doors),
[[Hulls]] (the cabin and its entrance), [[Accounts]] (the `homes_owned` table); the calls Claude made are in
[[Decorating and Homes as Claude Builds Them]].
