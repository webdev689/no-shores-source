---
type: system
status: live
code:
  - crates/room/src/forest_mission.rs#forest_mission_run
  - crates/dungeon/src/lib.rs#of_patrol
  - crates/dungeon/src/hidden.rs#hidden_walls
  - crates/room/src/breakables.rs#Breakables
  - crates/dungeon/src/collapses.rs#bring_down
  - crates/dungeon/src/rubble.rs#heap_rubble
  - crates/dungeon/src/alcoves.rs#carve_alcoves
  - crates/dungeon/src/chamber.rs#plan_chamber
  - crates/dungeon/src/chamber.rs#lay_chamber
  - crates/dungeon/src/chamber_pieces.rs#build
  - client/src/game/dungeonChambers.ts#chamberMesh
  - crates/room/src/dungeon_collapses.rs#crush
  - client/src/game/dungeonCollapses.ts#comingMesh
  - client/src/game/dungeonBreakables.ts#breakablesMesh
  - crates/room/src/playlist_run.rs#playlist_run
  - crates/dungeon/src/lib.rs#style_of
  - crates/dungeon/src/names.rs#named
  - crates/dungeon/src/styles.rs#STYLES
  - crates/dungeon/src/dungeon.rs#Dungeon
  - crates/dungeon/src/block.rs#BlockLayout
  - crates/dungeon/src/descent.rs#plan_blocks
  - crates/dungeon/src/forge.rs#forge_storeys
  - crates/dungeon/src/ways.rs#join
  - crates/dungeon/src/furnish.rs#way_on
  - crates/dungeon/src/fixtures.rs#flank_outside
  - crates/dungeon/src/shapes.rs#outline
  - crates/dungeon/src/lane.rs#Lane
  - crates/dungeon/src/purposes.rs#name_rooms
  - crates/dungeon/src/banks.rs#CRYPT
  - crates/dungeon/src/models.rs#PropModel
  - crates/dungeon/src/furnish.rs#furnish
  - crates/dungeon/src/fixtures.rs#Fixture
  - crates/dungeon/src/landmarks.rs#place_landmarks
  - crates/dungeon/src/landmarks.rs#LANDMARKS
  - crates/dungeon/src/dress.rs#dress
  - crates/dungeon/build.rs
  - crates/dungeon/src/props.rs#nearest_middle
  - crates/dungeon/src/torches.rs#Torch
  - crates/room-wasm/src/dungeon_door.rs#dungeon_json
  - crates/dungeon/src/dungeon.rs#hollow_wall
  - crates/room/src/saltfang.rs#hollow_struck
  - crates/room/src/saltfang.rs#throat_run
  - crates/room/src/saltfang.rs#keep_throat
  - crates/room/src/saltfang.rs#hollow_lets
  - server/hollow.ts#throatGate
  - client/src/game/hollowMesh.ts#layHollow
  - server/roomNames.ts#THROAT
  - client/src/game/saltfang.ts#throatBanner
  - client/src/combat/saltworm.ts#HOLLOW_KNOCK
  - crates/room/src/dungeon_ground.rs#DungeonGround
  - crates/dungeon/src/storeys.rs#spans
  - crates/dungeon/src/hand_made.rs#two_storeys
  - crates/room/src/dungeon_bake.rs#slabs
  - client/src/game/dungeonLayout.ts#spansAt
  - crates/room-wasm/src/fighter_door.rs#set_dungeon
  - client/src/rules/dungeonRules.test.ts
  - crates/room/src/dungeon_room.rs#dungeon
  - crates/room/src/run_room.rs#dungeon_run
  - crates/room/src/dungeon_room.rs#band_rooms
  - crates/room/src/dungeon_room.rs#keep_cache
  - crates/room/src/floor.rs#Floor
  - crates/room/src/entrances.rs#laid
  - crates/room/src/entrances.rs#model_of
  - crates/room/src/entrances.rs#MODELS
  - crates/room/src/entrances.rs#join_at
  - crates/room/src/entrances.rs#lay_elite_entrance
  - crates/navmesh/src/lib.rs#bake_anchored
  - crates/room-wasm/src/dungeon_door.rs#open_dungeon
  - crates/room-wasm/src/dungeon_door.rs#room_join_at
  - server/roomNames.ts#nodeRoom
  - client/src/game/dungeonLayout.ts#askDungeon
  - client/src/game/dungeonLayout.ts#askLayout
  - client/src/game/dungeonMesh.ts#dungeonMesh
  - client/src/game/dungeonView.ts#DungeonView
  - client/src/game/dungeonLight.ts#lightAt
  - client/src/game/dungeonLight.ts#LIGHT_KINDS
  - client/src/game/dungeonLight.ts#MOODS
  - client/src/game/dungeonLight.ts#NearestLights
  - client/src/game/dungeonClusters.ts#LightClusters
  - client/src/game/dungeonPipelines.ts#dungeonPipelines
  - client/src/game/dungeonCeilings.ts#ceilingHeights
  - client/src/game/dungeonCaveWall.ts#caveWall
  - client/src/game/dungeonFixtures.ts#fixtureMesh
  - client/src/game/dungeonDress.ts#layDress
  - client/src/game/footTrips.ts#roomNameAt
  - client/src/game/dungeonChest.ts#chestMesh
  - client/src/game/dungeonChest.ts#chestsMesh
  - crates/room/src/finds.rs#of_dungeon
  - crates/room/src/finds.rs#against_walls
  - client/src/game/dungeonScene.ts#DungeonScene
  - client/src/game/entrances.ts#doorOf
  - client/src/game/entranceView.ts#EntranceView
  - crates/room/src/encounter_plan.rs#plan_encounters
  - crates/room/src/encounters.rs#Encounters
  - crates/room/src/seals.rs#keep_seal
  - crates/room/src/court.rs#keep_court
  - crates/room/src/court.rs#warded
  - crates/room/src/court.rs#reckoning_reach
  - crates/room/src/court.rs#hold_ward
  - crates/protocol/src/encounter_wire.rs#encounter_offset
  - crates/room-wasm/src/dungeon_door.rs#encounters_json
  - client/src/network/encounterMessages.ts#encounterOf
  - client/src/game/encounterLaw.ts#encounterBanner
  - client/src/game/encounterLaw.ts#encounterMarks
  - client/src/game/encounterLaw.ts#encounterPlaces
  - client/src/game/encounterLaw.ts#encounterCall
  - client/src/game/encounterLaw.ts#inFoulWater
  - client/src/game/encounterLaw.ts#foulOf
  - client/src/combat/callout.ts#Callout
  - client/src/game/encounterCues.ts#EncounterCues
  - client/src/game/encounterMesh.ts#layEncounters
  - client/src/game/encounterMesh.ts#waterMesh
  - client/src/game/encounterMesh.ts#ANCHOR_SLAB
  - client/src/game/encounterMesh.ts#rite
  - client/src/game/dungeonDread.ts#layDread
  - client/src/game/dungeonDread.ts#coldRooms
  - client/src/game/entranceFacades.ts#layFacade
  - client/src/game/entranceView.ts#entrancesModel
  - client/src/game/dungeonDig.ts#digOf
  - client/src/game/dungeonDigMesh.ts#layDig
  - client/src/game/titheWorks.ts#layWorks
  - client/src/game/bossMoments.ts#BossMoments
  - client/src/game/postMoments.ts#PostMoments
  - crates/dungeon/src/warren.rs#carve_warren
  - crates/dungeon/src/descent.rs#roomy
  - crates/movement/src/heights.rs#edged_height_at
  - client/src/game/dungeonCc0.ts#cc0Fit
  - client/src/game/dungeonCc0.ts#cc0Lay
  - client/src/game/dungeonCc0Sights.ts#cc0Colossus
  - client/src/game/dungeonCc0Sights.ts#CC0_SPACE_TRIANGLES
  - client/src/game/dungeonCc0Rooms.ts#cc0Relief
  - client/src/game/dungeonCc0Rooms.ts#cc0Ring
  - client/src/game/dungeonCc0Rooms.ts#cc0Heap
  - client/src/game/dungeonCc0Chambers.ts#cc0ChamberPick
  - crates/dungeon/src/spaces.rs#plan_spaces
  - crates/dungeon/src/crossing.rs#lay_crossing
  - crates/dungeon/src/platform.rs#lay_platform
  - crates/dungeon/src/sights.rs#lay_sights
  - crates/dungeon/src/colossus.rs#Colossus
  - crates/dungeon/src/spectacle.rs#spectacle_glows
  - crates/dungeon/src/vista.rs#vista
  - crates/dungeon/src/arenas.rs#plan_arenas
  - crates/dungeon/src/arena_dress.rs#dress_arenas
  - crates/dungeon/src/murals.rs#lay_murals
  - crates/dungeon/src/statues.rs#stand_statues
  - crates/dungeon/src/relics.rs#set_relics
  - crates/room/src/dungeon_crossings.rs#crossing_opens
  - crates/room/src/dungeon_platforms.rs#platform_tick
  - client/src/game/dungeonPieces.ts#SpaceLayout
  - client/src/game/dungeonGrandeur.ts#grandeurMesh
  - client/src/game/dungeonShapes.ts#taper
  - client/src/game/dungeonColossi.ts#colossusMesh
  - client/src/game/dungeonVistas.ts#vistaMesh
  - client/src/game/dungeonVistas.ts#houseOpenings
  - client/src/game/dungeonSpectacle.ts#Spectacles
  - client/src/game/dungeonCrossings.ts#crossingMesh
  - client/src/game/dungeonCrossings.ts#floodWaters
  - client/src/game/dungeonPlatforms.ts#platformAt
  - client/src/game/dungeonRubble.ts#rubbleMesh
  - client/src/game/dungeonRelics.ts#relicsMesh
  - client/src/game/dungeonArenaDress.ts#arenaMesh
  - client/src/game/dungeonDressShapes.ts#prism
  - client/src/game/dungeonChamberLaid.ts#ChamberLayout
  - client/src/game/dungeonChamberShapes.ts#seenOf
  - client/src/game/dungeonChamberPit.ts#headframe
  - client/src/game/dungeonChamberShip.ts#hull
---
# Dungeons

The patrol areas' dungeons: six in each patrol, each laid by DFO's Forge from a seed
([[DFO's Dungeons 2.0 Comes Over, Within the Patrol Areas]], [[Pick - Dungeons 2.0]]), gone deeper and darker
([[Each Region Has Its Own Dungeons, and the Dungeons Go Deeper and Darker]]), and grown vast
([[Every Dungeon Gains Vast Climbs and Crossings, Hand-Built Rooms, Grand Sights and Collapses]]). The choices are
Claude's ([[Dungeons as Claude Builds Them]], [[The Dungeon Overhaul as Claude Builds It]],
[[The Vast Dungeons as Claude Builds Them]]).

## How it works

- **One crate for every machine.** The `dungeon` crate lays a dungeon from its seed and style, and uses no other
  crate. Its maths is + - * /, comparisons and rounding down to a whole number, each exact in IEEE-754, and every
  draw is made on a lane of its own: Mulberry32 over a seed
  that is the FNV-1a hash of the lane's name, as DFO's lanes draw ([[Agree to the Bit]]).
- **A patrol's six.** `of_patrol` gives each its seed, from the patrol's id and its number, and its style; the
  six take the six styles, one each, in an order shuffled by the patrol's id. `named` names every dungeon but an Elite
  Dungeon by its seed and its first style, on a lane of its own: "The Weeping Ossuary", "Gallowmere Crypt", "The
  Catacombs of Ysolde" (`names.rs`). The page asks for the name alone with `nameOnly` (`dungeonName`).
- **Laid where no patrol is.** A place that is no patrol, as a sea island, lays its dungeon by its own seed and a
  style by its key (`style_of`): `Room::dungeon_run` stands its room as a run of its own (`RunOf::Sea`), the room
  module answers its layout to an ask by seed and style, and the page reads it with `askLayout`. A patrol's dungeon is
  the same laid by `of_patrol`'s.
- **The styles**, each with its two dungeon picture sets ([[Procedural Textures]]). The first four are the Forge's
  crypt, hall, cells and temple; the Caverns and the Mines are its cave and mine. Each style also names the style
  below it, which its last block may break into, and its entrances, the forged mounds or cave mouths with a door:

| Style (key) | Rooms a block | Its rooms' forms (sides in cells) | Ceilings (m) | Roof | Pictures | Below | Entrances |
|---|---|---|---|---|---|---|---|
| Crypt (`crypt`) | 3 to 5 | rectangles 2 to 6; octagons 4 to 5; alcoves 3 to 5 by 3 to 4; round rooms 5 to 6; rings 5 to 6 | 3.2 to 4.4 | arched | 123, 124 | Caverns | 43601, 43602 |
| Halls (`halls`) | 2 to 4 | rectangles 3 to 10; Ls 4 to 10; crosses 6 to 10 by 4 to 10; rings 6 to 10; Ts 6 to 10 by 5 to 10 | 4.0 to 5.6 | arched | 122, 124 | Crypt | 43601, 43602 |
| Cells (`cells`) | 4 to 6 | rectangles 2 to 3; alcoves 3 to 5 by 3; rings 5 to 7; Ts 5 to 6 by 4 to 6 | 3.2 to 3.6 | flat | 122, 123 | Mines | 43601, 43602 |
| Sanctum (`sanctum`) | 2 to 4 | rectangles 3 to 10; Ls, octagons 4 to 10; crosses 6 to 10 by 4 to 10; round rooms 5 to 10; diamonds and rings 6 to 10 | 4.4 to 5.6 | arched | 124, 122 | Crypt | 43601, 43602 |
| Caverns (`caverns`) | 2 to 4 | caves 3 to 8, and a few rectangles 3 to 6 and round rooms 4 to 8 | 4.4 to 5.6 | rough | 120, 119 | Crypt | 43603, 43604 |
| Mines (`mines`) | 2 to 4 | galleries 5 to 12 by 2; stopes (caves) 3 to 8; a few rectangles 2 to 5 and Ts 5 to 9 by 4 to 8 | 3.2 to 4.4 | flat | 119, 120 | Caverns | 43603, 43604 |
| Chalk (`chalk`, in `PASSAGE_STYLES`: no patrol's or the sea's draw) | 3 to 5 | galleries 4 to 7 by 2; rectangles 3 to 5 by 3 to 4; Ls 4 to 6 | 3.2 to 4.0 | flat | 123, 120 | Barrow | 43603, 43604 |
| Barrow (`barrow`, in `PASSAGE_STYLES`) | 3 to 5 | rectangles 2 to 4; alcoves 3 to 5 by 3 to 4; octagons 4 to 5 | 3.6 to 4.8 | arched | 124, 122 | Caverns | 43601, 43602 |

  A room's sides are its form's and its part's, whichever is less, so the largest stand where a storey is split least.

- **A beginning, a middle and an end, with more ways** ([[DFO's Dungeons 2.0 Comes Over, Within the Patrol Areas]],
  [[Dungeons Go Deeper, With Storeys, Stairs, More Ways and DFO's 3D Map]]). A dungeon has a beginning, the way in's
  room on the top storey of the first block; a middle, the blocks between; and an end, on the deepest storey of the
  last block a walk reaches, where the Reeve and the return portal stand. The main way (`main_way`) is the walk from the
  way in's cell to the end room's nearest, each step back to the lowest-numbered cell one step nearer the way in; side
  ways, loops, vaults and the storeys round it are found by looking round.
- **Its size.** A dungeon is three to five blocks of 51.2 m (`BLOCKS`), each count as likely, drawn on its own lane
  (`size:<seed>`), so each holds a great space between its way in's block and its last. An Elite Dungeon is four or
  five (`ELITE_BLOCKS`), each as likely, drawn on the same lane (`Dungeon::forge_elite`), so a seed's other draws are
  as a patrol's dungeon's would be. A passage's zone under ground is one to three, one storey deep ([[Passages]]).
  The blocks stand in a chain: the way in's first, each next one beside the one before, drawn from the free squares
  round it.
- **How deep** (`descent.rs`, on the lane `storeys:<seed>`): the way in's block holds one or two storeys, any other one
  to five (`STOREYS_MOST`), each count as likely (`block_storeys`), and the last block as many as the deepest, so the
  way down ends at the bottom; the dungeon holds as many as its deepest block. A caller may ask
  for no more than a number of storeys (`Dungeon::forge_storeys(seed, style, blocks, most)`; `forge_within` is
  `forge_storeys` with `STOREYS_MOST`): at 1, every block is one storey, as a passage under the ground wants.
- **Doorways between blocks** (`doorways`). A block and the next in the chain share one doorway, the way on, a cell
  along their edge from the third to the fourteenth drawn on the edge's lane, on the deepest storey both hold; a great
  space's two open instead on the storeys its kind opens them on: a Chasm's and a Crossing's both on the top storey, a
  Descent's in at the top and out on the floor, a Shaft's in on the floor and out at the top. Where a Chasm's or a
  Crossing's two doorways open on walls that meet at a corner, each is drawn on the half of its wall away from that
  corner, the third to the eighth cell or the ninth to the fourteenth, so its way across runs long (`chasm_half`). Any
  other two blocks side by side share one a time in two, on a storey both hold, drawn on the lane `doorways:<seed>`, but
  never on a mission's linear way, nor where either is a great space or one lies between them on the chain: a dungeon
  with a great space has no doorway but its chain's, and the way on crosses the space.
- **Flights first** (`BlockPlan::planned`, on the lane `stairs:<seed>:<block>`): before any room, a block lays a flight
  for each two of its storeys one over the other, on the first of every head cell and way down, shuffled, where its
  four cells and the rock beside them are clear of every storey's flights, landings and doorways, its cells and its
  landings are inside the rim, and every storey's landings and the cells inside its doorways stay joined round it with
  room to spare: at least half the storey's open cells (`roomy`), so two flights' landings are never walled into a
  pocket no room reaches. A flight's cells are rock on every storey of its block, so nothing stands over or under one;
  the rock beside them only on its own two storeys, the rest free for rooms and ways. Its landings are ways on their
  storeys.
- **The way down.** On a lane of its own (`deeper:<seed>`), one dungeon in two of two blocks or more lays its last
  block in the style below its first (one of a single block, a passage's small zone, keeps its own): the halls and the
  sanctum break into a crypt, the cells into mines, the crypt and the mines into caverns, the caverns into a crypt. The
  dungeon keeps its first style's name. Each part wears a look, its block's style: the first block's is the first look,
  and a deeper last block's the second. Its rooms, their purposes, props and lights, and its pictures are its block's
  style's.
- **A block storey** is 16 by 16 cells of 3.2 m, rock to begin with but its plan's doorways, landings and gallery.
  The square inside its rim is split, the largest part first, into parts no smaller than five cells, and a room is
  carved in each, a cell of rock kept round it. A style asks for as many rooms as the Forge's does (a crypt 3 to 5,
  the cells 4 to 6), but no part is cut below five cells, so the square is cut at most once each way and a storey
  holds four rooms at most. Each room draws a form of its style, by the forms' weights, among those whose least sides
  fit its part; then its sides within the form's and the part's, which way it lies, its outline, the first of eight
  drawn spots in its part whose cells are rock its plan keeps clear, and its ceiling (a whole number of 0.4 m).
- **Great rooms** (`plan_great`, on the lane `great:<seed>:<block>`): in every style but the cells, a block storey is
  one great room 20 times in 100 in the six styles, 12 in the passages' two: a rectangle (a cave in the caverns) of nine
  to twelve cells each way, drawn, inside the rim with rock round it, on the first spot from a drawn one clear of its
  storey's flights and landings and, where one is, of the landings of the storey over it; nine each way where its drawn
  sides find none. A hewn one stands its pillars as any great room does. Over 2000 dungeons about one block storey in
  thirty-five is one.
- **Warrens** (`warren.rs`, on the lane `warren:<seed>:<block>`): in the six styles but the cells 18 storeys in 100 but
  the way in's, a great room's and the last block's deepest (the end's) are warrens (the cells, all small rooms and no
  great one, lay none, so an Elite Dungeon in them keeps rooms its seals fit), a maze to lose one's way in: two or three
  small chambers (rectangles of 2 to 3 cells a side and round rooms of 3, which keep their whole square at that size;
  caves of 3 to 4 in the caverns), then a maze of
  one-cell ways through the rock round them, every second cell a crossing, grown by a drawn walk that turns back only
  where it can go no further, and 65 of each 100 of its dead ends broken through into the way beside, so it loops.
  Each chamber is reached from two sides, and its pieces of maze are joined to the storey's other nodes as any way is.
  A warren's ways take a torch every ninth cell. The dungeon keeps which storeys are warrens (`warrens`). Over 2000
  dungeons a warren holds about eight loops of its own.
- **Galleries** (`plan_gallery`, on the lane `gallery:<seed>`): in a dungeon that holds a great room under another
  storey (never under the way in's), the first (in the six styles, the first two) whose storey over it has no landing
  over it, and is neither a great room nor keeps a gallery already, rises through that storey: two to four of its sides
  one after another round it (drawn) keep a gallery a cell wide, a way of the storey over, and the rest of its rectangle
  there is open air (`Cell::Void`, 3.2 m high) over the room's floor (over a cave's bitten edge or a stone the rock
  stays). The rock round the open air on its other sides is kept, so no room or way of that storey opens onto it, and
  that storey's landings and doorways stay joined round it. A balustrade (`balustrades`) stands along every edge where
  the gallery meets the air, inside the gallery, 0.25 m deep (as the pieces drawn there are) and 1 m high: a block a
  body climbs and drops from, a way down and never up. No pillar stands under the open air. Over 2000 dungeons about a
  quarter of those with a great room under a storey have one; the block a Descent leaves by, the one a Shaft is entered
  from and the last are as deep as a great space, their flights rock on every storey, so fewer fit there.
- **Great spaces** (`spaces.rs`, [[The Vast Dungeons as Claude Builds Them]]): a block in the middle of the chain,
  the one before the last and, in five blocks, the one after the way in's too, is one open space as deep as the
  dungeon (three storeys at the least), never on a mission's linear way or in a dungeon under three storeys. Its bottom
  storey is one floor room, every storey over it open air up to 7.2 m over the top storey's floor, its rim rock but its
  two doorways, each onto a landing. The way across is ledges (`Space::ledges`, solids in the order a body takes
  them): a Chasm's stepping stones across the top over the whole drop, a Descent's ledges round the walls from a
  doorway at the top down to one on the floor, a Shaft's up from a doorway on the floor to one at the top (never the
  block after the way in's, too shallow to climb from), a Crossing's across the top once the company opens it (below),
  the kind drawn on the lane `space:<seed>:<block>`, a Crossing after the others so a space that is none keeps its
  kind, each of the four about as often. The walk crosses a space landing to landing; a Chasm's floor is walked to by
  no way, nor a Crossing's. No chest, band, seal, landmark, vault or prop stands in one. Its floor room takes only its
  purpose's lights on its walls, and none whose solid, or whose flame where it has no solid, meets a ledge.
- **A Crossing** (`crossing.rs`, on the lane `crossing:<seed>:<block>`): crossed at the top as a Chasm is, but over
  nothing till the company opens it, as Zelda's rooms. Half are a drawbridge: three or four sections, each 6.8 m long
  (past a leap's and a hang's reach, short of the roof stood upright) and a cell wide, on legs running along the axes
  from porch to porch, turning at the corner or twice over the middle as a Chasm's stones do; each turn a square
  platform, a pier's square between two sections on one leg, a causeway between two turns, and what a leg has over
  lengthening the porches' platforms. Each section hinges on the platform before it, which holds its lever 0.8 m back
  from the hinge and 1 m to one side (the outer side at a turn), a stone post 0.4 m square and 1.4 m high with its
  handle up; the first lever is walked to from the way in's landing. The rest are a flood: floats a cell square laid
  as a Chasm's stones are, 0.8 to 2.6 m apart, a float at each turn, on a dark lake 0.3 m over the floor, and on the
  way in's porch, beside the way and by the wall, the wheel that raises the water, 1.8 m broad and 2 m high. The rules
  lay a Crossing as though it stands open (`Crossing::opens`: each section lowered, each float risen, level with the
  doorways); its ledges are its platforms, or a flood's porches alone, and `Space::crossing_walk` its whole way open.
  Its sights: a drawbridge's platforms between its porches stand on piers as a Chasm's stones do, and its floor holds
  a Chasm's vista; a flood's floor is always the lake; each holds its style's spectacle clear of its sections and
  floats, in view off each of them as off its ledges.
- **A Chasm's platform** (`platform.rs`, on the lane `platform:<seed>:<block>`), after Destiny's raids: one gap of
  every Chasm's way is crossed only on a moving platform. Between two stones 6.8 m or more apart (a drawbridge
  section's length, past a leap's and a hang's reach), never a porch, the stones between taken out (three at the most,
  on one leg, none a turn stands at; the lane picks among the stretches that take out fewest), the two set level with
  the porches, a stone slab a cell square and as thick as a stone docks flush against each in turn. It waits 2 s at
  the near stone, glides to the far one at 1.5 m/s on the whole, eased in and out, waits 2 s and glides back, its
  place a pure function of the room's clock (`Platform::box_at`), so a room and a page agree on it with nothing sent.
  It is no ledge and no solid of the ground, so it is never in the navmesh and no foe crosses on it; a landing's
  checkpoint, a fall and a revive are as in any space.
- **A great space's sights** (`sights.rs`, `colossus.rs`, `spectacle.rs`, `vista.rs`): what makes a space read as vast
  from its doorways. Under each of a Chasm's stones whose middle stands 2.4 m or more from every other's stands a pier
  from the floor to its underside, 2.4 m square or as much less as keeps it 0.15 m inside its stone, so a body that
  leaps short of a stone never lands on its pier, on a foot 1.2 m tall standing 0.45 m out past it. A Descent's floor
  holds its style's colossus toppled, broken at the waist and the neck, its head apart, lying 5.2 m high at the most,
  3.2 m clear of every ledge and of the floor's walk from its doorway to its lowest ledge; and two great braziers 1.3 m
  tall either side of its doorway out. A Shaft holds its colossus standing on a 1.2 m plinth, its head 4 m under the top
  storey's floor, 6 m off every ledge. The figures, by style: the crypt's hooded king, his sword point-down; the halls'
  crowned king with his shield; the sanctum's robed saint, arms raised; the cells' gaoler with keys and chain; the
  caverns' squat idol; the mines' drill engine, its toothed bore head on a frame; the chalk's and the barrow's
  barrow-king with torc and spear. Piers, colossi and braziers are solids, cut at the storey floors they pass, and each
  walls only feet under its top, so a body on a ledge over one walks on. Each space holds its style's spectacle, in view
  from both doorways and off every ledge, none of it solid: a shaft of light 2 m in radius from a crack in its roof to
  its floor (the crypt, the halls, the sanctum, the chalk, the barrow); a waterfall from a cleft high in a wall down its
  face into a pool on the floor (the caverns, the mines), no torch within 2 m of it; or six giant fires in iron cressets
  on its walls round the space (the cells, on the lane `cressets:<seed>:<block>`), none within 4.4 m of a landing. A
  Chasm's floor holds a lake (the caverns, the mines, the barrow: still water 0.3 m over the floor, its shore 2 m wide
  along the walls, where eight crystals or fungus caps glow, on the lane `shore:<seed>:<block>`) or a buried city (the
  rest: a tower, a dome, houses and colonnades on a grid of streets, a few windows lit, its tallest 6 m under the
  stones, none under a shaft of light, on the lane `city:<seed>:<block>`). A colossus is laid on the lane
  `colossus:<seed>:<block>`. Their lights are glows of kinds past the landmarks': 10 a great fire, 11 a shaft of light,
  12 a waterfall, 13 the engine's seams, 14 a lit window. A fixture whose solid meets a sight is not laid.
- **Seal arenas** (`arenas.rs`, on the lane `arena:<seed>`): an Elite Dungeon (`forge_elite`) lays a hall for each
  of its seals (`arenas_for`: two in four blocks, three in five), each a block storey's one room, as a great room is:
  an octagon 8 cells each way where the storey's flights, landings and openings leave room, else 7, 6 or 5, one cell
  inside the rim, under a 7.2 m ceiling, with no pillar and no prop. The storeys an arena fits on, of blocks that are
  no great space and neither the way in's storey nor the end's, are taken evenly spread along the chain. No gallery
  rises over one, and no vault, chest or landmark stands in one. Over 400 Elite Dungeons every one lays its arenas.
- **The hand-built chambers** (`chamber.rs`, `chamber_pieces.rs`; Claude's calls in
  [[The Vast Dungeons as Claude Builds Them]]): a dungeon of three blocks or more, as deep as a great space's (a
  patrol's, a sea island's and an Elite Dungeon's), lays one chamber on the lane `chamber:<seed>`, after the arenas: a
  block storey's one room, as an arena is, on a storey of a block in a style that builds one, no great space's, neither
  the way in's storey nor the end's, and no arena's, in the block nearest the middle of the chain where one fits, a
  storey of rooms before a warren, a great room or the storey over a great room (whose gallery it would take); the
  largest of its sizes, either way round, clear of the storey's flights, landings and openings (`arena_spot`), under a
  7.2 m ceiling. A flooded chapel (the crypt, the halls, the sanctum, the barrow) is a rectangle of 7 by 9 cells, else
  6 by 8 or 5 by 7, under a vault, still water 0.25 m deep over its floor; a great pit (the mines, the chalk) a square
  of 7, 6 or 5; a sunken ship (the caverns) a cave of 7 by 9, 6 by 8 or 5 by 7, bitten round its hull's band, which it
  keeps whole; a drowned gaol (the cells) a rectangle of 6 by 8, 5 by 7 or 4 by 6, water 0.25 m deep over its floor. Its
  far end lies away from the doorway the walk first enters it by, along its longer side; where its pieces do not stand
  so, the other end, then across it (a ship's hull lies along it always; a pit's far end is across from its entry
  first). Its pieces are boxes: solids a body runs into (among the room's `boxes`), blocks it climbs, and pieces drawn
  alone. Each solid or climbed piece stands only on the room's own cells, none a doorway's, where its other cells stay
  one walk joining every doorway with room for its band (`chamber_holds`); its glows are a landmark's kinds (1 candles,
  3 a lantern, 5 fungus, 7 daylight).
  - The chapel: a dais across its far end, two cells deep, but its side aisles (where a doorway opens onto it, the
    longest run clear of doorways, two cells at least), rising in two steps of 0.3 m, the upper 0.8 m in: blocks a
    body climbs, each rise under its 0.5 m step. On it a stone altar 1 m tall with candles at both ends, under a hole
    in the vault where daylight falls, a soft shaft of light as wide as the hole down onto it. Half-sunk pews, solids
    0.4 m deep and 0.55 m high (over a body's step, so a body runs into one), two to a cell along every row of the nave
    either side of a middle aisle, a side aisle along each wall, each within one cell of a foe's navmesh so its way runs
    between every two rows; a fallen column across each side aisle where one stands clear of the doorways.
  - The pit: its middle 3 by 3 cells (2 by 2 in a room of 6 or 5) a solid 6.4 m high from edge to edge, the
    headframe's height, so a body that climbs it has no room to stand on it under the 7.2 m ceiling; drawn as a railed
    hollow 12.8 m deep through the two storeys under it, whose cells there are kept rock: no flight, landing, way,
    great room or carved vault takes them. Over it a headframe of four legs 6.4 m tall, its wheel and a cage on its
    rope, a ladder down one side; cart rails round it with a cart on them; a winch past them at the far end; a
    lantern on a post at each corner where one stands.
  - The ship: a hull along the cave, its bow at the far end, solids for its sides (1.6 m high on its low side, 3 m on
    its upturned one), its bow, its stern and its keel; a breach 1.8 m wide in the middle of its upturned side, which
    a body walks through into its hold; the mast's stump in the hold and its spar fallen across the cave out to the
    wall; up to three barrels spilt in the hold, a lantern hung there, fungus glowing on the wreck.
  - The gaol: the gaoler's table and chair at its head; along both walls of its length, every cell but a doorway's a
    barred cell, its bars, its dividers and its door hanging open, solids all; chains hanging from the vault.
  Its room takes its kind's purpose and name ("the Flooded Chapel", "the Great Pit", "the Sunken Ship", "the Drowned
  Gaol"), holds its band on its free cells and may hold a chest. It is set apart (`set_apart`): no prop, light,
  pillar, landmark, vault, collapse, alcove, mural or pot is laid in it, and its way on's braziers stand outside. A
  passage's, a mission's or a two blocks' dungeon lays none.
- **A room's shape** (`outline`) lies inside its rectangle, and is always one walk. A rectangle takes all of it; an L
  leaves a corner quarter rock; a cross leaves each corner block rock, a third of each side; an octagon leaves each
  corner cell rock; a round room keeps the cells inside its rectangle's ellipse (one under 5 cells across keeps them
  all), a diamond those inside its rhombus;
  a ring walks round a core of rock left standing as stones, the walk two cells wide (no purpose that lays rows
  suits a ring, whose rows would cut its walk into lanes too narrow to pass); a T keeps a bar across its rectangle's
  head or foot and a stem down the middle of the rest. Alcoves line one or both long walls of a hall with single cells
  cut one deep into the rock, every second cell from the second, never at a wall's end: a crypt's burial niches and the
  cells' cells. A cave is bitten from its rectangle as the Forge bites one: each cell kept where it lies inside the
  rectangle's ellipse, its edge pushed in or out by a draw, and only the cells one walk from its middle kept. A great
  cave, 5 cells or more each way, stands one stone (two from 24 cells) where all eight cells round it are the cave's.
- **The ways** (`ways.rs`), as the Forge joins a storey: its nodes (each room's middle cell, its landings, its
  doorways onto the blocks beside and its gallery's first cell) are joined by Prim's tree from the first, each step
  the nearest pair of a joined node and one not yet joined by cells apart (east-west plus north-south), the first
  such pair on a tie; then each pair the tree left unjoined is joined one time in min(0.3, 2 / its nodes). Each join
  is the cheapest way: rock costs 3, a room 2, a corridor 1, so ways reuse ways. A way never crosses the rim but at a
  doorway, never cuts a stone, and never takes a cell its plan keeps (a flight, the rock beside it, a gallery's open
  air and the rock round it). Over 2000 dungeons a dungeon holds 4.3 loops on average and 21 at most outside its
  warrens, counted over its rooms and open cells, a flight's cell one on both its storeys. A storey that is not one
  walk, has two dead ends (rooms of one doorway) or more, has no room and no gallery, or (the way in's) no room against
  rock for its exit door, tries again on the next of sixteen seeds, and past them takes its simplest form, one room of 3
  by 3: about one storey in ten thousand. A deep block's storeys hold fewer rooms, its flights taking their cells: about
  2.6 a storey in a block one storey deep, 1.9 in one five deep. A dungeon is one walk, since each storey is, each
  flight joins its two and the doorways join the blocks.
- **Every side way leads somewhere.** A storey has one dead end at most, and each dead end holds the way in, the end,
  a vault, a landmark, or its storey's chest (`chest_rooms`, the rooms its chests stand in first). A way that ends
  does so at a landing and its flight, or at a doorway onto the next block. About a quarter of the rooms are dead ends.
- **The vaults** (`vaults`): one in a dungeon of two or three blocks, two in one of four or five, each a room off the
  main way but the way in's and the end, on the deepest storey it can, a dead end first, then the farthest along the
  walk. Before a vault is furnished, its first open cell away from its doorways with a rock wall no torch hangs on is
  kept clear (`keep_chest_place`), so its gold chest always has a place; a vault of one cell, which has none away from
  its doorway, stands its chest in that cell.
- **The hidden vault** (`hidden`, `hidden.rs`; [[Every Dungeon Hides a Vault Behind a Cracked Wall]], Claude's calls in
  [[The Hidden Vaults and Breakables as Claude Builds Them]]): every forged dungeon hides one vault behind cracked
  walls, the first of its vaults whose walling off leaves every other room the walk reaches still reached from the way
  in. Where none is, the off-way room that can be walled off, nearest the vaults' order, takes the last vault's place;
  where no room off the main way can be (a dungeon of two blocks now and then), a vault of 2 by 2 cells, else 1 by 2,
  else 1 by 1, is carved into the rock one corridor cell from a room but the way in's and the end (the way in's, in a
  dungeon of two rooms alone), a ring of rock round it, before the dungeon is lit, and lit by a torch of its own. Its
  walls (`hidden_walls`) stand one in each of its doorways, filling the 1.6 m between the jambs, as deep as they are
  on the corridor's side, from the floor to the doorway's frame. A hand-made dungeon hides none, holding no vault.
- **A passage's zone** lays no secret alcove, rubble or collapse (below): its room stands none of them.
- **The secret alcoves** (`alcoves.rs`; Claude's calls in [[The Vast Dungeons as Claude Builds Them]]): one in a dungeon
  of up to three blocks, two in a longer one, each a cell carved into the rock off a room, one cell of corridor from its
  wall, as the carved hidden vault is, lit by a torch of its own and shut by a cracked wall in its doorway as the hidden
  vault is (`alcove_walls`). None is off the way in's room, the end, a vault, a chest's dead end, another alcove or a
  room set apart, nor through a wall a torch, a door or a stone stands on, nor over or under a flight; one is off a cell
  a doorway is in already where one may be, so its room keeps every place a chest stands at. Each takes its room's
  purpose and name and holds pots, never a chest. A hand-made dungeon holds none.
- **The rubble** (`rubble.rs`): in each block that has one, the corridor cell off the main way whose closing leaves
  every room the walk reaches still reached but lengthens the walk to some room the most, so clearing it opens a
  shortcut (ties to the lowest cell), is heaped with rubble 2.4 m high, 0.8 m under the corridor's 3.2 m ceiling.
  None is on a flight's landing or a space's, in a warren, beside a room, a flight or open air, nor where a torch or a
  fixture stands. The hidden vault and the alcoves are walked shut, as their walls stand, and each block's rubble is
  weighed with the blocks' laid before it.
- **What comes down** (`collapses.rs`): in each room that can hold one, one kind of those it can, drawn on the room's
  lane (`collapse:<seed>:<room>`), never in the way in's room, the end, a vault, an alcove or a room set apart: a third
  of the room's pillars, one at least, each falling toward the room's middle as near as it can and crushing the floor
  from its foot out as far as it is tall and 0.7 m either side of its line; a chandelier, an iron ring of candles 1.4 m
  across on a chain, its bottom 3.2 m over the floor, in a room of the crypt, halls, cells, sanctum or barrow, no cave,
  5 cells or more each way under a ceiling 4.4 m high or more, over the free cell nearest the room's middle, coming
  straight down on that cell; or a leaning wall of masonry (a timber scaffold in the caverns and the mines), a cell
  long, 0.8 m deep and 3 m high, against a straight rock wall of a room 4 cells or more each way where no torch, door,
  stone, prop, fixture or landmark stands, falling away from the wall onto the floor out from it as far as it is high. A
  crushed floor keeps to its room's own cells, where no doorway opens, never the way in's or the portal's, and meets no
  solid that does not smash and no other collapse.
- **The way in** is in the first room of the way in's block that has a cell with rock beside it, at the cell nearest
  its middle, its quiet cells first: the exit door stands on that rock (never a stone), 1.4 m wide and 2.4 m high, and
  a body arrives 0.4 m past that cell's middle, about 2 m in from the door, facing into the room.
- **The return portal** stands on the end room's wall like the exit door, as wide and as high, on rock that is no
  stone, never on the exit door's wall. Of the room's cells, its quiet cells first, it takes the one farthest from
  the way in by walk that has the best wall for its torches: one that runs on past the cell both ways (four portals
  in five), else one that runs on or ends in the room's corner each way, else any. It takes a player back out to the
  dungeon's entrance once the Reeve has fallen ("In the Game").
- **Ceilings** (`ceiling`): a room's form, only a look; it stands at its own height whatever its form. Under an
  arched roof a square room, an octagon or a round room takes a dome, and a hall of alcoves or a rectangle whose
  longer side is at least half again its shorter a vault along it; a cave and every cavern takes rough rock; any other
  room, a T, a ring and a diamond among them, is flat.
- **Torches**, 2.1 m up a wall over its own floor and 0.35 m off it, each lighting 8 m. Two flank the portal first, so
  the end of the way is lit and marked before it opens: on its wall 1.55 m either side of its middle, past its arch (1.3
  m) and a sconce's reach (0.2 m), or, where its cell is the room's corner that way, in the middle of that side wall.
  Then on each room's quiet cells on every third diagonal, one for every sixteen cells of its rectangle, and on any of
  its cells where none of those has a wall; at each landing, so a flight is lit from both its ends, a landing two
  flights share once; and on every fourth corridor cell of a block storey (a warren's every ninth), row by row, but one
  already lit. Each of these stands in the middle of its cell's wall, none over the exit door or the portal, and none
  within 2.4 m of another of its room's, which would read as a pair.
- **Doorways.** Where a room's cell meets a corridor, two jambs 0.3 m deep stand in the corridor and narrow the edge
  to 1.6 m, up to the lower of the two ceilings, under a lintel at 2.8 m. A hewn room (no cave) at least 4 cells each
  way stands a pillar 0.7 m square at every second inner corner whose four cells are its own.
- **Purposes** (`name_rooms`). Every room has a purpose from its block's style's bank
  ([[The Dungeons Are Perfect and Insanely Varied]]; [[Dungeons as Claude Builds Them]], "The varied dungeons"): the
  way in's room and the end room their style's own,
  and every other room, along the walk from the way in, one drawn among those its shape suits that its look's other
  rooms have taken least, so none is taken twice while one is left. A mines' gallery is a rectangle and its stope a
  cave. Each purpose has a short key (`role`: `ossuary`, `war-room`) and a name, "the Ossuary"; a name taken again
  takes a word before it, "the Old Ossuary", then "the Lower Ossuary", and so on through ten words, then two ("the Old
  Lower Ossuary"), so every name in a dungeon is its own. Each of the six styles' banks holds two rooms of dread among
  its eight (open graves, a slaughter hall, a flaying room, a desecrated chapel, a nest, a sealed drift, ...), which
  the page dresses in blood and bones ("In the Game"); the mines' and the caverns' fall in as rock and timber, never
  masonry.
- **Props** (`furnish`). A purpose lays its props from the forged models' families ([[Forged Models]]): some 250
  pieces that fit a cell and belong under the ground, from coffins, tombs and headstones to beds, shelves, racks,
  crates, hearths, posts, rocks and hangings. Each of its lays stands its pieces by a pattern: against the walls, one
  for each so many cells; one in the middle, its front to the way in; in rows along the room's longer side, every
  second line from the second, the lines' ends left as aisles, pews facing away from the way in and shelves across;
  a pair either side of the end's door (the portal in the end room, the exit door in the way in's) or the way on; one
  in each alcove; scattered over the floor; or hung on the walls at 2 m. A piece's family is drawn first, then a
  piece of it that fits.
- **A piece's place.** Each stands inside its own cell, one to a cell and one to a wall, its foot on the floor and its
  top at least 0.3 m under the ceiling: against a wall its back 0.1 m off it, turned a quarter where it is deeper
  than wide; free-standing 0.4 m inside its cell's edges, clear of every pillar. Each is a solid, but a hanging, which
  hangs over head height and fills nothing. None stands on a doorway's cell (one beside a corridor, so no frame is
  blocked), the way in's cell, the portal's or the Reeve's post, against a torch's wall, or within 0.5 m of a torch's
  flame; and no prop or fixture with a solid stands within 3.2 m of the Reeve's post, so his cache and the fight round
  him find open floor (a doorway's jambs and a great room's pillars stand where the Forge lays them). A piece stands
  only where the room's free cells, those holding no solid, stay one walk and number as many as its band of foes
  (`posts_for`: one for each ten cells, two to four).
- **The way on** (`way_on`): the doorway the main way leaves a room by. Before its purpose furnishes a room on the
  main way (but the end), a pair of braziers flanks its way on: on the room's wall either side of it where both cells
  there are its quiet cells with rock on that wall, else in the corridor's cell past it (`flank_outside`), past the
  jambs either side of the opening, 0.05 m clear of them, where no room, flight or gallery's open air opens off
  that cell across the way and no torch burns within 0.5 m. A room off the main way has no way on, and its side ways
  take none. Over 2000 dungeons braziers flank 6 ways on in 10.
- **Lights.** Beside its torches a purpose lights its room: braziers (a solid 0.6 m square and 1 m high) either side
  of the end's door or the way on, or nearest the middle; candles on its tables', lecterns', altars' and coffins'
  tops; crystals against the caverns' walls (a solid 0.6 m by 0.4 m, 0.9 m high), and glowing fungus in a Fungus
  Grove or a Dripping Gallery (the same, 0.5 m high); lanterns 2 m up on the mines' walls and posts; and a fire in
  each hearth. A fixture with a solid stands as a piece does. Every room has a light.
- **Landmarks** (`place_landmarks`): set pieces a dungeon is remembered by, three a style, each with its solids and
  glows (`content/dungeon/landmarks.json`, which the crate's `build.rs` reads as it builds). A dungeon of
  two or three blocks stands one, of four or five two, none twice, each in a room of its look's style but never the
  way in's, the end or a vault. Rooms are tried from the middle of the walk outward, each style's landmarks in an order
  drawn on the lane `landmark:<seed>`.
- **A landmark's place.** It covers whole cells of its room. A free one stands nearest the room's middle at a drawn
  quarter turn, clear of the room's rim where any spot is, else with its edges on the rock. A wall one stands its
  back row on rock along its whole width, faces away from it with its other sides in the room, nearest that wall's
  middle. None covers a torch's cell, or covers or touches a doorway, the way in or the portal; the room's other
  cells stay one walk and as many as its band.
- **A landmark's room** takes its role and name, a name taken again taking a word before it. Its purpose furnishes it
  round the piece: no prop, fixture or foe stands on its cells, which wall the walk as a solid does, and no pillar
  whose box would meet it is stood.
- **What a room holds worth stopping at** (`dress.rs`, [[The Vast Dungeons as Claude Builds Them]]): a patrol's
  dungeon and an Elite Dungeon lay it after everything else, on lanes of its own, so no other draw moves; a passage's
  zone and a mission's way down lay none. Its relics come first, then its statues, then its murals. Each is a solid
  0.05 m clear of every solid on its storey and 0.5 m from every torch and every fixture with no solid of its own, on no
  doorway's, way in's, portal's or landmark's cell, in no great space, arena, vault or warren, and its room's free cells
  stay one walk and as many as its band.
- **Murals** (`murals.rs`, on the lane `mural:<seed>`): a panel two cells (6.4 m) wide and 2.6 m high, its foot 0.4 m
  over the floor, standing 0.12 m proud of a rock wall two quiet cells of its room run along unbroken, with no torch,
  prop or fixture against them, 0.2 m or more under the ceiling. A sconce of candles lights each end, 2.2 m up, 0.3 m
  in from it and 0.25 m off the wall. One stands in a room 4 cells or more each way, up to one a block storey, never
  in the way in's room or a statue's; where that lays fewer than two, more from the rooms left. In the end room its
  panel stands 3.2 m or more from the Reeve's post, as every prop and fixture with a solid does. Its cells' floor stays
  free. Over 400 dungeons nearly half hold two or more, a chamber's storey taking no mural.
- **Statues** (`statues.rs`, on the lane `statue:<seed>`): its style's figure on a plinth 1.2 m square and 0.5 m high,
  the figure's top 2.7 m up, in a corner of its room off the main way, 0.15 m off each wall, facing the room's middle.
  A room 5 cells or more each way, tall enough, with a free corner, neither the end nor a landmark's room, stands one
  on a draw of one in three. Its cell holds a solid, as a prop's does. Most big rooms' corners hold a torch, a prop or
  a light, so over 400 dungeons more than one in twelve big rooms stands one.
- **Relics** (`relics.rs`): one in a dungeon, two in one of four or five blocks, each in a room of its own on a stone
  plinth 0.6 m square and 0.9 m high, on the bare cell nearest its room's middle, its own light 1.4 m over the plinth.
  Rooms are tried off the main way first, then dead ends, then the farthest from the main way; where no room has a
  place, a vault but the hidden one, then the way in's room, and at the very last a chamber, on a cell none of its
  pieces holds, its plinth clear of every piece that reaches under its light, those drawn alone too. Over 400 dungeons
  every one sets its relics, about seven in ten in a dead end off the main way. Drawn only: no text and no pickup.
- **An arena's great braziers** (`arena_dress.rs`): before each of the octagon's four cut corners, in the cell inside
  it, 0.15 m off the corner of rock, a great brazier: a fixture of its own kind, its bowl 0.9 m across and 1.2 m high.
  The seals' pieces are planned after, clear of it as of every fixture ("Encounters"). An arena burns no purpose's
  light; its torches and a way on's braziers stay.
- **Where foes stand** (`nearest_middle`): a room's free cells nearest its middle, its quiet cells first and then the
  rest, so a smaller band's cells are always the first of a larger's.
- **The walk.** Each room's walk is the fewest cells crossed from the way in's cell, down and up the flights; open
  air is no floor, so the walk never crosses it (`walk_from`). The end is the farthest room by walk on the last
  block's deepest storey a walk reaches; every room of the way in's storey lies nearer.
- **Storeys** (`storeys`): a dungeon holds one to five (`STOREYS_MOST`), stacked downward `STOREY_M` (8 m) apart from
  the way in's: storey k's floor is -8k m. `cells` and `ceilings` hold a plane of `columns` by `rows` for each storey,
  storey by storey, so a one-storey dungeon's cells and their numbers are its whole grid's. A cell's number
  names its storey (`storey_of`, `floor_of`); `centre` stays (x, y), `standing_point` adds its floor. A ceiling is
  over the cell's own floor. Each room names its storey, and a pillar's top is absolute. Each room's props, fixtures,
  torches and landmark stand on its storey's floor, every point's z absolute. `hand_made::two_storeys` lays two
  storeys by hand for the other crates' tests.
- **Cells**: rock, a room's, a corridor; a flight's (`Stair(s)`), on both its storeys; and a Void, open air on an upper
  storey over a lower storey's room, where nothing stands and a body falls through.
- **Flights** (`Stair`): four cells in a straight line, head first, on storey `upper` and the one under it, from a
  top landing (the cell before the head, on `upper`) to a bottom landing (the cell after the foot, on the storey
  under). They are walked as their smooth slope (`slope_at`): the upper floor at the head's edge falling 8 m over
  12.8 m (0.625) to the lower floor at the foot's edge, taken as a share of the way between the edges so it meets
  each landing's floor exactly, level past either end. Their ceiling is 3.2 m over the slope. The walk crosses a
  flight from one storey to the other (`walk_from`), stepping onto and off it only at its landings: a cell beside its
  head on the lower storey, or beside its foot on the upper, lies a storey off the slope.
- **Spans** (`spans`): each column of cells holds open spans, lowest first: a storey's open cell from its floor to its
  ceiling; a flight's one span from its slope's lowest in the column to 3.2 m over its highest; a Void lifting the
  span under it to the Void's own ceiling (a Void over rock opens nothing). Rock holds none.
- **What a body stands on** (`heights`, `boxes`): each storey's plane of open cells (a flight's and a Void's open) and
  none for rock, in cells of 3.2 m; and as boxes (min x, min y, max x, max y, bottom, top) the jambs, then the
  pillars, then the props' solids, then the fixtures', then the great spaces' sights', then the murals', statues' and
  relics', then a chamber's, then the landmarks', then a mission pit's. A box stands on the highest floor at or under
  its top (`storey_under`), so a solid is laid on a lower storey by its top alone.
- **For a browser,** the `room-wasm` door's `room_dungeon` answers a dungeon as JSON, asked by its patrol's id and name
  and its number, by an Elite Dungeon's place (laid by `elite_laid` in four or five blocks, named as the ask names it),
  or by a seed and a style's key; null for a number past the patrol's six or a place that is no Elite Dungeon. The
  room door's `dungeon` and `layout` ask it, and the page reads it as `DungeonLayout`, every z absolute:
  - its name, first style and pictures, and its looks (each a style and its pictures);
  - its `storeys`, `storeyM` (8), `floors` (each storey's floor) and `stairs` (each `{ upper, cells, top, bottom }`);
  - storey by storey, its cells (-2 rock, -1 corridor, -3 a flight's, -4 a Void, or a room's number), ceilings and
    cell looks (-1 for rock);
  - rooms (each its rectangle, height, walk, role, name, ceiling form, look and storey); the end, way in, arrival,
    exit door and portal;
  - torches; fixtures (each where its light burns and its kind: 0 brazier, 1 candles, 2 crystals, 3 lantern, 4 hearth,
    5 fungus, 6 great brazier); frames, pillars and boxes; balustrades (each gallery rail's box, which the page's
    course takes as a box, so its aim, shots and marks stop on a rail as the rules' do); props (each its model, origin
    and yaw); landmarks (each its module, its turned footprint's north-west corner and its quarter turns clockwise);
    glows (each x, y, z and its kind: the fixtures' to 5, then 6 spirit, 7 daylight, 8 water, 9 rune, then the
    sights' 10 to 14);
  - its great spaces (`spaces`), each its kind (0 a Chasm, 1 a Descent, 2 a Shaft, 3 a Crossing), block, entry and
    exit landings' cells, floor room and ledges, boxes in the order a body takes them; a Chasm's `platform` (null
    elsewhere): the ledge it leaves from by number, its middle where it waits at each stone, its half side, underside
    and top, its wait and its pace on the whole; a Crossing's `crossing`: its kind (0 a drawbridge, 1 a flood), what
    opening lays, each section's platform among the ledges and the side its hinge faces (0 east, 1 south, 2 west, 3
    north), its levers' or its wheel's boxes and its water's level; and its `sights`: each pier's shaft, foot and
    arches' ways; its colossus's figure, height, whether it stands, and parts (each its box, kind, share of the height
    from and to, the side its height runs toward lying and the side it faces); its great braziers' boxes; its
    spectacle (a beam, a waterfall or cressets); and its vista (a lake or a city);
  - where a fall kills (`fallZones`: each min x, min y, max x, max y);
  - murals (each its room, two cells, wall's side and solid), statues (each its room, plinth's middle on the floor,
    facing and solid) and relics (each its room, where it rests, its light and its plinth's solid).

  An Elite Dungeon's answers its encounters too ("Encounters"): each seal's kind, room, pieces, pads (min x, min y,
  max x, max y, top, bottom), drowned cells and doorways' middles (x, y, z); the anchors; and how near a piece a player
  stands on it. Five dungeons' answers are pinned by their hash, natively and through WebAssembly, so a dungeon is the
  same bytes on every machine: four patrols', one of five blocks whose last is a style deeper, and one laid by a seed
  and a style.

## In the rooms

- **One shared room at Normal, and runs above it.** A patrol's dungeon at Normal is one shared room,
  `node-<patrol id>--dungeon-<number>` ([[Server]]). It opens from its patrol's node file, refused for a node that is
  no patrol, and its garrison stands at the patrol's island band. At Elite
  or Abyss a patrol's dungeon is only a run, `node-<patrol id>--elite--dungeon-<number>--run-<instance>` or
  `--abyss--`, as every Elite Dungeon is; a sea island's dungeon is shared at Normal and a run at Elite or Abyss
  (`sea-dungeon-...--elite--run-<instance>`), at the tier its island was landed at ([[Islands]], "The door"). A run
  opens from its name alone (`runAsk`, `open_run`) and lets in one company; a patrol's dungeon's run reads its
  patrol's node file too. While its patrol is locked ([[World Map]], "Seen whole, reached by nodes"), neither its shared
  room nor any run of it takes a player, as the patrol's own room takes none, by an entrance or otherwise.
- **A run's room** (`Room::dungeon_run`) stands any dungeon for a run at a tier, opened at a minute. The run is fixed
  as it opens; at Abyss it carries five revives the company shares, and a wipe starts it over ([[Activities]]). A Boss
  felled at Elite gives its Atheric quest piece to each who shares its kill and gathers it: Factor Odile Coralle the
  Reefwall's Living Coral, Pearl-Keeper Isolde Varne Deepwatch's Drowned Log; and Tenets cast in an Abyss Playlist's
  run count toward Deepwatch's last step ([[Quests]], "Atheric quests").

| Run of | Its world seeds from | Levels | End foe | First clear pays | Modifiers | Gated as |
|---|---|---|---|---|---|---|
| A patrol's dungeon (an island's patrol, numbers 0 to 5) | `<patrol>--dungeon-<n>` | its island's band | the Reeve, a Miniboss | nothing more | none | a patrol's dungeon |
| An Elite Dungeon at Normal | `<place>--elite-dungeon` | its island's band | its Boss | nothing more | none | an Elite Dungeon |
| An Elite Dungeon at Elite or Abyss, only this week's of that tier | the same | every foe at 26 or 30 | its Boss | the week's | the week's | the week's dungeon |
| A playlist's run of any Elite Dungeon, at Elite or Abyss | the same | every foe at one of its bands' levels | its Boss | the playlist's daily, and a clear toward its weekly, once a run | the day's (and at Abyss one more) | the playlist's band |
| A sea island's (its style known, its continent of a band) | `sea-dungeon-<continent>-<style>-<seed 8 hex>` | its continent's band | the Reeve, a Miniboss | nothing more | none | by its tier alone |
| A forest block's ([[Explore's Forest]], "A block's dungeon") | as a sea island's, its seed and style its door's | its hub town's island's band | the Reeve, a Miniboss | the day's, that day, when it opened as a dungeon of the day ([[Activities]]) | the day's, at Elite or Abyss when it opened as one | by its tier alone |
| A guild dungeon, behind an outpost's Delve Gate | as a sea island's, its seed and style the guild's week's | its continent's band | the Reeve, a Miniboss | a guild package to each member, once a week | none | by its tier, up to the gate's |
| A story mission's, at Normal alone (below) | `<town>--<mission id>` | its town's island's band | its boss, alone | nothing more: the story quest pays at its end ([[Quests]]) | none | by its tier alone |

- **A story mission's run** (`mission.rs`; [[Mission 1 as Claude Builds It]], "The run"): `content/quests/missions.json`
  names the hub town each mission is begun from, at its Pathway Gate ([[Explore Hubs]], "The Pathway Gate's choice"),
  the quest place its mouth is, the landing its tile lands at, its seed, the style of every block but the
  last and the last one's, each block's storeys, its fights in the way's order (each a quest place, its foes by the
  roster's names and ranks, the scene overheard before it, `heard`, and its later stages, `waves`, each its foes and
  the scene barked as it comes, `calls`) and its boss's place and type. `Dungeon::forge_linear` lays a block for each
  fight and one for the boss, joined one after the next and never across, so the way runs one way; the first
  mission's are five blocks of the Caverns, `[1, 2, 3, 4, 5]` storeys, the door between two blocks on the shallower's
  deepest storey, so the way goes down a storey into each block after the first, the last block in the Mines' look,
  the Tithe's dig, from seed 83 (about 530 m of way). A fight stands in each block's deepest room on the main way but
  the way in's (by storey, then walk), the boss in the end room (`fight_rooms`), so each post is a storey under the
  last. The
  run's quest node is `<town>--<mission id>` and its places are its fights' rooms, each its room's middle and reach,
  so the page marks the next as a road's goal. Nothing stands as it opens; its cache stands by the boss's post, shut
  to every other, and opens with its portal home as he falls, but pays nothing and is drawn as no chest: the mission's
  reward is paid at its end, by Kerra ([[Quests]], "Under the Downs"), and Thule's orders are what lies there. A fight
  stands as a living player comes into its room on its storey, its foes taken in turn, its own count and one more for
  every two living players, six at most; as its standing stage falls, its next stands the same way on the main way's
  cells past the room's last (`way_on`, out of sight; else at the room's own spots), each foe on the hunt for the
  nearest living player and coming up the way (below; [[Enemies]], "Up the way"), none while the room's living foes
  leave no room for it; it is cleared as its last stage falls, and its checkpoint moves on to each stage as it stands,
  so its ground is won only then. Its boss alone, with 0.45 more health for each player of the company past the
  first, each player who has been in the run counted once as a Breach counts ([[Enemies]], type 49), by their account
  once the room knows it (one counted by number before it is not counted again), grown as the company grows. In a dig he
  is posted 1 m out from the pit's kerb across it from the chamber's doorway (the one the walk from the way in reaches
  first), in its cold light; he stands turned to the nearest living player on his floor, the one who came onto it, so he
  wakes facing them across the pit on every machine. Each stands as a garrison post holding its ground, which lays its
  checkpoint at its room's doorway as it stands, and never stands again once it falls. A fight cleared is told to every
  player in the run (`Event::Cleared`, its node and place) with every fight cleared before it, all in the way's order,
  so a story waiting on a fight the company passed by catches up; and all of them again, in that order, to each player
  who arrives after (`mission_arrived`). One who comes in while their story still waits at the mouth (its way down, its
  guards) is past it by being in (`Event::WentDown`, each goal at the mouth met whole), so a companion's felled guards
  or a run joined by name never leave their story behind; a story not yet at the mouth walks nothing down here. A clear
  goal is met once, never counted up. The page's layout of it (`{ "mission": <id> }`) carries `mission`: its id, its
  mouth's place, each block's storeys, look and square on the grid of blocks (`squares`, `blockCells` a side), and each
  fight's place, room (number, name, storey), block and foes, the boss's marked, for the dig's dressing to hang on
  (below, "A story mission's dig").
- **A house's mission** ([[The Houses' Quests as Claude Shapes Them]]) is a story mission's run that names its house
  (`house`, its key in `content/gear/factions.json`), its id the key and its number (`stormcallers-1`). Its zone is
  Underbough, a hub town in no patrol, so its run takes its island from the region it stands in. The three houses'
  missions of one number are laid alike (seed, styles, storeys, block: the file is refused otherwise), each dressed in
  its own fights, places, boss and notice. Each is every player's (`live`), a step of its house's quest ([[Quests]],
  "The houses' quests"): the first in the Caverns with the Cells last, the second out in the forest (below, "A house's
  mission out in the forest"), the last in the Halls. Its
  run keeps out a character pledged to another house (`Shut::House`, "Only the Lamplighters go in."); a test room lets
  its tester in. It is begun at the pathway gate, whose choice reads the mission from the quest's step (its `clear`
  goals name the run); its mouth, named for the mission, is laid at the gate as the story's are. A room server opens
  its run by name too (`server/worker.ts`): locally `npm run server` beside `npm run dev`, the page at
  `?room=ws://127.0.0.1:8787&run=node-underbough--stormcallers-1--test-<instance>`. Its dressing wears no house's
  colours yet: what they look like is the owner's to say ([[Open Questions]]).
- **A story mission's run on land** (`land_mission.rs`; [[Mission 2 as Claude Builds It]], "The way there"): a
  mission whose file names a `land` node is laid on that node's own ground as the bake lays it, never under it, begun
  at its town's gate: its fights at the node's places of their names, a mesh baked round each as the run opens, and its
  run's places those places. A fight's foes stand round its middle facing out, on rings 5, 8, 11 and 14 m out, 12
  spots a ring, each on the mesh and 1.5 m clear of the next; its later stages 20 m on toward the next place; its
  checkpoint back toward the last, 26 m at most and within its place's reach (the first's toward the spawn); its boss
  alone at his middle, facing the way in. A fight stands only once those before it in the way's order are cleared and
  a player here walks the quest whose task clears it to that task or past it, or none here walks that quest
  (`story_reached`), so a fight a step of the story waits on, as the Tithe porter's walk, stands only once that step is
  done. The clears, the catching up and the boss's growth with the company are the run's below the ground's. Foes a
  step's alarm stands in the run keep their own post, so a fight standing after them keeps its own. A boss who
  `escapes` is never killed: the blow that would kill him leaves him 1% of his health, his kill is paid once as he
  runs, and the room leaves him be as he runs at 5 m/s for the ship at the node's first mooring, the quay's edge by
  her within 30 m of her middle; aboard, or 8 s on wherever he stands, he is gone and his fight is cleared. The page
  leaves it only by the player's ship: out of it, or the company fallen, back aboard where the ship lies
  ([[Mission 2's Harbour Is Tollhaven, Kerra Comes Back on the Next Visit to Overlook, and Its Harbour Is Left by Ship]]).
- **A house's mission out in the forest** (`forest_mission.rs`; [[The Houses' Quests as Claude Shapes Them]]): a
  mission whose file names a `forest` (a kind of tract of its town's forest, by key) is laid on one block of that
  forest, laid from that kind and the mission's seed ([[Explore's Forest]], "Laid each week"), the same every week and
  for every house: the houses' second missions on a stand of great trees from seed 5. It lays no dungeon and names no
  land and no style. Its fights stand at their places along the block's trail, at 30, 50 and 70 in a hundred of its
  length, its boss's at 93, each place 16 m round; a player arrives at the block's arrival facing along the trail. It
  is run as a run on land is (above): a mesh round each place, its foes on the rings round its middle, each fight
  standing once those before it are cleared. The block holds the run's foes alone: no dead, no bands, no nodes, no
  waves and no dungeon's door. A room server opens its run by name, from no file (`server/worker.ts`). The room module
  lays the block for the page by the mission's id (`room_mission_tract`, `room_mission_heights`,
  `crates/room-wasm/src/forest_mission_door.rs`), its places among it; the page draws it as a block of the forest is
  drawn and predicts on its ground (`client/src/game/explore/forestMission.ts`), and the compass and the tracker point
  at the run's marks as in a run under ground. The page leaves it under the town's gate, as a run under ground.
- **Saltfang's hollow wall** (`saltfang.rs`; its quest in [[Quests]], "Atheric quests"). The Saltworm Warrens' run at
  Elite, and no other run or tier, stands a wall a worm bored hollow on a wall face its layout already has:
  `Dungeon::hollow_wall` draws it on the lane `hollow:<seed>` from the rock-backed sides of a room a walk reaches off
  the main way (any such room but the way in's and the end where none is off it), never in the hidden vault, an alcove,
  a great space's floor, an arena or a chamber, nor the exit door, the return portal, a stone's side, a side with a
  torch or a cell a prop, a fixture, a landmark, a solid or a collapse stands in, so it is the same every run and the
  layout is the pinned one. Nothing marks it: it is an Enforcer the room keeps still, with health past any tick's blows
  and made whole each tick, dropping nothing, held by no lock and its blows counting for neither the fight's heat nor an
  Art's charge, under the name `Worm-Bored Wall`, standing a body's width off the face and turned into the room. Struck
  by a swing, it booms a low knock on the page. One player's swings landing on it in a row with twin daggers, from level
  22, count as rows of swings are counted (`PerkCounts::in_row`): a swing landing elsewhere or with another weapon
  breaks the row, one parried or dodged ends it, a sweep striking it beside another foe keeps it. At 30 it gives way:
  its foe is gone and the wall stands open as a mouth (`Room::hollow`, sent on the snapshot as its foot, facing and 1
  only once open, so no page knows where it stands before). The page then draws it broken open there (`hollowMesh.ts`):
  a dark bore in soot over the wall's face, ragged at its rim, broken stones of the wall's own rock round it and rubble
  across the floor before it; marks it with the glass; and E within reach of it enters the Worm's Throat.
- **The Worm's Throat** (`saltfang.rs`). A run of its own behind the wall, `node-saltworm-warrens--worms-throat--run-
  <instance>` by its Warrens run's own instance, opened at Elite alone from `{ "dungeon": { "throat": <place> } }`.
  Its host lets a character in only once that Warrens run's room says its wall has given way and the character's
  account is of its company, one the run has kept, each account once, so a Throat lost is not tried again through that
  wall (`hollow.ts` asks `Room::hollow_lets` over the rooms' word the
  Breach uses, of that room only while it is open), and lets an account it let in once in again for the Throat's life,
  as its Warrens room may close once its company is all inside; it refuses any other with "The wall stands whole:
  there is no way through it.". It is come into from that run alone, out again the way that run is left; a company
  member's Throat is joined from the Roster as a dungeon run is (`nodeOfRoom` reads it), but its gate lets in only one
  of that Warrens run's company. Its way is laid as a mission's is,
  `Dungeon::forge_linear` on the lane `throat:<place>`, three blocks of the Mines of a storey each, its rooms named the
  Old Bore and its last the Den; its foes stand at the week's Elite level and drop nothing, and it is gated as the
  week's Elite Dungeon is. What a hit breaks in it, its pots, its alcoves' walls, its rubble and what comes down, is
  laid and known as in every dungeon (`Breakables::of_dungeon`). Its clock begins with its first player it plays (a
  joiner its host has yet to let in starts nothing) and runs six minutes whatever happens, sent as an Elite Dungeon's
  Fury's countdown with no seals (none once the worm falls), which the page's banner reads as m:ss, red in its last
  minute. Every 25 seconds a wave of the Warrens' own foe table comes down it, one for each living player (two to four),
  standing seven cells of its way ahead of the foremost player (behind them in the den) and hunting the nearest; no more
  than ten of them stand at once. The Old Saltworm stands in the den, the end room, as a living player comes into it
  ([[Enemies]], type 54), as a post of its own so the cache by it opens with its portal home as it falls, paying
  nothing. Downed before the clock runs out, Saltfang lies at its jaw for each player there who has not had it, from
  level 22: taken, left lying or left behind, the quest is finished and Saltfang kept (`Dropped::Quest`,
  `finish_quest`). The clock run out, the run is lost: every player in it, and any who comes after, is told Wiped and
  sent back to the Warrens, nothing more stands, and a new Warrens run stands its wall again.

- **An Elite Dungeon's room** lays its dungeon from its place (`elite_laid`: the seed `elite:<place>` and the style
  `gear::activities` names) in four or five blocks with its seals' arenas (`forge_elite`), its Boss alone on the end
  post. The week's two hold every foe
  at their own level whatever difficulty the host sets after (`at_seas`).
- **Its world is the dungeon's frame**: x east and y south from the north-west corner, the top storey's floor at 0 m.
  Every point its snapshots, its cache and its spawn name is in it, its z absolute: the end foe, the bands, the cache
  and its Vestige, the checkpoints, the chests, the seals' pieces, pads and doorways and the Court's anchors stand on
  their own room's storey. Its section is the dungeon's rectangle, its one spawn the
  arrival, where a body joins, facing into the room.
- **Checkpoints** ([[Revives]]): each room whose band stands lays one, and an Elite Dungeon one at each seal's room and
  one at the Court, each at the doorway cell the walk from the way in enters its room by, facing in. One is won as its
  band falls, its seal breaks or the Court's Boss wakes (with no seal, once a living player has stood in the Court with
  it); a player who respawns stands at the one won farthest along (`checkpoint`): by the step of the main way a walk to
  its ground leaves the main way at, its steps off the main way after it breaking ties (`progress`), so a room down a
  long side way never outranks a great space crossed after it; the Court's always last; before any at the arrival, and
  every player is told "Checkpoint reached" as it moves on. In a run a band whose fall won its room's checkpoint does
  not stand again while anyone is in the room; in a shared dungeon it stands again as any group does, and the checkpoint
  falls back to the one won before it. A great space lays one at each of its two landings, facing into the space at the
  way in and out of it at the way out, won once a living player stands on the ground within half a cell of it
  (`Won::Landing`), so a missed leap costs the space, not the run. A band standing again, in a shared dungeon or at an
  Abyss wipe, gives up every landing won farther along than its room's checkpoint (`give_up_landings`), so no fallen
  player stands past a band that stands again before them.
- **A fall over a great space** of 6 m or more kills, as in Overlook: each space's block, inside its rim, is a fall
  zone of the section (`fall_zones`, [[Reach]]); the room judges it, and the page stands on the ledges as the room
  does.
- **What a body stands on** (`DungeonGround`): the dungeon's own ground, not [[Movement]]'s blocks. Under feet at z
  (`height_under`) it is the highest span floor or flight's slope at or below a step (0.5 m) over them, or a solid's
  top where the solid's bottom is; with none, a wall 10 m over the feet's storey. So a body walks down a flight and up
  again without a jump, and walks off a Void's edge and falls to the floor under it. The feet's storey is that of the
  room or corridor span holding them, so a body leaping high in a tall lower room keeps to it; on a flight, in the
  air or in rock, the storey whose floor lies nearest them (`storey_of_feet`). A move is walled where it crosses that
  storey's rock, where it ends in a column with no span holding the feet (its floor within a step of them and its
  ceiling 1 m or more over them; under the
  deepest storey's floor and over the top storey's ceiling nothing bounds a span),
  or where it ends nearer than a body's half-width (0.35 m) to that storey's rock or a solid standing on it and nearer
  than it began: a body slides along a wall, steps away from one, and never stands in its face. A flight's cell is rock
  to a body but on its own flight or on the landing at its end on that storey, as the page draws it (`open_from`), so a
  body beside a flight, past its foot or before its head stands its half-width off its side. Inside a solid, as a shove
  might leave it, its nearness is less than nothing by its depth, so it walks out and never deeper; its feet, lifted to
  the solid's top, are held as on the floor under it, so a solid near a lower room's ceiling never holds it in. Movement
  climbs blocks, never a ground's walls, so no solid is climbed; an Elite Dungeon's Ascents' pads are its room's blocks,
  and are climbed, their tops kept under the ceiling. Each cell keeps the solids
  within a half-width of it, so a move looks at a few. The browser predicts on the same ground (`fighter_dungeon`).
- **What a line meets** (`line_walled`): rock at any height of its storey (each end's, as feet there are held, so a
  line high in a tall lower room meets that room's rock), rock or a slab between storeys wherever
  the line leaves the spans of a column it crosses, and a jamb, a pillar or a prop where the line passes between its
  bottom and its top, as a block meets a line; a line looks only at the solids by the cells it crosses. A foe's eyes, a
  soft lock, a blow, a telegraphed shape, a charge's lane and a shooter's cover are stopped by them and see over a
  low coffin or table. A noise through them carries half as loud and half as far. A kill's drop thrown across a wall
  or a tall solid rests where its foe fell; one thrown onto a low solid rests on its top, unless it would lie so deep
  in it (a lake, a dais, a pool) that no body standing off it reaches it, when it too rests where its foe fell. A
  shot stops where it first
  enters rock, a slab, the grid's edge or a solid (`wall_entry`), however far it flies in a tick, passes over a solid
  lower than itself, and falls onto the floor or slope under it alone (`floor_under`).
- **Its navmesh** is baked over the whole dungeon in cells of 0.4 m, on each column's lowest span (a flight's slope
  where it is one, rock a wall 10 m over the top storey) with the rock between each span and the one over it as a
  block with a bottom (`slabs`), and over a column's top span, unless it is the top storey's floor open as a line
  sees it, rock from its ceiling to 10 m over the top storey, as a rock column stands, so the firing spots of the top
  storey see no lane over a lower room; every solid on its own floor as its colliders, each a body's height at least
  over that floor, since the ground walls a solid however low, and an Ascent's pads with them, and kept to the floor
  joined to the arrival or to a great space's way out ([[Navmesh]]), so the rock's flat tops are left out and no foe
  crosses a space. It lays no links: no foe paths up a solid's
  or a pad's side or off its top.
- **Its garrison** ([[Enemies]]): the end foe (the Reeve, a Miniboss, or an Elite Dungeon's Boss, held back until its
  seals are broken: "Encounters") alone on the end room's cell nearest its middle; a band of
  two to four in each other room past the way in's, one foe for each ten of its cells (`posts_for`), on its free cells
  nearest its middle, its quiet cells first, round its props. When the bands and the Reeve would pass the room's 24
  foes (never in the hidden vault, which its walls keep shut), the rooms of the main way stand theirs first, the most
  that fit spread evenly along it; then each vault while foes remain, so a vault is guarded; then the other rooms, the
  most that fit spread evenly along the walk.
- **The cache** stands 1.6 m from the end foe's post, facing it, the first of the eight ways round it, north first,
  that is open floor with nothing between where the whole chest the page draws keeps clear: 0.9 m wide and reaching
  0.82 m behind its front with its lid thrown open, it keeps off rock and every solid, and out of the portal's cell
  from its wall to its middle within 1.3 m of the arch's middle. Where no way fits, it stands at the post itself, so
  every dungeon has its cache, facing the first way with open floor 0.8 m off and nothing between. Shut while the
  end foe stands; when it falls the cache opens and pays every player then in the room a dungeon's clear ([[Gear]],
  "A clear"): its XP and Aurem, an item, and 35 times in 100 a Vestige thrown 0.8 m before it, or on the post where
  no way has such floor (`pay_cache`); and, where the run's first clear in its period pays, a Vestige kept at once in
  their carried ten, else their vault, else sent to their mail (`pay_clear`). Once a run for each account, as the
  run counts toward the triumphs, a run won at Abyss gives 1 in 4 one of the Abyss's unique pieces of furniture not
  yet found, and an Elite Dungeon won at another tier 1 in 8 one of the Elite Dungeons' (`count_run`; [[Decorating]],
  "Where a unique piece is found"). It shuts when the end foe stands again. Each snapshot carries it.
- **Its chests and containers** ([[Patrols and Dungeons Hold Chests, and Their Containers May Be Searched]]; Claude's
  calls in [[Chests and Searchable Containers as Claude Builds Them]]): every dungeon's room, whatever runs it, lays
  the places a chest may stand (`of_dungeon`): against each rock wall of each cell of every room past the way in's but
  the end, and never an Elite Dungeon's seal's room, its back 0.5 m off the wall and facing into the room, its box
  (0.9 by 0.5 m) clear of rock and every solid; none on a doorway's cell (but a room's only cell), the way in's or the
  portal's, one holding a prop, a fixture or a landmark, or under a torch (`against_walls`). It stands a chest for each
  storey of each block (`dungeon_chests`), each in a room of its own, the dead ends its generator names first
  (`chest_rooms`) and then rooms drawn on the room's loot seed, and where rooms run short a room holds a second, two
  cells from every other; a vault's chest in each of its generator's vaults (no seal's room is a vault), against the
  wall its furnishing kept clear (`stand_vault`), and no plain chest there; the hidden vault's chest is the best a
  dungeon holds, refused and sent to no page while every wall of its room stands, as is any container searchable in it.
  Each draw rolls on a lane of its own, wider than the most chests a dungeon stands. A dungeon's chest pays more than a
  patrol's and a vault's the most; each holds the island's resource one time in ten, a dungeon's chest and a vault's
  less of it than a patrol's ([[Gear]], "A find";
  [[A Character Carries 999 of Each Material, and Dungeons Give Half the Island's Resource]]). Each player's gear counts
  the chests they have opened of all it stands, and the screen names them under the place's name ("Chests 2 of 5"). It
  makes one of its props of the holding families in four searchable, 16 at most, none in a seal's room nor one that rock
  and solids leave no body room to stand beside. All are drawn again as the cache shuts, when the end foe stands again,
  never at an Abyss wipe. Each player opens each once, as a patrol's ([[Server]], "Chests and containers").
- **The hidden vault's walls** (`breakables.rs`): solids of the room's ground after the Forge's boxes, so a body, a
  shot and a look stop at them, and the navmesh is baked with them standing. Any player's hit breaks one: a swing
  whose stroke reaches its face nearest them, a shot stopping within 0.15 m of it, and each Art that strikes (an orb
  that touches it, spent on it; Arc Lash's cone, a crack of the Shadow Lashes, the Dawnflare's path and Dusk Daggers'
  ring that reach it);
  a foe's blow never does. One broken drops out of the ground, every player is told (`Broke`), and the snapshot
  carries what is broken, a bit each (`broken`). They stand again as the chests are drawn again, never at an Abyss
  wipe, a wall waiting while a living player stands in its box or in the vault. Opening the vault's chest pays the
  hidden vault's grade ([[Gear]], "A find") and the next chapter of "What the Walls Kept" ([[Lore]]), and always one of
  the hidden vaults' unique pieces of furniture not yet found while any is left ([[Decorating]], "Where a unique piece
  is found").
- **What smashes** (`models::wooden`; [[More Things Break, Inside and Outside the Dungeons, as in Zelda and Diablo]]):
  every piece of timber furniture whatever its size (`models::WOODEN`: benches, chairs, thrones, lecterns, beds, tables,
  counters, cabinets, cupboards, wardrobes, dressers, shelves, racks, crates, troughs, ladders, beams and posts), never
  one of stone, bone or iron, but in an Elite Dungeon's seals' rooms and its end room and but a piece candles burn on,
  are breakables after the walls. Any player's hit smashes one as it breaks a wall, and every player's gear is sent
  again; one searchable pays its search to whoever smashed it, once, and is searchable to no one while it lies smashed,
  keeping its number if it is drawn again (`Breakables::lies_smashed`); one smash in five turns up a search's Aurem, an
  Ammo box, a healing drink or now and then a Minor's Vestige ([[Gear]], "A find"). They stand again with the walls.
- **Its pots, urns and barrels** (`dungeon_pots.rs`): two or three in a cluster in every free corner of a room
  ([[More Breakables Stand in the Dungeons]]), clear of the first place a chest may stand in it, never on a doorway's,
  the way in's, the portal's or the main way's cell nor in the way in's, the end's, a seal's or a vault's room or on a
  great space's floor: clay in the crypts, sanctums and barrows, barrels in the mines, a mix in the rest; and in each
  secret alcove, a cluster in the
  corner of its back wall. They break as the wooden pieces do, after them on the wire.
- **The alcoves' walls and the rubble** (`dungeon_ground.rs`): solids of the ground as the hidden vault's walls are, so
  the navmesh is baked with them standing, and after the pots on the wire, so the pots' bits keep their numbers. Any
  player's hit breaks one as it breaks a hidden wall; an alcove's stands again as the hidden vault's do, waiting while a
  living player stands in the alcove, and the rubble while a living body stands in its cell. An Art breaks one only
  along a clear line (`clear_line`, as a swing's) from chest height over where it acts to the point a swing would aim
  at, so none breaks behind rock; a pot, a wooden piece and the hidden vault's walls need none.
- **What comes down** (`dungeon_collapses.rs`), after the rubble on the wire: a pillar's own solid, or a leaning wall's
  or a scaffold's box, stands in the ground while it does; a chandelier hangs clear of every body, out of a swing's and
  an Art's reach (`break_near` passes it by, by its kind), and a shot, a ball or a bolt brings it down, stopped where
  it meets the ring. Any player's hit that reaches one, an Art's along a clear line as the rubble's, brings it down:
  every foe standing on its crushed floor is killed by that player, judged as a spell's blow, its spoils as any kill's,
  but a Miniboss, a Boss or the room's end foe, which loses exactly a quarter of its whole health, no status of its own
  or of its crusher's weighing it and no crit; every wooden piece, pot and barrel there is smashed by them; no player
  is ever harmed. It stands again with the walls, waiting while a living body stands in its box or on the floor it
  crushed.
- **A Crossing's levers, wheel and flood** (`dungeon_crossings.rs`), after what comes down on the wire, each naming its
  space: each drawbridge's levers in the order its sections are crossed, each flood's wheel and then the flood itself;
  none a solid, and each still standing to be seen once worked. Any player's hit that would break a wall throws a lever
  or turns a wheel, a shot stopping at either; a foe's never does, and no hit reaches a flood. A lever thrown lays its
  section in the ground at once; a wheel turned raises its flood 12 s on, and the flood risen lays every float. Every
  player is told each (`Broke`), and the snapshot carries each in its bit. They stand again with the walls and the
  chests, taking their sections and floats with them, never while a player, fallen or not, or a living foe stands over
  the space inside its rim; drawing the chests again sinks a flood still rising, so a wheel stands again only over sunk
  water. An Abyss wipe keeps them as they stand. The navmesh is baked with a Crossing shut, so no foe crosses one.
- **A Chasm's platform** (`dungeon_platforms.rs`): a living or lying body standing on its top is carried by it
  before its own step, by as far as it moved between the tick the player's input before was stepped at and this one's
  (`platform_tick`), then steps on a course holding the platform where it stands at this tick; a wall stops a carried
  body as it stops a step, and a jump keeps only the body's own velocity, never the platform's. The room reckons each
  input's tick as the page stepped it (`Riding`): the tick it says it last heard, one more for each input sent since
  that said the same, kept within the view's lag behind the clock and the slack ahead of it; a tick stepped with no
  input carries nothing. Shots fly among the platforms where the clock stands them, a player's ball among them where
  its input's tick does.
- **The entrances**: a patrol's room lays its six dungeons' entrances as it starts ([[Server]], "A patrol"), from
  the node's id, beside its ways and never on them
  ([[The Landing Zones' Map Is the Held Map, and No Dungeon Stands on a Road]]), apart from where bodies land and what
  stands at its spots. Each is one of its style's entrances that its dungeon's seed
  draws (`model_of`): a mound with a door, 43601 or 43602, for a built dungeon, and a cave mouth, 43603 or 43604, for
  the Caverns and the Mines. An Elite Dungeon's node keeps its open-air approach and lays one entrance, to the
  dungeon `elite_laid` lays, drawn from its id as a patrol's are (`lay_elite_entrance`). A patrol lays no mission's
  mouth: each is laid at its town's Pathway Gate ([[Explore Hubs]], "The Pathway Gate's choice"). Our six entrance
  models keep their numbers on the wire (0 to 5), each raised over its ground by its own height:

| Model | What it is | Raised (m) |
|---|---|---|
| 42000 | a boulder, on the wire only, never drawn | 2.5 |
| 42001 | a great tree, on the wire only, never drawn | 4.8 |
| 43601 | a mound with a door, a built dungeon's | 0.775 |
| 43602 | a mound with a door, a built dungeon's | 0.475 |
| 43603 | a cave mouth, the caverns' and the mines' | 1.2 |
| 43604 | a cave mouth, the caverns' and the mines' | 1.225 |

  Its yaw turns the model's +z as a town building's does, so its door (the forged props' `doors` quad) faces the way it
  stands beside, else the ring's middle. Every player of the patrol's room is sent them in their gear. A player joins
  the patrol's room 1.5 m before an entrance's door, facing away from it, by `?entrance=<number>` on its address, or in
  a page playing alone by the room's `room_join_at`.

## Encounters

Every Elite Dungeon run, at Normal, as the week's two and from both playlists, is more than a run of fights: seals to
break before its Boss stands, and a Court round the Boss
([[Matchmade Dungeons Gain Encounters, Puzzles, Climbs and Raid Mechanics]]; Claude's calls in
[[The Playlist and Its Dungeons as Claude Shapes Them]], "Encounters"). A room lays them where its end foe is a Boss
(`laid_dungeon`); no patrol's or sea island's dungeon has any.

- **The plan** (`plan_encounters`) is laid from the dungeon alone, so the room and the page lay the same: its draws on
  a lane of its own, named for the dungeon's cells, its way in and its portal (`encounters:<hash>:<way in>:<portal>`),
  its maths + - * / and comparisons. A dungeon of four blocks holds two seals and one of five three, one in each of its
  arenas ("Seal arenas", above), never two of a kind: the kinds in an order drawn once, each arena along the walk takes
  the first kind left that fits it, and the walk's first room past the way in's never an Ascent, so the way in is not
  straight into a climb. Every one of the 18 lays its full count; a test holds nine or more to an Ascent and five or
  more to a Holdfast.
- **Where pieces stand.** A piece stands on a spot of its room: a cell's middle or one of its four quarters' (0.8 m
  each way toward a corner), never on the way in's or the portal's cell, nor a doorway's (but an anchor), each 0.9 m
  from every solid and 1.4 m from every prop's and fixture's middle, so no brazier or candle stands on a piece. Only the
  solids, props and fixtures of its room's storey count, for a piece, a plate's line of sight and an Ascent's pads and
  leaps alike: another storey's stand over or under its floor. Runes stand 2 m apart at the least, plates 6.4 m (two
  cells).
- **Counted by the living in the room.** Every seal counts the living players standing in its room's cells: one down
  or away is not counted, for plates, waves or the stone.
- **The Litany** (a puzzle): four to six runes, drawn, on the floor of a room three cells or more each way
  (`LITANY_ROOM_CELLS`), so its foes are fought off the runes. While it runs they show in turn, each a second,
  then a two second pause, and again, the show going on past the runes already lit, which show lit. A step is a living
  player's body on the ground within 0.9 m of a rune (a dodge or a jump across one is none). The next rune in order
  lights; a lit one stepped again is ignored; any rune further on is wrong: it shows red for a second, every rune goes
  dark, the show starts again two seconds on, two of the dungeon's foes stand at its doorways (`RuneWrong`), and no step
  counts until the show starts again. After the first rune each next is stepped within 3 s, or every rune goes dark
  with no foes. It never harms anyone itself. Every rune lit breaks it.
- **The Weighing** (split up): three plates as far apart as the room allows among the spots in plain view from the
  doorway its room is entered by (the one nearest the way in on the walk: no solid on the line from that doorway's
  middle, a body's width and a hand wide) and ahead of a body coming in by it, within about 70 degrees either side of
  the way in from the open cell before it (`PLATES_AHEAD`, a cosine of 0.35), so the puzzle is seen on coming in; or the
  two farthest while fewer than three living players stand in its room. A plate stood on by a living player within 1 m
  stays held 3 s after the last steps off, and for a lone player the walk between its two plates besides
  (`plate_linger`), so a lone player walking, not only sprinting, can hold both. It is held each tick every plate in
  play is, and broken once held 20 s in all; a wave comes at its doorways 3 s after it starts, then every 12 s.
- **The Ascent** (a climb): four to eight pads, each 1.6 m square. The first stands on a cell beside the doorway a
  company comes in by, reaching back to that doorway's cell, 1.6 m high, mantled from the dry doorway. Each next stands
  a leap from the one before, 4.4 m to 5.2 m edge to edge along the line between their middles, through open air (no
  solid, and no cell but the room's own, within a body's width and a hand of that line, as the dungeon's solids and
  rock are walls to a body however high it leaps: no leap crosses a cave's bitten corner), and every two pads stand
  4.4 m apart edge to edge at the least: a run off the edge falls short and only a running jump crosses. Each rises
  0.4 m over the one before, at most to the room's lowest ceiling less a body's height and 0.6 m (a jump's rise and a
  margin), the last 0.3 m; every pad after the first stands 1.9 m or more, over a mantle's reach (1.8 m) from the floor,
  so a room whose ceiling is under 4.3 m lays none (ceilings come in 0.4 m steps, so 4.4 m at the least). The pads'
  middles are searched on a 0.8 m grid over the room's cells but its doorways', torches', the way in's and the portal's,
  clear of every solid, the longest run kept. Its pads are blocks a body stands on, jumps between and climbs
  ([[Movement]]), and walls on the navmesh. Its floor (its room's cells but its doorways') is foul water while the seal
  holds: while it runs, once a second it takes 12% of their health from every living player standing on it (`Drowned`,
  told to that player). Every living player in its room standing on the seal stone, on the top pad's middle, together
  for 2 s in all breaks it. Every Ascent of the 18 is proven: a body run by the movement crate from the doorway, taking
  its run at each leap from the far side of its pad and jumping at the edge, reaches the stone without touching the foul
  floor; and from each pad the next is reached by a running jump and never by a run with no jump without touching the
  floor.
- **The Holdfast** (a defence), only in a room five cells or more each way (16 m, `HOLDFAST_ROOM_CELLS`;
  [[The Holdfast Stands Only in a Larger Room, With a Larger Ring and Fewer Elites]]): a relic over
  the spot nearest its room's middle whose ring, 5 m round, lies whole on the room's floor (no cell it reaches is rock,
  a corridor or another room: `ring_whole`), every doorway's middle a metre or more past it, so its waves come in
  outside the ring and a company has floor to fight on round it. It is held each tick a living player stands in the
  ring, and broken once held 45 s in all. A wave comes at its doorways 2 s after it starts, then every 12 s. Each living
  foe in the ring drains a twentieth of the relic a second, and while none stands in it the relic regains a fortieth a
  second, to whole; a drained relic halves what was held and stands whole again (`RelicDrained`).
- **Seals' rules** (`seals.rs`): a seal waits until a living player stands in its room and no living foe of the
  garrison does (a wave's foes do not hold it), then runs until broken (`SealBroken`, told to every player with how
  many are broken). A wave is one of the dungeon's own Majors for each living player in its room, two to four, drawn
  from its garrison's table at its foes' levels, never its Elites, which stand in its garrison alone; standing at the
  room's doorways 4 m or more from every piece of its seal (`WAVE_OFF_PIECES_M`; where none is, the farthest) and
  hunting the nearest living player on its storey (one on another is never near, `seals::near`). A seal's waves, a
  wrong rune's foes among them, stand no more while two for each living player in its room live, four at the fewest
  and eight at the most (`wave_living_most`), nor past the room's most foes; a wave so refused is tried again a
  second on (`WAVE_RETRY_TICKS`), not given up till the next.
- **Spoilless.** Every foe an encounter stands (its waves, a wrong rune's, a ward's) drops nothing when killed, as a
  defence tried again stands foes that drop nothing (`quests.spoilless`): kills there pay their experience, and the
  seal's breaking and the cache stay the reward. An unfinished seal's waves keep coming, so they could otherwise be
  farmed.
- **The Court** (`court.rs`). The Boss is held back off its post, its post never counted cleared, until every seal is
  broken; then it stands (`BossWoke`), and its health is made a match for the living players then, half again for each
  beyond the first, as a public event's great foes are (`toughen`). At two thirds of its health, and again at one
  third, a blow that would take it to that share or past is held there and the Boss is warded (`WardRaised`): a wave of
  the dungeon's Majors for each living player, two to four, comes in at the end room's doorways 4 m or more from every
  anchor (the farthest where none is), and another 15 s on while the ward still stands, the Court's waves kept as a
  seal's are, two for each living player, four to eight, and one refused tried again a second on (`WaveOf::Court`).
  While warded the Boss runs back to its post, by the navmesh from off its floor (a flight or another storey), and
  stands there (`hold_ward`), striking where it stands, and every 8 s from the ward rising it slams: a ring 4 m round it
  shown 2 s, then 30% of their health from every living player inside it (`BossSlammed`). Its three anchors stand in the
  end room 2.4 m or more from its post, each the spot farthest from the post and those taken before. A living player
  within 1 m of an anchor fills it; each filled for 3 s, the ward breaks (`WardBroken`). With three or more living
  players, an anchor left empties 6 s after its last player leaves unless all three are filled; with one or two it keeps
  what it holds. A fallen Boss never stands again in its run, though the other posts do, so its Court is fought once a
  run (`stands_again`).
- **The Reckoning.** From the first ward broken, while the Boss stands, every 40 s: a ring of light 2.5 m wide at one
  anchor, in turn, shown 10 s, then 70% of their health from every living player it reaches outside it (one on
  another storey, however close across, is outside), a blow from
  the Boss (`ReckoningLanded`). It reaches the end room and every corridor its doorways open onto and the rooms those
  reach, as far as the next room's doorway (`reckoning_reach`); a player farther off, as one standing again at the way
  in, is not reached.
- **Fury.** Its clock starts when a living player first stands in the end room after the Boss wakes, not as it wakes,
  so the walk from the last seal costs nothing. From 8 minutes on, every foe's blow on a player weighs a tenth more, one
  more tenth every 30 s, to three times (`modded_blow`). It ends with the Boss.
- **Harm** from the foul floor, the slam and the Reckoning is settled as a foe's blow is (`settle`), unguarded and
  undodged: shields, deaths, revives and the plates' displays treat it as any harm.
- **A wipe at Abyss** keeps every broken seal; the rest wait again, every wave is gone before the posts stand again
  (any dungeon's, as a wave never stands again), and the Court starts over, its Boss held back again unless every seal
  is broken. Leaving and coming back keeps everything: it is the room's.
- **The Court's darkness.** At Elite and Abyss, while the Boss stands, the Court's cells are a darkness zone
  ([[Revives]]): no one fallen there respawns by their own ask, and only an ally stands them up; one fallen outside it
  may. At Normal the Court is no darkness zone, and its fallen respawn by their own ask at its checkpoint. A company all
  down in the dark at Elite falls back to the Court's checkpoint once the last of them has lain four seconds, every
  player whole at its door: its waves are gone, its ward, anchors and Fury begin again, and its Boss stands again
  whole and awake; every seal stays broken.
- **On the wire.** Each snapshot carries the encounters whole (`EncounterSeen`, about 240 bytes): each seal's kind,
  state, progress, its pieces' marks (a Litany's runes dark, showing, lit or wrong; a Weighing's plates in play and a
  Holdfast's ring stood on; an Ascent's players on its stone and the living in its room) and its relic's strength;
  whether the Boss woke and its number; the ward up and those broken; each anchor's progress; the ticks until a
  Reckoning lands and its anchor; Fury's step; the ticks until Fury begins in its last count; and the ticks until the
  slam lands. Where the pieces stand comes once with the layout (`room_dungeon`'s `encounters`, with the slam's
  reach). The 18 Elite Dungeons' layouts, their encounters with them, are written natively for the page's test, which
  lays them through WebAssembly and compares them field by field.

## In the Game

The page reads a dungeon from the room module's own `room_dungeon` by one ask (`askLayout`, a `DungeonAsk`: a
patrol's by its number, `askDungeon`; an Elite Dungeon by its place, named as it is; or a seed and a style) and
plays it as [[Game]] says ("A dungeon"). A module older than the landmarks answers no landmarks or glows, and is read
as standing none (`readDungeon`).

- **The ways in** (`dungeonTrips`): a patrol's dungeon from its entrance, its shared room at Normal and a run above it,
  the company's where a member is in one; an Elite Dungeon from its node's entrance, as the week's run where it is the
  week's at the node's tier (the week by the rooms' clock, `roomNow`), else its run at Normal; and a sea island's from
  its door on the island, by its name at the island's tier, laid and named by its seed and style as every dungeon is
  (`named`), left back to the sea. A mission's mouth (numbered past a patrol's six, `missionAt`), begun at its town's
  Pathway Gate, opens no card: it goes into the company's run of the mission or a new one,
  `node-<town>--<mission id>--run-<instance>`, at Normal, laid by `{ "mission": <id> }`, and out to the town at Normal
  under the gate's arch; a member's run is joined by its name.

- **Its look** (`dungeonMesh`) is a port of DFO's Forge mesh for one floor, in the dungeon's own frame: floors,
  ceilings, walls with trim at foot (0.4 m) and head (0.3 m), walls up from a lower ceiling, doorways' frames whose
  jambs are the layout's `boxes`, trimmed pillars, torches' brackets, the exit door and the return portal, an arch of
  the end room's trim round a face shown dark while it is shut and glowing while it is open. Over a doorway between
  two caves the edge over its frame is closed up to the rock (`frameTops`), so no gap shows under the roof. Each cell
  wears its look (`cellLooks`): the style of its floor of the dungeon, with that style's two sets of pictures by role.
  A room whose number leaves 2 over three wears the second set, any other room and every corridor the main one: record
  0 for a wall (1 in a room whose number is odd), 2 the floor, 3 the ceiling and 4 the trim. Their UVs run in world
  metres, one picture to 3.2 m.
- **Its storeys** (`dungeonStoreyPlanes.ts`): each storey is cut out as a one-storey dungeon of its own, z from its
  floor: its plane of cells, and the torches, fixtures, glows, props, pillars, doorways and their jambs, solids,
  landmarks (by their first solid's bottom) and seals standing on it, each by the storey whose floor lies at or
  under its height (`storeyUnder`). The mesh, the kits, the props, the fixtures and the encounters' pieces draw each
  storey as they draw a one-storey dungeon, into the one mesh raised to its floor, so every storey stands at its own
  floor and the map inks them all from the same buffers. A wall stands where a cell meets rock on its own storey only,
  so nothing is drawn where two storeys' rock meets; a flight's cell is rock from every cell but its landing.
- **Its flights** (`dungeonFlights.ts`): 40 treads in the floor's picture, each 0.32 m deep, its top on the slope the
  rules walk at its middle (so a body's feet stand at most 0.1 m off a step), and their risers in the trim, half a
  riser at the head and the foot; the flight's side walls over each tread, a trim band 0.4 m high at their foot
  following the steps; its ceiling 3.2 m over the slope, sloped with it, a cell at a time; and at its head and its
  foot an arch on the landing's side, as a doorway is framed: posts 0.3 m wide at the walls and a lintel from 2.9 m to
  3.2 m, 0.18 m proud. Each style's `stair.head` stands for the arch and its `stair.side` (a course along each side
  wall of each of the flight's cells, sheared to the slope) for the trim band, where its pack has them
  (`dungeonStoreyKits.ts`).
- **Open air and galleries** (`dungeonJoins.ts`): a hall under open air keeps its floor but no ceiling; the open
  air's own ceiling stands over it at its storey. The hall's walls go on up past the storey over it to that ceiling
  where rock stands beside it on both storeys, up to the gallery's floor where a gallery stands over the rock, and
  from the next room's ceiling up to the gallery's floor (the floor's edge) or to the open air's ceiling where a room
  stands beside it below and rock above. A gallery's edge over the open air takes a balustrade on the gallery's floor,
  1 m high and 0.25 m deep (`BALUSTRADE`): a plinth, seven balusters and a rail in its trim, or its style's
  `balustrade` where the pack has it. Where the gallery's ceiling is lower than the open air's, a wall closes the step.
  Open air stacked over open air, as a great space's is, is drawn as one: its ceiling stands once, at the highest
  storey of open air over the hall, and each side closes storey by storey from the hall's floor to it, rock runs drawn
  as one wall, a gallery or a landing breaking it at its floor and the wall going on from its ceiling, so no slab
  crosses the air. A space's landings take no balustrade.
- **A great space's ledges** (`ledgesMesh`): each on the storey whose floor lies at or under its bottom, as dressed
  stone in its floor room's set: its top in the floor's picture, its sides in the wall's with a trim band 0.08 m high
  round its top, its underside in the wall's. The page's course takes them (`courseOf`), so a body stands, leaps and
  hangs on them as the room's does, and a column's spans run up through the open air as the rules' do (`spansAt`).
- **A great space's structures and sights** (`dungeonGrandeur.ts`, `dungeonColossi.ts`, `dungeonVistas.ts`,
  `dungeonShapes.ts`), drawn from the layout's `sights` in its floor room's set. A Chasm's stones are a broken bridge's
  deck: on each stone but the landings', stubs of a parapet 0.22 m thick and 0.22 to 0.48 m tall along its sides, and
  four teeth of broken stone hanging from its ends. Each pier is banded, a trim course 0.35 m tall every 4.8 m with the
  wall recessed 0.06 m between, on a plinth and a flared foot, a capital flaring under its stone, and from its head
  the broken stub of an arch springing 2.2 m under the stone toward each neighbour, its broken face raw. A Descent's
  ledges are landings carved out of the wall: two corbels under each along every wall it stands against (none that
  would reach the floor or another ledge), and great steps cut in the wall, 0.45 m proud, across each gap down to the
  next landing along the same wall; the steps and the parapets are drawn only. A great brazier is a stone plinth, an
  iron column and a wide iron bowl heaped with coals, its fire's flame 1.5 m tall over them. Each colossus is drawn in
  its figure's shapes (tapers, lathed rounds and pyramids, in the trim's picture, its sword, chain and engine's frame in
  iron, its torc and crown in gold), each part's shapes kept inside that part's box, a toppled one's broken ends shown
  as raw shards. The crack a shaft of light falls through is outlined in the roof, the waterfall's cleft and the lip
  of rock it spills from in the wall, its pool kerbed in stone, and each cresset an iron basket of coals on an arm
  from a wall plate. A lake is dark water inset from the walls, its banks sloping to the shore, boulders along it and
  its glows' crystals or fungus; a city's buildings stand on kerbed plots: houses gabled or broken open, a tower with
  merlons and slits, a dome on its drum with a lantern, colonnades with fallen drums, dark windows and a lit few, each
  lit one on the face nearest its light. No opening stands over another, and a light whose window would stand over a
  house's doorway lights the doorway instead.
- **What moves in a great space** (`dungeonSpectacle.ts`, `Spectacles`), drawn over the finished picture as the
  flames are, hidden behind nearer surfaces: a shaft of light is a soft beam turned to the eye, dust drifting in it,
  and a pool of light where it lands; a waterfall is a sheet falling from its cleft, bowing out 2.4 m from the wall by
  its foot, its water running down it, with rings spreading on its pool and mist rising where it lands. Over a flood's
  water as drawn (`floodWaters`), the shaft of light ends on the water with its pool of light there, and the waterfall's
  rings and mist lie where its sheet meets the water, the sheet below hidden under it. None of it is solid. Near a
  waterfall its water is heard ([[Ambience]]).
- **The hand-built chambers** (`dungeonChambers.ts`, `dungeonChamberPit.ts`, `dungeonChamberShip.ts`,
  `dungeonChamberShapes.ts`, from the layout's `chamber`: its kind, room, far side and water, and each piece's kind,
  box, facing and how it stands), drawn by the page alone in its room's stone, trim and floor pictures and the
  climate's timber and iron, each piece by a function of its own from its box (the headframe draws its legs, the hull
  its sides, bow and stern), so a model can take one's place: the chapel's dais in dressed stone, its altar under an
  overhanging slab, the ragged hole in its vault with the stones fallen from it, pews with backs and end boards, and
  columns broken in two drums; the pit's railing, its posts as high as its solid and its rails no more than 1.2 m
  apart up them, its hollow's rock walls falling 12.8 m, shored with planks and posts, its floor's cells left open as
  a dig's pit's are, the headframe's braced legs and great wheel, the ladder, the cage on its rope over the wheel,
  rails on sleepers, an ore cart, the winch with its crank and rope, and lanterns on posts; the ship's hull, each side,
  its bow and its stern an upright wall of planks on its solid up to its top, so a body stops at the wall it sees, the
  breached side the higher as the wreck lists and open from the floor to its head where the breach is, ribs inside, a
  gunwale along each head and its stern sunk in heaped earth, its keel bolted, the breach's splintered planks, the
  mast's stump and spar iron-banded, barrels standing and lying, a lantern hung from a deck beam lying 15 degrees as
  the wreck lists and fungus caps; the gaol's grilles of bars every 15 cm, its table, its chair and its hanging
  chains. A flooded chamber's still water is a face 0.25 m over each of its cells.
  The dais is in the page's course (`courseOf`), so a body climbs it as the room's does, and its lights burn as a
  landmark's glows do.
- **Kits on a storey.** A storey's kits are laid as a one-storey dungeon's, its props' plans its own; none stands in
  a flight, in open air, or on the walls or under the ceiling of a hall under open air, whose ceiling is far over it
  (its floor pieces stay); a storey without the exit door or the portal lays neither arch. Its kits read a flight's
  cells as rock but the one each landing opens onto (`kitPlane`), so a wall facing a flight from past its foot or
  before its head is dressed as a wall.
  Where a pillar's, a torch's or the portal's kit pieces are laid (`kitsOf`), the mesh leaves out its own pillar,
  bracket or arch, and draws its own wherever they are not; the jambs, the portal's face and the exit door stay the
  mesh's.
- **Its packs** (`dungeonModules.ts`, [[Dungeon Modules]]): the packs of every style its looks wear are fetched behind
  the veil before it is first drawn (`stylePacks`). A style whose pack is not published, or fails to come within 15 s,
  is drawn as above, with one warning; a pack that failed is asked for again when the next dungeon is entered.
- **Its kits** (`dungeonKits.ts`) are placed from the layout alone, as `content/dungeon/kits.json` says: a door in
  every doorway, one taller than its frame (the lower of its two ceilings) squeezed above 2.4 m so its top meets the
  frame, what stands under 2.4 m as built and none stretched up; a pillar's base, its shaft stretched to its capital,
  whose top is where the ceiling of the cells round the pillar's corner comes lowest over it, so under a dome or a
  vault it holds the curve up; wall sets every `wallEvery` cells along a straight wall where `wallIn` says, the cap's
  top where the ceiling comes lowest over it, and in the mines a timber set on both walls of a way with a beam
  across; up to `features` a room on its quiet cells' walls; and a sconce at every torch, round its flame,
  and arches round the portal and the exit door. Only the caverns stand sets on a cave's rock (`cave rooms`). A set
  or a feature on a cave's rock stands with its back on the wall's line, and the kits pass each piece's span along
  the wall and its top to the mesh (`flats`), which draws the rock flat behind it (`caveWall`). A set's cap rises to
  where the rock comes highest over it, so it meets the rock all over.
- **Overhead and underfoot**, by the style's `ceiling` and `floor`: a boss at a dome's top and every second cell of a
  vault's ridge; a beam across the way on every flat cell; stalactites from one cave cell in six, where its rock comes
  lowest, their roots in the rock; slabs on one quiet cell in four, a runner (`floor.a`, unbroken) or rails along the
  straight corridors, the runner's medallion (`floor.b`) a room, a drain a room or a circle in a room of 3 × 3 cells
  or more, each on the clear cell nearest the room's middle (which mostly holds a prop or a pillar), or scree on one
  cell in five. No ceiling piece hangs below 2.4 m.
- **Where kits never go.** A cell with a doorway, a torch, the exit or the portal holds only their own pieces, its
  floor's and a boss. No wall piece stands within 0.05 m of a prop as its forged model is drawn (`propPlans`), a
  picture hung on the wall among them. No floor piece lies under a solid,
  on the arrival's cell, in the end room, where the cache stands, or in an alcove. Nothing stands on a landmark, and
  no piece on a floor or a wall meets a mural, a statue or a relic's plinth, solids all (`crowded`).
  Variants are drawn by `kitHash`: FNV-1a over the dungeon's name, the cell and a salt, then murmur3's fmix32, so
  a cell's variant, turn and draw are each its own.
- **Its landmarks** (`dungeonDressing.ts`): each is laid from its style's pack, turned within its footprint, and lays
  its own floor, so the mesh lays none on its cells. Without a pack its floor stays and its solids stand as plain stone
  boxes. Its glows burn as lights beside the torches and the fixtures (`burningOf`).
- **Its dressing** (`dungeonDress.ts`): each mural, statue and relic in its room's style and trim, on the storey its
  floor stands on. A mural is a panel of the style's stone framed in its trim (a cave's its own rock, unframed),
  carved with its style's motif up to 0.12 m past its solid's face: the crypt's hooded mourners toward a bier, the
  halls' line of shields and spears under banners, the sanctum's radiant figure over kneeling pilgrims, the cells'
  tallies and two chained figures scratched in, the caverns' beasts and hands painted in ochre and red, the mines' ore
  seams with crossed picks and a lamp, the chalk's cut horse under a sun, the barrow's knotwork round a crowned face;
  an iron shelf stands under each sconce's candles. A statue is its style's figure, drawn by the page for each style,
  on a plinth of its trim square to the room, turned to face its middle. A relic is its style's own (the crypt's
  crowned skull, the halls' notched horn, the sanctum's reliquary, the cells' ring of keys, the caverns' glowing
  geode, the mines' gold idol, the chalk's figurine, the barrow's torc) over a plinth of its trim; it turns once in
  18 s in 120 steps, its own small mesh written again at each step (`dungeonRelics.ts`), in its own light.
- **An arena's dress** (`dungeonArenaDress.ts`): on each straight wall's middle cell, or the nearest with rock past it
  and no doorway, a banner of its seal's colour 1.4 m wide from 3.4 m to 6.3 m up, on an iron rod, the seal's mark
  worked on it in gold; the mark inlaid in its trim in the floor's middle inside a ring 4 m across; and a tall arch of
  its trim round each doorway, 1 m over its head and 0.1 m proud. All are drawn only. Each seal's colour is a city dye
  (`SEAL_CLOTH`): the Litany's veiled dusk, the Weighing's lamplighters' gold, the Ascent's stormcallers' blue and the
  Holdfast's crimson. Its mark is the Litany's rune, the Weighing's scales, the Ascent's stair or the Holdfast's
  shield.
- **Its ceilings** (`dungeonCeilings.ts`): a room's ceiling is flat, a barrel vault across its narrower side, a dome
  over its middle, or rough rock over a cave. A vault rises up to 1.6 m and a dome up to 2.2 m, each at most 0.6 of
  its half span; under a storey (a room on any storey but the top) at most to 0.4 m under that storey's floor, so a
  room 5.6 m high rises 2.0 m at most. A cave's ceiling stands 0.25 m to 1.1 m over its walls, and its rock walls bulge
  up to 0.22 m (`dungeonCaveWall.ts`). Behind what stands against a rock wall the rock is drawn flat, from the floor up
  to its top and along its span and 0.15 m past either end, easing back to its bulge over a further 0.3 m: each kit
  piece, and the portal's and the exit door's arches (±1.3 m of the wall's middle, 3.1 m high, the most an arch spans
  and rises). The wall is cut at those edges, each piece within one of its lattice's triangles, so everywhere else the
  rock bulges exactly as its lattice lays it.
  Where two cells' ceilings differ along an edge, the higher one's side is closed up to it.
- **Its light** (`dungeonLight.ts`): each torch, fixture, landmark's glow and relic, and the open portal, burns in its
  own colour and reach (`LIGHT_KINDS`): a torch to `torchReach` (8 m), a brazier to 9 m and a great brazier to 12 m,
  candles 4.5 m, crystals 7 m, a lantern 8 m, a hearth 9.5 m and fungus 5.5 m, the open portal cold to 8 m, a glow's
  spirit, daylight, water and rune, and a relic's light, warm and steady, to 5 m. A fire's kind flickers and the rest
  breathe, by the game's one flicker and one breath ([[Sky]], "Lights at night"), each seeded by its light's number
  (`burns`). The torch or lantern in the player's left hand is a light among them, at their hand, a torch's or a
  lantern's kind ([[Every Light Is Redesigned and Animated, and Each Casts Light]]). Each look has its own faint light,
  its mood (`MOODS`: the crypt's cold grey-blue, the halls' grey, the cells' sickly green, the sanctum's pale gold,
  the caverns' teal, the mines' dusty brown, the chalk's pale cream and the barrow's grey-green), enough that a room
  past every light's reach still shows its walls. The shader takes the 32 lights that reach farthest past the eye
  (`NearestLights`), and the figures are lit by the same 32, each at 1.2 m over its feet in place of the sun, so the
  walls and the figures sum the same light (`lightAt`). Each channel of the sum
  stays as it is up to 0.8 and past that eases toward 1.4 (`shoulder`), so a room lit by many lights at once keeps
  its walls' colour and pictures rather than clipping to flat. A great space's lights reach across it: a great fire
  18 m, a shaft of light 22 m, a waterfall's light 14 m and the engine's seams 14 m, a city's lit window 8 m; each of
  the four ranks 24 m nearer than its reach among the 32 (`seenAcross`), so from a doorway it lights the space before
  the torches of corridors out of sight on its storeys. A great space's faint light is its mood 1.6 times over
  (`SPACE_MOOD`, `CELL_SPACE` in a cell's word), so its far walls read as shapes past every light.
- **Light by storey** (`dungeonSpaces.ts`): a light lights its own storey, and the storey beside it only inside
  what joins the two, never through a slab. A join is a flight (its cells on both storeys and its two landings) or a
  run of open air, side by side and stacked, with the hall's cells under it (a great space's air one join from its
  roof to its floor), each with a bit of its own (23 bits, reused past the 23rd). A space is a mask: its storey's bit
  and its joins' bits. A surface's space is its storey's (the one its height lies on, as `storeyUnder` gives it) and the
  joins its cell lies in (`space_at` in the shader, from each cell's word: its look, `CELL_ROCK`, and its joins' bits
  from `JOINS_SHIFT`); a figure's the same (`lightAt`). A light (`Light.space`, a u32 lane of its own, its bits as they
  are) reaches its storey and each join of its storey with a cell within its reach. The shader skips a light whose mask
  shares no bit with the surface's, still water's gleams too. The 32 lights are picked by distance among those that
  reach a space the eye may see (`seenFrom`): its storey's, and within 16 m of a join the join's and every storey it
  spans. The clusters pick no light by storey, so the storeys cost a mask test a listed light.
- **The camera on a flight** keeps under its sloped ceiling: the ceiling over a point of a flight is its slope there
  and 3.2 m (`ceilingAt`).
- **What its light costs.** Each frame the page cuts the view into clusters (`LightClusters`): 16 tiles across the
  screen by 9 up it by 24 slices of depth, each slice the same factor deeper than the last from 0.25 m to 256 m
  (nearer is the first slice, farther the last). Each cluster lists the lights whose reach, taken 1 cm wider, touches
  it, and a lit surface sums only its own cluster's list (`reaching`). A light adds nothing past its reach, so the
  light is the same as summing all 32. Over six dungeons of the six styles, a surface in view sums 2.9 lights on
  average and at most 9, where 1.3 reach it. A frame whose lists would hold more than 65,536 entries lights every
  surface by all 32. Still water mirrors every one of the 32 flames, whatever its reach.
- **Drawn depth first** (`dungeonPipelines`): the floor and the cache are drawn twice in the scene's pass, first
  their depth alone, then lit where a face's depth equals the depth laid or is nearer, writing none. Both draws share
  one vertex stage with its position invariant, so each lays a face's depth alike; each covered sample is lit once
  however many faces lie behind it.
- **Its fixtures** (`dungeonFixtures.ts`): a brazier on three legs with embers, a cluster of three to five candles,
  five to eight glowing crystals, a lantern on its chain, a hearth's embers, six to ten fungi, each a pale stalk
  under a glowing cap, and a great brazier's broad bowl on four legs, its fire twice a brazier's. Each is shaped by
  where it stands, so no two are alike.
- **Its flames** are fires, the prologue's ([[Cinema]], "Flames"), not the mesh's: one out of each torch's cup, over a
  brazier's embers, on each candle's wick, and along a hearth (`torchFlame`, `fixtureFlames`), each seeded by its
  light's number, so a flame and the light it casts flicker together ([[Lights as Claude Builds Them]]). A kit
  piece's or a landmark's open flames (a chandelier's or an altar's candles, a high seat's braziers, a hearth's or a
  rack's fire) burn the same fire, one at each flame and as tall as it, seeded by where it stands, in place of their
  glowing shape; they light nothing past their own glow, the dungeon's lights staying its layout's
  ([[Braziers, Fire Pits and Candles Burn the Game's Own Fire, Each Flame Its Own]]). A flame is found in the piece's
  mesh as it comes (`dungeonFlames.ts`): a run of its glow taller than wide that rises to a point, tongues that
  meet one fire. They draw no smoke and burn as in a calm: no wind blows under ground. Every fire there is drawn
  0.2 m tall at the least, so a candle's reads as a flame. A caged
  lantern (the hanging fixture, the passages' lamp and dead lamps) burns no fire: its glass glows and flickers with
  its light ([[An Enclosed Light Hides Its Flame]]). The dungeon's scene draws the flames over the finished picture
  (`DUNGEON_FLAMES`), hidden by whatever stands nearer; past where its tongues read, a flame is its glow alone.
- **Glows and water** (`dungeonShaders.ts`): an ember, a lantern's glass, a crystal, a fungus cap and the open
  portal move with the light nearest them its cluster lists, an ember and glass flickering with their light, the
  rest breathing (`nearest_seed`). A crystal's and a lantern's glass glow by each triangle's own facing,
  from 0.55 of their glow edge on to all of it square to the eye, lifted a little toward it by the lights round them,
  so a crystal's faces differ. Their glows peak at 1, so no facet clips. Still water lies over its bed, its cell's
  floor picture (`WATER_FLAG`): through it the bed, darker and bluer, lit as a floor is; in it the room, brighter
  toward its lights, and each light's flame but the water's own glow, which lies on it, all by Fresnel (2% square
  on, all of it edge on). A flame mirrored is as bright however far it burns and as small as it looks from there
  (`flame_image`), so a dark lake still shows the far torches, unless rock stands between: the line to each is
  walked cell by cell (`rock_between`). A slow ripple moves it all.
- **The plain pieces** (wax, a vault chest's gold and the hidden vault's chest's silver, the dread's blood, bones and
  shrouds, a pot's clay and its shards) are their colour times their surface ([[Procedural Textures]], "The props'
  surfaces"), laid on the axis each face looks along most: wax, gilt, earth, bone, the weave and fired clay. A
  cracked wall's soot and its dust are shadow and haze, and wear none.
- **The dread** (`dungeonDread.ts`), drawn by the page alone where no body meets it: blood pooled on floors and smeared
  down corridors, more the deeper the storey; in the dread rooms bones scattered and marks on the walls (a handprint
  or four scratches), the marks now and then in corridors too; from the ceiling as it is drawn over them, a vault's,
  a dome's or a cave's but never a gallery's open air, chains and shrouded dead, their hooks never under 2.3 m; pools,
  bones and chains up to 0.7 m off their cell's middle, so a hall's never stand in rows; and eyes low against a
  wall that catch the light far off and are gone within 3.5 m, blinking now and then. A room's torches stand cold one
  time in 25 at the top, one in three five storeys down, and seven times in ten in a dread room; never the way in's,
  the end's or a seal's room, which must be lit to be read. A cold torch lights nothing and burns no flame, keeping its
  number so every other light keeps its own (`coldRooms`), and never takes a lit light's place among the nearest.
- **A story mission's dig** (`dungeonDig.ts`, `dungeonDigMesh.ts`, `dungeonPitMesh.ts`;
  [[Mission 1 as Claude Builds It]], "The dig"), laid from the run's layout alone (its `mission`), drawn by the page
  where no body meets it, so the rules never know it but for its pit, and the same on every machine (`kitHash`). It
  tells the Grey Tithe's dig by the place, block by block from the way in (0) to the dig (4):
  - *Its lamps thin out*: a set of timber hangs a lantern on its chain every time in the first block, then 0.55,
    0.3, 0.12 and none; a room's torches stand cold 0, 0.2, 0.45, 0.65 and 0.8 of the time by its block, never the
    way in's or a post's, which must be lit to be read (`coldRooms` gives the dig's own); the dig's own torches always
    stand cold, so the pit's cold light and the Tithe's lantern by the ledgers light it. The dig's block wears a mood of
    its own (`DIG_MOOD`, darker than the mines' dusty brown), so its floor away from the pit stays dark, warm only
    where the lantern reaches.
  - *Ship's timber holds the roof*: on every third cell of a straight way of the caves (the mines' kit lays its own),
    a set of two posts at the walls, 0.4 m in from the rock's bulge, and a cap across, its foot 0.15 m under the
    rock's lowest there, from 2.3 to 3.4 m: a hull's doubled ribs, rising straight from the foot and turning in ever
    faster toward the cap in seven lengths, 0.62 m in at the head, with an iron strap, or a
    mast's straight posts and a length of the mast across with its two iron bands and braces; a wedge over each post
    and four boards laid over the cap against the rock.
  - *Rails, carts, spoil and tools*: rails on their sleepers down the middle of every straight way; on a room's cell
    against one wall, a cart riding high on four spoked iron wheels that show under it and past its sides (full of
    spoil seven times in ten) or a heap of broken rock; and picks, shovels and buckets (upright or tipped) lying where
    they fell, three in ten of a post's room's cells, the diggers' own, and fewer elsewhere. A bucket is sixteen
    staves round, wider at its mouth, with a bottom, two hoops and a handle; a pick's head and a shovel's dished
    blade are iron blackened with use (`soot`). Every stone of the spoil, the heaps and the rubble is a rock of the
    models' own (`stone`, `rockOf`) in the cave's picture, its facets catching the light.
  - *A side way caved in*, one a storey of each cave block, on a room's wall but a fight's: its timber frame with
    one post leaning and the cap broken in two, rubble heaped into it and spilling out, a plank fallen across.
  - *Water*: puddles of still water under the drips, more the deeper (the dig's the most), and from the third block a
    channel of it by one wall of every straight way, the same wall all down the block: a timber launder 0.79 m off that
    wall, inside the posts of the timber sets over the way and clear of the rails' sleepers (`LAUNDER_M`,
    `SLEEPER_HALF_M`), its water's face 0.17 m up between two planks set on edge, cross-tied every 1.1 m, its ripples
    moving and catching the lamps as still water's do. Every dungeon's water also keeps a faint pale sheen of its own
    along its ripples' crests, moving with them, so it reads as water where no lamp is near.
  - *The cold*: from the fourth block frost on the rock (0.14 of the walls, 0.55 at the dig), in flecks of rime a
    hand off the wall (0.24 m off a cave's, over its bulge), none on the walls of the ledgers' corner, rime along the
    wall's foot and icicles from the roof. Rime is blue-white whatever light falls on it: it takes the light's strength
    and never a flame's colour, keeps a little light of its own, and glints where one of its crystals turns to the eye
    as the eye moves.
  - *Breath* (`dungeonBreath.ts`): in the last block, the dig's, every living player's breath shows every 3.6 s as a
    small soft cloud leaving the mouth ahead of them (1.52 m up), swelling from 0.06 to
    0.34 m and drifting up and ahead as it thins over 1.7 s; each player at a moment of their own. In first person the
    player's own forms 0.5 m lower and 0.55 m further out, at 0.6 of the size (`OWN_BREATH`), so it rises into the
    foot of the view and never fills it. Nothing of it is made unless the player stands in that block. It is lit by the
    dungeon's light where it hangs (unseen where none falls) and drawn by the sea fight's soft puffs over the picture
    (`PuffView`), hidden where the scene stands nearer.
  - *The dig's chamber*, the end room, is named the Tithe's Dig whatever its look's bank calls it, and no room of a
    mission's way names the ore (the mines' Ore Store is the Tithe's Store, the Ore Cart landmark's room the Spoil
    Cart). Its pit is the rules' own (`crates/dungeon/src/pit.rs`): whole cells nearest the room's middle, two by two at
    most, off the room's rim where it can be (on it in a room with no cell off it, never in a doorway), on no torch's
    cell, the way in's or the portal's, the room's other cells one walk; one solid over them up to a kerb 0.5 m high
    (`PIT_KERB_M`), so bodies, the foes' paths and their spawns keep off it and nothing is furnished on it
    (`under_landmark`). The page lays no floor over its cells (`dungeonMesh`) and draws a hollow there: rock walls
    falling 3.2 m to a bottom of the cold light itself, shored with planks, a ladder down the wall by the canvas's
    slipped corner; a timber kerb of two courses as high as the solid round its edge, a post at each corner, spoil
    heaped hard against its foot; three sheets of heavy oiled canvas (`dungeonCanvas.ts`) drawn up over a low frame down
    the middle and sagging from it to the kerb, dented by the three ropes over each, creased in long folds where it
    drapes and rumpled all over, laid over the shear legs where they cross the kerb, its hem hanging uneven over the
    kerb's outer face in folds, each stretch of it running on past its corners so two edges' hems overlap, its edges
    lifted off the kerb here and there; the middle sheet, drawn up highest, hangs its two edges down under the sheets
    beside it, so no line from a standing eye slips between them into the hollow; drawn on both faces, stained in
    blotches and dull with oil where it turns edge on (the shader's `CANVAS_LAYER`). One corner, the one toward the
    chamber's way in (`Pit.slipped`), has slipped: turned back on itself, its tip curling up, its peg's rope hanging
    slack down the kerb's face; through the gap, from the kerb beside it, the hollow's shoring and the ladder are seen
    going down into the light. Twelve ropes lash it to pegs against the kerb's outer face; the shear legs, two spars,
    stand on the kerb's corners off the diagonal through the slipped one (`shearFeet`), with a block and its rope going
    down under the canvas. Every piece of the pit stands on its solid or within a body's width of it (0.3 m), where no
    body meets it. Over the canvas the third-person camera keeps above the cloth (`cameraFelt`), never under it. The
    cold light seeps from under every edge: a band of it along the kerb's inner edge seen through the gaps (`hum`, drawn
    as its colour, breathing with its light), two lights low under each edge's hem, just out past the kerb (`seepsOf`,
    0.3 m out, 0.22 m up), and one down in the hollow (`LIGHT_KINDS.hum`, 4 m, each breathing slowly on its own): they
    pool on the floor round the kerb, light the canvas's underside and the spoil, and turn cold blue those standing by
    it; what lies under it is never shown. In the chamber's corner farthest from its nearest opening (a doorway's mouth
    or the portal), and of two as far the one farther from the portal (`quietCorner`), where no walk across the chamber
    goes, the Tithe's ledgers against its walls: two crates stacked with a book on them and a long crate along one wall,
    the open ledger on its lectern along the other (the forged props 41816, 41817 and 41021), and a lantern on a post in
    the corner, its arm out over them.
  - Its lanterns, six warm panes in a blackened frame under a hood (`digLantern`), and the pit's nine lights burn
    after the landmarks' glows (`burningOf`). The canvas, rope, frost and blackened iron are plain colours lit as a
    surface, the cold light one drawn as itself (`DUNGEON_LAYERS`, from 236; a test holds every dungeon's own
    pictures under the first).
- **The boss's moments in a dig** (`bossMoments.ts`): as a player first stands on the dig's floor (the end room, on its
  storey) while their story is at the boss's `clear`, the page says the boss's `wakes` scene (`missions.json`; Hask's
  `haskWakes`), and once he is seen the view eases over 0.5 s to a look at him across the pit, from 0.9 m past its edge
  on the player's side at a standing head's height or a little under, on his chest, framing him from the belt up over
  the far kerb and the canvas (his feet stand under the kerb's top seen from there), turned round the pit as little as
  lets every line to his helm, face, mace, shield and belt clear the shear legs' timbers by 0.4 m (and never round to
  his own side), holds 3.2 s and eases back, at once from the moment he comes within 4.5 m or the fight begins (he is
  hurt or strikes, guards or dodges); it never begins with him that near or already in the fight. Under reduced motion
  it cuts to the framing, held still, and cuts back at the same times. His waking takes its turn ahead of any scene
  still waiting (`Quests.moment`), and the look waits for his line to begin. His moments are kept by the run's room, so
  a reconnect mid-run plays neither his line nor the look again. A latecomer, caught up on the
  fights cleared, hears it as they first come onto the floor; a story past his fight hears nothing. Each time the room
  stands foes he calls (`BRINGER.called`) his `calls` scene is barked (`haskCalls`), once a bout and never within 6 s of
  the last, said at once or, while another scene is said, not at all, so it is never heard late. As he falls his task's
  end scene (`haskFalls`) and the orders' notice are the roads' ([[Quests]]); the hum goes quiet ([[Ambience]]).
- **The posts' moments in a run** (`postMoments.ts`, asked with the boss's): as a player first stands on a post's
  storey in its block while their story is at its `clear`, and none of the foes there is in the fight, the page says
  its `heard` scene, after any scene waiting; a post already fighting as they come (a latecomer, a player ahead) is
  past its talk, which is never said after. Each later stage whose foes are seen coming up the way (`BRINGER.way`, the
  stage among the arrival's numbers) barks its `calls` once, at once or not at all. Each is said once a run, kept by
  the run's room as the boss's are.
- **The Tithe's works at a mission's mouth** (`titheWorks.ts`, by `entrancesModel` round the caverns' mouth, the
  mouth's look `works`): a timber head-frame of two leaning pairs of legs over the way out 3.2 m from the door, its
  beam 5.4 m up with an iron sheave over it; the rope from a winch on two trestles beside it (its drum and crank) up
  over the sheave and down to a bucket of staves and hoops hung 2.6 m up over the way; four lanterns on poles along
  the way out, their glass glowing and lit at night (`entranceLights`, the city's lamps); two carts of spoil on iron
  wheels and the spoil heap beside the mouth; a tally board on two posts notched in fives, each five struck through;
  and the guards' post, a fire of crossed logs on embers in a ring of stones, burning as the land's fires do, with
  three stools round it. Every point of the works stands over the land under it, not the door's foot (`onGround`,
  from the land's ground the foot keeps, `Foot.land`), so each piece sits where it stands, its footing running on
  under the ground. The way out stays clear for half a metre either side to over a head, twelve metres out. No
  tree, bush or rock grows on the works' ground, from 11.5 m left of the door to 6.5 m right and from 2 m behind it
  to 13.5 m out, nor within 7 m of it (`WORKS_GROUND`, `clearedForWorks`), a layout's plantings included: nature
  grows that ground again as the mouth is laid.

- **Its rooms' names**: the room the player stands in names the place on the screen, before the patrol's own
  (`roomNameAt`, `placeWords`), and its chests counted end the line ("Chests 2 of 5", `chestsCounted`).
- **The cache** (`chestMesh`): the owner's chest from DFO ([[Pick - Chest]]) in wood and iron at the room's
  `Snapshot.cache` and facing its way, fitted to 0.9 by 0.5 m, its lid shut or open to 77 degrees.
- **The chests to find** (`chestsMesh`, `finds.ts`): the cache's chest at each the room stands for the player, centred
  where it stands, built in one mesh, lit by the torches, a vault's with its hinge and latch in the heroic chest's
  gold (`COLOUR.gold`, lit as a surface) where a plain one's are iron; one the player opens swings its lid open over
  0.6 s as the cache's, short of upright, coming no nearer the wall behind it than 0.36 m, clear of the kits there,
  none more than 0.3 m proud (`foundChest`), and stands open 4 seconds before it goes. The hidden vault's wears silver
  with a pale sheen of its own where a vault's is gold; the room sends it only once a wall of its room is broken.
- **The hidden vault's walls** (`dungeonBreakables.ts`, from the layout's `breakables`): each standing in its doorway
  room's own wall picture, three dark jagged cracks and a branch off each on both its faces, from its foot to near its
  lintel. One the snapshot says broke crumbles over 1.5 s, its stones falling from the top course down and settling at
  its foot in pale dust, heard as the rock tumble, and lies as rubble until it stands again; one already broken as the
  dungeon is first heard lies as rubble at once. The prediction breaks them as the bits say (`setBroken`).
- **What smashes** is not baked with the floor: each stands as its own model, built again as one smashes, its planks
  thrown a little up and out of its box to lie flat within about a metre of its foot over 1.5 s, heard as breaking wood:
  as many planks as its size holds (9 for a crate, 24 at most) in its own picture, and a low heap of splinters left in
  its footprint, all turned by where it stood. A pot or an urn is turned on a lathe in fired clay and shatters into clay
  shards, heard as stone tumbling; a barrel in the climate's timber with two iron hoops (`dungeonVessels.ts`). A break's
  dust is see-through puffs among the fight's marks, each a round pixel picture densest at its middle, fraying cell by
  cell to nothing (`combat/breakDust.ts`); a wall's stones lie as low irregular rubble. The camera keeps short of a
  standing wall, prop, pot, urn, barrel, rubble, pillar, leaning wall or scaffold, and the crosshair stops on one; once
  broken, both pass (`seenBlocks`, `seenBreakables`, the foot's `seenCourse`). A chandelier is never in their way.
  What stands or lies still is built once into one mesh, again only as a piece starts or ends moving
  (`breakablesKey`); what moves is built each frame alone, into buffers of its own written over while they hold it.
- **The alcoves' walls** are drawn, broken and heard as the hidden vault's are.
- **The rubble** (`dungeonCollapses.ts`): a heap of broken stone filling its corridor's cell in five courses, each
  standing back a little, the style's rock in the caverns and the mines and dressed blocks elsewhere, an ember-lit crack
  across it as wide as the gap its stones leave. Cleared, its stones fall over 1.5 s and spill low toward the
  corridor's open ends alone, kept between its walls, and lie there until it stands again.
- **What comes down** (`dungeonCollapses.ts`, from the layout's `collapses`: what each is, its room, its box, the side
  it falls to, its crushed floor and its pillar): a pillar stands as the layout's own, the kits laying none there, then
  topples about its foot's edge over 0.8 s, easing in, bounces a few degrees as it lands and lies broken into two or
  three drums along its crushed floor; a chandelier, an iron ring of eight candles on a chain, lit as a light of its
  own, drops in 0.45 s, its candles out as it falls, and lies with its band buckled and its candles strewn; a leaning
  wall or a scaffold tips out from its foot and breaks into blocks or timbers at the angle that keeps them on its
  crushed floor, each falling, turning and settling there. Each raises dust as it lands (a scaffold's timber dust, the
  rest stone's) and shakes the view a little (0.35 over 0.3 s) for a player whose feet stand within 12 m of it on its
  storey, wherever the camera hangs; what lies stays
  drawn, with no solid, until it stands again, and one down as the dungeon is first heard lies at once. Each is heard as
  the rock tumble.
- **A Crossing** (`dungeonCrossings.ts`, from its space's `crossing` and its breakables): each drawbridge section a
  timber deck on two stringers (stone in the sanctum and the barrow) standing upright on its hinge till its lever is
  thrown, then swinging down about it over 1.5 s, its chains running out from two iron posts 4.2 m tall behind the
  hinge to its far end; each lever an iron handle on a stone post, leaning back from the gap while it stands and
  thrown over toward it in the first 0.4 s. A flood's wheel is a great iron wheel, its rim and six spokes on a stone
  stand, turning three times over the 12 s its water rises; the water rises over the space inside its rim with the
  floats on it to a body's step (0.5 m) under the doorways, and only once the room says it has risen does it surge
  that last step over 1.5 s, so none is seen walkable before it is. A wheel first heard turned while its flood has not
  risen turns from then, as the room raises the water from its turn; one open as the dungeon is first heard is drawn
  open. A risen flood is built with what stands still once it has surged. A lever is heard as iron dropping, a wheel as
  a creak and a flood risen as cave water; none raises dust or shakes the view. The prediction stands on each section
  and float as the room lays it (`set_broken`), and the camera keeps short of each and the crosshair stops on it while
  the room's bits stand it, as the room's shots stop on it (`crossingOpensSeen`, the foot's `seenCourse`).
- **A Chasm's platform** (`dungeonPlatforms.ts`, from its space's `platform`): drawn each frame where the room's
  clock puts it, in its floor room's dressed stone as a ledge is, between the ticks the player's last input was stepped
  at as the frame comes from one to the other. It stands in the page's course where it stands (`standPlatforms`), kept
  apart from the course's grid, so the camera, the aim and the shots meet it there. It is heard as the Breach's stone
  groan, faint (0.3), as each glide starts and every 1.5 s through it. The prediction carries a body on it by the
  room's rule at the two ticks the page stepped each input at (`setPlatformTicks`), replayed inputs too.
- **The props** (`layout.props`): each forged prop laid by `layModel` as the city lays one, lit by the torches; the
  `boxes` past the jambs and pillars are their solids, which the camera keeps short of and nothing draws.
- **Its pictures**, every one painted by the procedural textures: each look's sets (records 0 to 4, each turned by
  the island's climate), the textures' ironwork (93, record 0), the
  entrance's door picture (56 or 331, record 2), the climate's timber, the dressing set the pieces wear (1021, turned
  by the climate) and the props' own.
- **The entrances** (`entrances.ts`, `EntranceView`): the model each entrance names of the six above, lifted as the
  table says, turned by the room's yaw; E reaches a door within 2.5 m of its quad's middle. Round each door stands its
  dungeon's facade (`entranceFacades.ts`), once the page has forged the dungeon for its name (`Entrances.lookOf`; an
  Elite Dungeon's once for all its doors), in
  the dungeon's own stone and the climate's timber and iron: the crypt's mausoleum under a gable among graves, the
  halls' gatehouse between crenellated towers with its portcullis drawn up, the cells' squat gaol beside a gibbet and
  its cage, the sanctum's portico of columns on a stepped plinth cut by a paved way, one column fallen outward, the
  caverns' mouth heaped with leaning slabs, and the mines' timbered adit with its rails and headframe; the passages'
  chalk and barrow wear the cave mouth and the mausoleum. Drawn only: as the mound, a body passes through it. Its
  doorway stays clear, and what lies before the door, where a body walks out, lies flush with the sill (rails 7 cm
  over it), so no foot sinks in it; what stands on the ground goes on 1.2 m under it, so a slope leaves no gap.
- **The ground inside**: the fight's door predicts on the dungeon's own ground (`fighter_dungeon`), as the room
  judges bodies; the jambs are drawn from the same `boxes`.
- **The encounters** (`encounterMesh.ts`, `encounterLaw.ts`, `encounterCues.ts`), from the layout's plan and each
  snapshot's word: each Ascent's pads in its room's stone, its wall picture under a band of trim and its floor on top,
  the last with the seal stone glowing; the drowned floor as foul water over its cells while the seal holds, a sickly
  green over its bed whose glow breathes slowly (`FOUL_FLAG`), apart from the dungeon's plain still water, gone as it
  breaks, seething with bubbles of a brighter bile that swell and burst so it reads as the floor that harms; a stepped
  slab of the end room's trim under each anchor, 8 cm high, and a crystal over each relic. Each seal's room is laid as
  a rite (`rite`): a ring of gilt inlaid in the floor just outside each rune's, plate's (clear of its corners) and
  relic's mark, lit as a vault chest's gold is so it reads on dark stone, drawn in short of halfway to the next piece
  and of the walls; where runes or plates stand too close for a ring each, one ring round them all. A Litany's and a
  Weighing's are joined by gilt spokes to a hub amid them, the hub's ring left out where it would cross a mark;
  iron rungs up the Ascent's pads, and the Holdfast's relic, a six-sided cut crystal pointed below, hung on two
  chains from the ceiling; all of it drawn only, flush with the floor, on a pad's side or over every head. On the
  floor, rings: runes dim, lit gold under a beam while showing, green once stepped and red under a beam for a second
  when stepped wrong, each with a glyph of its own (one, two or three strokes round a dot, then round a small ring, so
  no two of six read alike however turned); plates in play
  under a beam, dim at rest and gold and filled while held; the seal stone's ring, lighting as its players stand on it;
  the relic's ring coloured by its strength, held or not, and its strength as an arc inside it; while an Ascent holds,
  each pad's top edge banded in the seal's blue with a glow fading down its faces (0.6 m, or to its own floor where that
  is nearer), brightening pad by pad from the first to the last in a slow wave, the last pad's in the stone's gold; each
  anchor ringed dim under a short beam while the Boss stands (before it wakes too, so the company learns where they are)
  and, while a ward stands, brighter under a beam and filling as it is stood on, a ring round the Boss and a dome of
  light over it; the slam's ring 4 m round the Boss, filling as it comes; a red ring round the Boss through Fury; a
  Reckoning's ring of light under a
  tall beam (12 m, or up to its anchor's ceiling where that is lower) while it is shown, and a flash from the light as
  it lands. Each beam fades as the camera's eye comes near it along the ground, gone within 1.5 m and whole from 4 m, so
  one beside the camera never stands across the view; the rings on the floor stay (`encounterMarks`' `eye`). Under the
  compass the public event's banner shows the seals broken of how many and, away from every seal, the nearest unbroken
  one by its room's middle in the banner's one line to the next; in a seal's room, that seal with its task in a line
  ("Step on the runes in the order they light", "Hold all three plates together" or "Hold both plates together",
  "Climb to the seal stone together", "Hold the relic's ring") and its progress (an Ascent's "2 of 4" on the stone, a
  Holdfast's "Relic 40%", red under 30%; an Ascent's "Foul water harms" in red); once the Boss wakes, the Court
  ("Defeat the Boss", "Break the anchors" while warded, "Get
  clear of the Boss" while its slam is shown, "Stand in the light" with the Reckoning's seconds left in the banner's
  large clock, red and pulsing), "Fury in 1:00" in its last minute and "Fury ×1.4" once it begins, wherever the player
  stands; with every seal broken and the Boss not yet up, only the count; none once the Boss has fallen. Over the
  middle of the view, large and brief, the Court calls "Get clear!" as its slam is shown and "Into the light!" as the
  Reckoning's warning starts, the light first where both are ([[Interface]], "A raid's call"). While an Ascent's foul
  water harms the player (from its harm told to them, held while their feet stay on its floor, at most 5 cm up), the
  view's edge turns sick green, fading as they leave it. The compass marks each unbroken seal's room, then the end room
  once the Boss wakes, until it falls. It slides in afresh as the Boss wakes, a seal breaks or a ward rises or breaks;
  the music stings as a seal breaks or a ward is won and as the Boss wakes, its mood holds tense while a seal runs and
  at its peak in the Court, and the Boss's score plays its part by the wards broken (its last stand still by its
  health). A ward rising rings its own sound at the Boss; a Reckoning's last three seconds tick and it lands with
  thunder at its light; the slam thuds at the Boss; the foul floor's harm sounds on the player it harms. A wrong rune, a
  drained relic and a relic falling below three tenths (once each time, as the banner reddens) play the refused sound.
  The page's fighter predicts on the pads (`fighter_dungeon`).
- **The return portal** (`layout.portal`): an arch of the end room's trim round a face, dark while the cache is shut
  and glowing, lighting the room, while it is open; E "Leave" within 2.5 m while it is open. The room keeps, with the
  body a player leaves with, whether they left by a way out: within 3.5 m of the exit door or the open portal, and
  alive (`gear::left`'s `out`); the patrol's room stands them before the dungeon's door only then, else at a spawn
  ([[The Patrol Audit's Leftovers Are Fixed as the Owner Chose]]).
- **The CC0 picks worn** (`dungeonCc0.ts`; the pack and how it is built: [[Dungeon Modules]], "The CC0 pieces"):
  where the CC0 pack has come (`dungeonDrawers` fetches it beside the style's), a pick is drawn over the piece the rules
  lay, scaled into the box it dresses, turned square to it and every point kept inside it; nothing a body meets moves,
  and a piece whose pick has not come is drawn in the page's own shapes. A great space's (`dungeonCc0Sights.ts`): a
  toppled colossus but the idol and the engine is the armoured giant fallen on its back, its legs and body cut where
  the rules broke them, its broken ends capped in raw stone and its head lying off its neck; a Chasm's piers the great
  bridge's banded column in drums; its stones' decks the arched bridge's span (the crypt, the sanctum, the cells, the
  chalk), the twin-arch bridge's railed deck (the halls, the barrow) or a rope bridge's planks (the caverns, the
  mines), its broken teeth kept; a lake's crystals the two lighter crystal picks and its boulders the rock pile or the
  stalagmite; the engine's broken gear stood on its edge on its plinth beside its feet; a buried city's broken columns
  the round broken pillar, as thick as a column's foot, whole or cut clean at one of its courses and capped in raw
  stone. A space lays at most 36,000 of their triangles, its piers first, then its decks, its colossus and its lake or
  its columns; one past that is drawn in the page's own shapes. A room's (`dungeonCc0Rooms.ts`): a mural's panel
  carved with a relief drawn for it from its motif and its style's (the slab and the ogre in the crypt, the halls, the
  sanctum and the chalk, the aurochs too in the barrow, the aurochs alone in the caverns); a statue the kneeling knight
  (the crypt, the halls, the barrow) or the demon (the sanctum, the cells) on his own pedestal, filling its solid and
  facing the nearest of the four ways; a relic the chalice (the sanctum) or the grave vase (the barrow), turning as
  the page's own relic turns; a mines waterfall's mill wheel under its sheet, its side to the wall going down with the
  water, turning with the relics; a chandelier the iron ring, hanging from its chains and on up to its hook, dropping,
  and lying tilted with its chains coiled in it, its candles the page's own; a toppled pillar's drums cut from the
  broken pillar, capped where they broke; a leaning wall the ruined wall and a scaffold in the mines the timber pier (a
  caverns' scaffold the page's own), standing and tipping (what they break into is the page's own); and rubble heaped
  of the mossy rocks in three courses, two rocks then one then one each side of its lit crack, clearing as the page's
  own heap clears. A chamber's (`dungeonCc0Chambers.ts`), each whole in its piece's box and turned to the side it
  faces: the chapel's altar the stone altar, a candlestick at each end on it so their flames burn where their lights
  are; the pit's carts the mine cart, its winch the covered well, its rope leaving the well's front at its axle, the
  chain hoist hanging where the cage hangs, and its lanterns and the ship's the wooden lantern, on a post's head or
  under its hook. The pews, the headframe, the hull and the gaol are the page's own.

## Limits

- A dig's dressing is laid by cell, as the dread is: a cart, a heap, a tool or the ledgers by the pit may stand
  behind a prop or in a body's way, which walks through it; the pit alone is solid.
- A call barked while another scene is said is not heard at all: barks over a head are drawn only in the prologue.
- The works' ground is kept clear of nature only: a box of the land's (a wall, a building) standing past the 8 m an
  entrance keeps clear of may still stand in it.

- Light crosses storeys inside a join alone: a hall's torch lights the open air's column up to its ceiling, and the
  gallery's balustrade on its face over the air, but not the gallery's floor beyond, and a gallery's torch lights the
  hall's floor under the open air but not beyond it. Within a storey, as on one, a light reaches through walls up to
  its reach.
- A landmark's storey is its first solid's (the wire gives a landmark no height of its own).
- What a dungeon costs: `load_of_opening_the_deepest_dungeons` (`room-wasm/src/load_tests.rs`, ignored, run by hand
  in release) prints the slowest forge and the slowest opening (ground, navmesh bake, garrison and encounters) over
  the 18 Elite Dungeons.
- The navmesh reads its ground between the cells' centres, but never blended across an edge higher than a body's
  step (`edged_height_at`), so a path over a room standing on a room below keeps to its own floor.
- The dread is drawn by cell, not round the props: a mark or eyes may stand on a wall behind a prop, and a pool under
  one.
- A flight that finds no spot clear of a block's other flights, landings and doorways is left out, and its storeys
  would not be joined; over 2000 dungeons none is (a test holds every dungeon one walk).
- A dungeon's storeys over the deepest of a block are rock in that block: the grid holds as many storeys as the
  deepest block everywhere.
- Nothing may stand under a flight: the navmesh bakes a flight's column as its lowest floor, so a column under a
  flight is rock.
- A span holds a body with 1 m over its feet under its ceiling: a body's head may reach 0.8 m into a slab, since the
  ground knows the feet alone.
- Lines across storeys take no corner of rock between two cells, as one storey's do, only the cells they cross.
- A line across a flight's cell is held by that cell's lowest tread and its ceiling over the highest, so a sight line
  may pass up to 2 m under the slope within it; a shot stops at the slope itself.
- The page's camera keeps between the player's own storey's ground and ceiling, asked from the height its line passes
  (never under the feet). The crosshair, shots and blood ask the ground under the height they pass, under the feet
  too, so an aim up a flight meets its slope and a shot from a gallery falls on the hall's floor, the slabs between
  storeys stopping a line under a floor. A dungeon has no sea: its
  ground under 0 m is stone and floor, never water, for footsteps, splashes and shots. Its course stands a slab between
  two storeys' spans, and over a column whose top span is below the top storey, rock up to the floor of the next
  storey over its ceiling, where the rules stop a line too.
- A room ringed by corridors would have no wall for a torch and stand unlit; no dungeon the tests lay has one.
- The clusters take the eye's matrix to be a centred perspective, as `fromEyeMatrix` makes it; a lens shifted off
  centre would leave their bounds short on one side.
- A room can lay no props where nothing of its purpose fits: over 2,000 dungeons, 10 end rooms and 28 of 19,866 other
  rooms lay none.
- No fountain or cart is laid: each is wider than a cell.
- A caverns wall set spans most of its wall and its whole height, so wherever one stands, at most every third cell
  along a cave room's straight walls, that wall is drawn as flat rock.
- Movement has no ceilings: a dungeon's are never reached. An Ascent's pads are each leapt from kept a body's height
  and 0.6 m under the ceiling (a jump rises about half a metre), the last 0.3 m; a great space's ledges, stones and
  platforms stand at most 0.4 m over its top storey's floor, under open air 7.2 m high.
- An Ascent's pads can still be climbed from the foul floor, as any block too high to mantle can: it costs a second or
  two in the water, 12% of their health a second.
- The page's movement rules find only the floor in a dungeon, so a mark or a drop over a pad lies on the floor under
  it; the seal stone's ring is laid at its pad's top by the plan.
- A Boss that walks home to its post and heals keeps the ward that stood and the wards it broke.
- A body stops short of a wall by up to one tick's run (13 cm) past its half-width, since a move that would end
  nearer is refused whole before each axis is tried alone.
- The third-person camera keeps short of the rock and under the ceiling, so in a narrow room, a corridor or a low room
  it sits close behind the player.
- A player who joins a company member in a dungeon came by no entrance, so leaving by its door or portal stands them
  at the patrol's spawns in turn, as any join does (its first, in a room just opened).
- A Chasm's platform is ridden by the tick the room reckons each input was stepped at. The page reckons the same tick
  but does not hold it, as the room does, within the view's lag (24 ticks, 400 ms) behind the room's clock and the
  slack (6 ticks) ahead of it, so a page whose round trip runs past 400 ms rides off the room's tick, as does one
  whose input the room lets go of with too many waiting; the room's word then sets the rider right. Another player
  riding is drawn where their last word stood them, behind the platform by their lag.
- A body standing on a Chasm's platform through a tick the room steps with no input from it is not carried, and may
  be left over the gap.
- The camera follows a rider on a Chasm's platform a frame behind, and the platform wears the floor room's dressed
  stone, not the CC0 pieces.
