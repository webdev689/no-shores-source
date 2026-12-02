---
type: system
status: live
code:
  - crates/room/src/sea_derelicts.rs#Derelicts
  - crates/room/src/sea_derelicts.rs#tick_derelicts
  - crates/room/src/sea_derelicts.rs#derelict_room
  - crates/room/src/sea_derelicts.rs#hull_and_look
  - crates/room/src/derelict_hold.rs#pay_hold
  - crates/dungeon/src/hold.rs#HOLD
  - crates/room-wasm/src/isle_door.rs#sea_derelict
  - crates/protocol/src/sea_snapshot.rs#sea_snapshot_bytes
  - server/roomNames.ts#seaDungeonRoom
  - client/src/game/seaDerelicts.ts#derelictLies
  - client/src/game/seaLandings.ts#SeaLandings
  - client/src/ships/derelictHulls.ts#derelictModel
  - tools/wreck/derelict.py
  - tools/dungeon/styles/hold/__init__.py
---
# Derelicts

Barren shipwrecks adrift in the Tithe's waters, boarded from a ship lying alongside and gone below into a dungeon of
their own, the hold. The owner approved them ([[The Tithe Takes Its Tenth, Derelicts Are Boarded, Storms Are Seen
Coming, and Strikes and Events Come to Sea]]); the rest is Claude's ([[The Sea, Islands and Fishing as Claude Builds
Them]], "Derelicts"). The sea room ([[Server]]) is the only authority; the page draws what its snapshot says.

## How it works

**Rolled and held.** The sea rolls them as it rolls the [[Islands]], on a stream of its own so no island moves: every
10 s, a ship with no derelict within 8 km has one rolled at a chance of 0.04 (about one every four minutes sailed in
open hostile water), 3 to 7 km off, in the first of eight places drawn that lies in hostile water past home waters,
3 km clear of every coast and island, 8 km clear of every other derelict, 1.2 km clear of every ship (players',
hostile and parked) and 340 m clear of every course and friendly lane. The sea holds 48 at most. A ship within 2 km
finds one, marked on the held map while it stands; one is held by a ship within 8 km or a player below in its hold (its
room names them every 15 s, as an island's does), and fades ten minutes after nothing holds it. Its number is 2³¹ and
up, so a room naming it beside an island's number never meets one.

**Seen.** Each snapshot carries the derelicts in sight of the player's ship (20 km) or found by them (`Derelict` in
`messages.fbs`). Its seed draws its hull and look on both sides: the hull its seed's last two bits (the Sloop to the
Frigate), its look the next (`hull_and_look`, `derelictModel`). The page draws it among the ships by the ships' own
models, numbered past their hulls (`derelictHulls.ts`): bare, its lanterns out, no canvas or flag, its timbers drawn a
little darker, riding the swell at its hull's measure and drifting up to 6 m round where the room keeps it on a slow
ellipse, its head swinging 10° either way. Only its own model is drawn: never a sound Sloop while it comes.

**Its models.** Built in Blender from the ships tool's hulls with the wreck tool's breaks (`tools/wreck/derelict.py`):
each hull in two looks, its masts snapped, holed, stripped of canvas, listing and settled low, the list and settling
baked into the mesh. The ships workflow builds, paints and stages them with the ships, and `content/ships/ships.json`
lists them under `derelicts`.

**Boarding.** A click on a derelict's water (within 120 m of it), or L with the ship within 40 m of it, asks "Board the
derelict?" in the landing's own card. Yes sails the ship alongside, 18 m off on the side it comes from, from the
Oversea view as a landing does; once it lies at rest within 40 m the page goes below. The sea boards the account of a
ship at rest within 40 m of a derelict (as it lands one at an anchorage), each boarding a number of its own, kept while
its player is below and let go once the ship lies elsewhere. A ship left by a derelict is parked there, as at a coast.

**The hold's room.** `sea-derelict-<continent>-<seed folded to 8 hex digits>`, then at Elite or Abyss its tier and its
run, as a sea island's dungeon is named (`seaDungeonRoom` reads both). It opens only on the sea's word that it holds that
derelict in that water (`sea_derelict`), plays only accounts the sea says are aboard it, and holds the derelict while
they are. Its dungeon is the hold, laid by the derelict's seed ([[Dungeons]]): the Tithe's salvage crew (Deckhands,
Hookmen, Pistoleers and Bosuns) at the water's levels, a band room in four the wreck's rats or spiders, and the
Salvage-Master, a Grey Tithe Boss in Corvane's phases, in the captain's cabin, with no Elite Dungeon's encounters.
Leaving puts the player back aboard their ship alongside it.

**What it holds.** Every dungeon's cache and hidden vault; at the cache besides, the ship materials the salvage crew
stripped (three common materials of four to seven, Heartwood one time in five, a module one time in four coloured as
an Elite's), and a chart one time in three (`find_chart`).

## Limits

- One end in a hundred is too narrow for the captain's cabin's stern windows (a long end with its portal on one short
  wall and its doorway on the other); it is furnished as the cabin without them.
- The hold's pack and the derelicts' meshes need publishing (the dungeon-modules and ships workflows) before the page
  draws them; until then a derelict is not drawn and the hold stands without its kit pieces.
