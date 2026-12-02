---
type: system
status: live
code:
  - crates/isle/src/lib.rs#Plan
  - crates/isle/src/shape.rs#Shape
  - crates/isle/src/coast.rs#Coast
  - crates/isle/src/sites.rs#Sites
  - crates/isle/src/yard.rs#Yard
  - crates/isle/src/dressing.rs#dress
  - crates/isle/src/catalog.rs#catalog
  - crates/room/src/sea_islands.rs#Islands
  - crates/room/src/island.rs#island
  - crates/room/src/isle_spoils.rs#open_hoard
  - crates/room/src/isle_spoils.rs#keep_digging
  - crates/room/src/isle_charts.rs#find_chart
  - crates/room/src/sea_charts.rs#tick_charts
  - crates/gear/src/charts.rs#Chart
  - crates/room-wasm/src/isle_door.rs#plan_json
  - server/roomNames.ts#isleRoom
  - client/src/game/isleLaw.ts#detour
  - client/src/game/isleLaw.ts#isleMarks
  - client/src/game/isles.ts#Isles
  - client/src/game/isleVisit.ts#ashoreOn
  - content/islands/kits.json
---
# Islands

The sea's procedural islands ([[Procedural Islands Are Coves, With Rarer Guarded Isles]],
[[The Ship's Power, Crew and Islands as Claude Shapes Them]],
[[Islands Show What Is on Them, the Tithe Keeps Storehouses, and Charts Lead to Buried Caches]], its calls in
[[The Sea, Islands and Fishing as Claude Builds Them]]): rolled by the sea room in hostile waters, each a place
and a seed that every machine builds the same island from, landed on as a continent's node is, its wreckage
scavenged for the ship and its door leading to a dungeon; a Grey Tithe storehouse raided for its hoard; and a chart's
island, stood for its holder alone, its cache dug up. The modules that dress them are made in Blender
([[Island Modules]]) and drawn by the islands layer ([[Island Drawing]]), their ground and rock wearing the land's
procedural textures ([[The Islands and the Passages' Hollows Wear the Procedural Textures]]).

## An island from its seed

The `isle` crate builds an island from its seed and its water's climate, the same bits on every machine
([[Agree to the Bit]]): integer draws (SplitMix64), value noise, + − × ÷, square roots and libm's sines and
arctangents. Its frame is its own: metres from its middle, x east, y south.

- **Its kind.** Seven seeds in eight make a cove. Of the rest, half make a Grey Tithe storehouse (one seed in sixteen),
  a quarter a ruin and a quarter a quarry: the second draw's middle half is the storehouse's, so a ruin or a quarry
  drawn low or high kept its kind when storehouses came. A ruin, a quarry and a storehouse are isles, sized as isles
  are. The dungeon behind its door follows: caverns in a cove, a crypt in a ruin, mines in a quarry; a storehouse has
  none.
- **Its shape.** A reach drawn first (66 to 90 m for a cove, about 150 m across; 150 to 250 m for an isle, 300 to
  500 m across), and a coast round it: four ripples of its radius, a bay bitten in on the bearing it is landed on
  (deep in a cove), and a headland jutting either side of the bay, so a cove's beach lies between two arms of land.
- **Its ground**, a grid of heights 2 m apart (the continents' 1 km cells are far too coarse), reaching 60 m past its
  coast. Its height comes from how far in from the coast a point lies, an exact Euclidean distance transform over the
  grid (Felzenszwalb and Huttenlocher's) with the radial measure taken within a few metres of the coast, so beach,
  rise and seabed follow the real coast round the bay without a crease. A beach 1.2 m high, 4 to 24 m wide, widest
  toward the landing's strand; a hill whose top stands toward the far side, 7 to 14 m in a cove and 18 to 34 m on an
  isle, by the climate's relief; cliffs on the far side by the climate's share of cliff, rising from the sea to about
  half the hill within 6% of the radius; the seabed shelving gently off the beach and steeply elsewhere, to 14 m down.
  A quarry is cut in three terraces; the door's front, the landmark and the camp stand on levelled pads.
- **Its places** (`sites`): three spawns on the beach facing inland; the anchorage 45 m out past the coast on the
  landing's bearing; the door (a cove's set into the hillside to one side of the beach, a ruin's 16 to 22 m from its
  landmark, a quarry's in its pit's wall); an isle's landmark (a ruined tower or temple on a pad at its top, or a
  derrick at its quarry's rim), its camp 28 m from it (a quarry's on its rim, its pad clear of the pit), and its
  guards' posts, one for each group: by the landmark, at the door and at the camp;
  and two or three wrecks on a cove's strand, three to five on an isle's, apart from each other and the landing.
  - A storehouse's **yard** (`yard.rs`) stands on a pad 25 m round its hill's top, a square of palisade 35 m a side,
    its gate (the storehouse's way in, where a door would stand) in the middle of the wall facing the landing's strand.
    Inside, in the yard's own frame: the storehouse 14 by 10 m at its back, its doorway to the gate, and the hoard at
    the back of it; the beacon's tower and the Grey Tithe's flag in the front corners; the guards' fire with two tents;
    three stacks of crates and two of barrels along its sides. Its guards' posts: before the gate, in the yard and at
    the beacon's foot. No node and no cache lies in it or within 6 m of its pad.
  - One **cove in four** has a wreck on its reef (its own draw stream, so no other place moves): off its beach 0.3 to
    0.6 radians to one side of the landing, the first point out from the coast under 0.5 to 1.3 m of water, within the
    section's shallows so it is waded to, 20 m from every other place. It comes last in the wreck list.
  - Every island keeps a place for a **chart's cache** (its own draw stream): inland on gentle ground between a third
    and two thirds of the way to the coast, 15 m from every other place, out of a pit and a yard and 31 m off a
    landmark. Only an island a chart marks shows it.
- **Its section** is its coast on 64 bearings, 14 m out into the shallows.
- **Its dressing** (`dressing`), from content/islands/kits.json: cliff faces every 8.5 m along its cliffs, raised to
  the land above them, and now and then a sea stack off them; rocks along the coast that is neither cliff nor beach,
  driftwood on the beach; boulders and outcrops; trees in clumps where noise runs high; shrubs and grass; a ruin's
  columns, walls, arches, fallen drums and statues in a ring 20 to 42 m round its landmark (a cove now and then keeps
  two or three ruin pieces of its own); each wreck's hull lying along the strand with two to four of its cargo spilt
  inland of it; an isle's camp. Each climate dresses from its own kit and trees (the contract's `climates`): a tundra
  isle's spruces and snow-capped slate, a desert's date palms and banded sandstone. The door, the landmark, the wrecks'
  hulls and cargo and the camp are set first, on their places, an isle's camp flying the Grey Tithe's flag on a pole at
  its palisade's end, a storehouse's yard with all it holds, and a reef's great hull alone in the water; every module
  laid after them stands wholly off the places kept clear (the spawns, a lane from them to the door, the door's front,
  the landmark, the camp and the wrecks) and at least half its own and each neighbour's reach from every other, so a
  cliff breaks where a wreck lies under it. Each module's solids, discs as tall as it, stand as blocks a body cannot
  walk through. In the game its trees, shrubs and grass are drawn as its climate's own plants where they stand
  ([[Island Drawing]]).

## At sea

The sea room holds its islands (`sea_islands.rs`):

- **Rolled** every ten seconds round each ship at sea that has fewer than three islands within 8 km, 0.45 of the
  time: 3 to 7 km from it, in hostile water (never in home waters, within 10 km of Overlook's coast, nor reaching into
  them, its anchorage included; the Lantern Sea past them is hostile), 3 km clear of every coast and every other
  island, 1.2 km clear of every ship, hostile ship and parked ship, and clear of every ship's course and every leg the
  friendly traffic sails (its lanes, and its ways from berth to berth) by its reach and 300 m
  ([[Home Waters Shelter Fully, Islands Keep Clear of the Lanes, and Travel Fades Out and In]]). At most 144 stand
  ([[Hostile Ships and Islands Show on the Sea Map, Travel Goes Anywhere at Sea, and Home Waters End 10 km Out]]). An
  island in a climate the contract does not dress is not rolled; the Lantern Sea's temperate coast is dressed as
  woodland's.
- **Seen and found.** Each player is told of the islands within 20 km of their ship and of those they have found;
  a ship within 2 km of one finds it. The [[Held Map]] marks the found ones while they stand, and with the sea's
  chart every one standing in the water the ship lies in.
- **Held and faded.** A ship within 8 km holds an island; so does its room while players stand ashore, telling the
  sea every 15 seconds. One held by nothing for ten minutes fades, and is forgotten by those who found it.
- **Land.** A standing island's coast, 34 m out past it (its shallows' 14 m and 20 m more), is land to the player told
  of it: a course that crosses an island in sight of the ship, or one they found, is refused, as the page bends its
  voyages round those alone; and the hostile ships' chart keeps them off every one. A ship a fight or a roll left within
  an island's land is not held by it: it sails out.
- **Whose guards**: the Grey Tithe's, in every water but home.
- **Charts.** A chart a player holds (`gear::charts`) is set by the sea once their character reaches it: a place drawn
  from its seed and the ship's place, 12 to 30 km from the ship, in hostile open sea as a rolled island's is (out of
  every locked sea and home waters, 3 km clear of every coast and island, clear of every friendly leg by its reach and
  300 m), to the whole metre, kept on the chart and told to the page with the gear (never whether it tells true).
  Rolled islands keep 3 km off every chart's place a character in the sea holds. Within 8 km of a true chart's place
  (or one where nothing is buried) the sea stands its island there, its seed the chart's, for its holder alone: told,
  found, landed on and land only to the players whose characters held that chart while it stood (a holder keeps it
  once the chart is spent, until it fades); no other player's travel, parked ship or the hostile ships' chart meets
  it. It is held and faded as any island while a ship is near or a player ashore, and stood again on a later voyage
  while the chart is held. It stands only where the sea there is still open to it, 1.5 km clear of every other island
  and 1.2 km clear of every other ship. A chart of an island not there stands nothing: once its holder sails within 2 km
  of the empty sea, the chart is spent and they are told "Nothing here. The chart was wrong." (told code 30).
- **Washing up.** A player who loses a fight washes up at the nearest port city, or at the nearest island they have
  found that still stands where that is nearer: their ship lies at its anchorage with a sunk ship's hurts, unrepaired
  (only a port city repairs), and once the fight's view has panned home they walk ashore on its beach.

## Ashore

- **The room.** An island's room is `isle-<number>-<seed>` (its seed in 16 hex digits, so an island rolled after the sea
  restarts never opens an older one's room), with `--elite` or `--abyss` after it at those tiers: the player walks
  ashore at the tier the voyage set out at, Normal before one has, as at a node ([[Held Map]], "The difficulty"), and
  its room's gate turns away a level that tier's seas shut. It opens only on the sea's word: the server's room asks the
  one `sea` room, at Normal whatever the island's tier, for the island by its number, and opens it if it stands with
  that seed ([[Server]]); while players stand ashore it holds that island, by its number and seed, as it names them to
  the sea every 15 seconds ([[Server]], "Parked ships"). Its ground and blocks stand in the world's metres, the island's
  own moved to its place, as a node's do, so the page predicts the player on the room's own ground to the bit.
- **Guards.** An isle stands three groups of the Grey Tithe's foes at its water's levels, raised by its room's tier as a
  node's foes are: one led by a Reeve at its Elite rank at the landmark, a band at the door and two to four at the camp,
  on a navmesh baked over their posts. A storehouse stands more: five led by a Reeve at Elite before its gate, four in
  its yard and three at its beacon's foot. A cove holds none.
- **The hoard.** A storehouse's hoard opens with E within 2.5 m of it, once every guard of the storehouse is cut down
  ("Not while its guards stand."), once for each character for each storehouse, kept by its seed among the latest
  256 hoards they opened (`Character.hoards`, apart from the 16 islands' wrecks; told to the page as `HOARD`, 255, among
  the wrecks scavenged there; "Already opened."). It pays a hoard's find (`gear::finds`, at the water's middle
  level raised by the room's seas: a vault's Aurem and four to six of the island's resource), the ship's salvage of a
  hoard (`gear::ship::found`, three common materials of four to seven, Heartwood one time in two, a module three times
  in ten, coloured as a Miniboss's) and one time in three a chart.
- **The cache.** Holding a chart of the island, E held 3 s within 2 m of its mark digs, as a node is gathered: stirring,
  a hurt or a refusal stops it (`isle_spoils.rs`, `keep_digging`). Without one it is refused ("No chart marks this
  place."). Dug, the chart is spent. A true chart's chest comes up opened: a cache's find (a dungeon chest's Aurem and
  more, two to four of the resource, a Vestige one time in three in an Elite's colours, poured out before it) and a
  cache's salvage (two common materials of two to five, Heartwood one time in four, a module one in five, coloured as
  an Elite's). A chart of a spot where nothing is buried digs up nothing, and the player is told "Nothing buried
  here." The room decides every dig.
- **Landing.** The sea lands an account on an island while its ship lies at rest within 40 m of the island's
  anchorage (the page anchors within 30 m), and keeps it landed while the player stands ashore, until its ship is at
  sea and under way or elsewhere, or the island fades. The server's island room checks it: as an account joins, the
  room asks its sea, and lets go of one the sea says is not landed there; only a landed account scavenges. A player of
  no account scavenges nothing there.
- **Wreckage.** A landed player within 4 m of a wreck's heap scavenges it once. Their character keeps the wrecks they
  scavenged by each island's seed (the latest 16 islands), so neither a rejoin nor the island's room opened again pays
  them twice, and every character has its own lot. Its salvage is the ship's own law ([[Ship Power]],
  `gear::ship::found`): a cove's wreck one common ship material (Timber, Canvas or Iron) of one or two, Heartwood 1.5
  times in a hundred and a module 3, so its two or three wrecks together hold less than a Minor ship's whole lot, as
  the owner chose; a reef's wreck two of one to three, Heartwood 5 times in a hundred and always a module, coloured as a
  Major's; an isle's
  three of three to six, Heartwood 15 times in a hundred and a module one time in five; each chance raised by the
  room's tier. It is rolled at the middle of the island's water's band raised by the room's seas, and paid
  straight into the player's ship materials, a module carried as any item. The wrecks spent for them are told them in
  their gear's `scavenged`, so the page offers them no more.
- **Resource nodes.** Each island carries the resource of the island whose waters it lies in ([[Gear]],
  [[Material Nodes Stand Where They Are Dressed, Worked by Holding E]]): two to four nodes inland, a third to three
  fifths of the way from its middle to its coast on gentle shores, 20 m apart and 15 m from every other place, laid on a
  draw of their own and kept clear by the dressing. Its room stands them all at once; each is gathered by holding E as a
  patrol's is, by a player landed there, once by each character a day: it stays spent for them, landing again or in
  another room of the island, until the day turns at 09:00 UTC (the day's record, `gather_on`,
  [[The Audit's Leftovers Are Fixed as Claude Suggested]]). They are drawn as the forge's picture of the resource
  alone, with no place built round them.
- **The door** stands where the dungeon of its style is entered: E there gives the dungeons' trip its room,
  `sea-dungeon-<continent>-<style>-<the island's seed folded to 32 bits, 8 hex digits>` and the island's room's tier
  (`--elite`, `--abyss`, none at Normal), and the door's place in the world and the bearing its front faces
  (`isleLaw.ts`, `DungeonDoor`), and the trip goes in (`enterSeaDungeon`): shared at Normal, a run at Elite or Abyss
  ([[Game]], "A sea island's dungeon"). Its room opens only behind the door of an island the sea holds, for accounts the
  sea has landed there ([[Server]], "The sea"; [[The Server Is the Authority Over Everything]]). Leaving it, the player
  goes back to the sea at their ship.

## On the page

- The sea snapshot carries the islands the player is told of; the page builds each once through the room module, one
  at a time in a worker of its own (`islePlanWorker.ts`), so a build never holds up a frame (`isles.ts`, by its
  number and seed, let go of once the room tells of it no more), and every
  voyage's legs are bent round each island in sight, and each the sea's chart marks in the ship's water that the room
  has not told of (as far as an island not built reaches), since the route planner's grid is far coarser than an
  island and a travel's last leg is refused across any island standing (`isleLaw.ts`, `keptClear`, `detour`); a leg for
  a point within an island's keeping (its anchorage) comes in along the line out from its middle through that point. An
  island come into sight bends the voyage still ahead round it.
- A click on an island, or on the water within 400 m of its reach, asks to go ashore on it ("Go ashore on the cove?"),
  and so does L within 700 m past its coast ([[Game]], "Landings"); yes docks in sight, the view switched to the
  Oversea view once the ship sets sail: it sails at ×60 to the island's offing on its landing's bearing, planned on
  water as a click's course is, round it where it must, and in to its anchorage (or abreast of it, 15 m at a time,
  where another ship lies there), and once it lies
  there, once nothing else is under way (the map put away, the deck left, no fight), the player walks ashore on its
  beach behind the veil ("Going ashore on a cove"). Steered, sent elsewhere, chasing or in a fight, the ship gives the
  landing up; left by its player, it gives up its voyage there too. The sea is left only once the island's room has
  opened: one that does not leaves the player aboard, told so, and online the sea room is joined again, as the island's
  room may have taken the character from it. Ashore, their ship is drawn anchored where it lies ([[Game]], "On foot").
  The leave held ([[Interface]], "The leave held") takes them back aboard, where the ship lies, and it sails out to the
  island's offing ([[Game]], "Landings").
- On foot E scavenges a wreck within 3 m not spent for them and reached ([[Gear]], "What a player reaches"; its hull
  over its heap never hides it) ("Scavenge the wreck"), opens a storehouse's hoard not opened by them ("Open the
  hoard"), digs at a chart's mark within 1.8 m, held 3 s, holding a chart of the island ("Dig"), and tries the door
  ("Enter the caverns"); a storehouse has none. The glass stands over the hoard while it is shut for them and over a
  chart's mark while the chart is held. The mound stands at the mark while the chart is held, and once a true chart's
  cache is dug its chest stands opened there (`Isles`, `IsleHeld.chart`). The room's refusal of the hoard is said
  under its deed ("Not while its guards stand."), and a wrong chart's mark, dug, says "Nothing buried here." while the
  player stands there. Played alone, the island's room in the page's worker sends its word on the gear as online
  rooms do (`RoomThread.openIsland`), which these read (`Held.alone`). The glass stands 5.7 m
  over each wreck not spent for them, over its tallest hull, and over the door the door a patrol's dungeon entrance
  wears, over its module's top (`isleMarks`;
  [[The Land Map Keys Only What Is Met, and Every Unmarked Use Wears the Glass]]); a node's glass stands as a patrol's.

## Limits

- A fight at sea is fought on waters made from the continents' coasts: an island near a fight is not in it.
- The breakers and foam of the [[Water]] follow the land's coasts, not an island's.
- What a player has found is kept by the sea room while they are in it; a player who leaves the sea and joins it
  again finds its islands again as they sail near.
- Playing alone, the sea in the game's worker is a new one each time it opens, so its islands are too.
