---
type: system
status: live
code:
  - crates/town/src/grown.rs#grow
  - crates/town/src/site.rs#Site
  - crates/town/src/costs.rs#Grid
  - crates/town/src/ways.rs#road_in
  - crates/town/src/streets.rs#Marcher
  - crates/town/src/plots.rs#plots
  - crates/town/src/districts.rs#District
  - crates/town/src/built.rs#fill
  - crates/town/src/rows.rs#dense_reach
  - crates/town/src/standing.rs#stand
  - crates/town/src/footings.rs#seat
  - crates/town/src/yards.rs#market
  - crates/town/src/outposts.rs#outpost
  - crates/town/src/kinds.rs#Kind
  - crates/town/src/looks.rs#Look
  - crates/town/src/plan_library.rs#plans_library
  - crates/city/src/grown.rs#town
  - crates/layout/src/compose.rs#stand
  - crates/layout/src/seat.rs#seat
  - crates/layout/src/hamlets.rs
  - client/src/game/groundPaint.ts#paintOfLayouts
  - client/src/city/footings.ts#footedModel
---
# Towns

Every town in the game grows along its own ground: the three port cities, the six ruined ones, and the patrol areas'
hamlets, farms, keeps, graveyards, covens, shrines and ruins
([[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]],
[[The Towns Grow Along Their Ground Before Their Pull Request Merges]]). `crates/town` grows each one when its landmass
is laid, after World 2.0's settlement stages ([[Pick - World 2.0 Settlements]]), by the same Rust in the bake and the
land's worker, so the server and every browser stand the same town ([[Agree to the Bit]]). Only its buildings' plans
are kept in files ([[Town Library]]). How it is built is Claude's ([[World 2.0's Towns as Claude Builds Them]]).

## How a town grows

`grown::grow` takes a site, its land (heights and wet ground) and its districts, and returns the town's ways, plots,
squares, buildings, props, stands and quarters, every number to the hundredth.

1. **The site** (`site.rs`): its middle, its reach (a radius, or a city's footprint rays), its ways in, its heart, the
   boxes it keeps off, its kind (a town, a hamlet or a small place), its look, its seed and how much of it is built.
2. **The roads in** (`costs.rs`, `ways.rs`): from each way in, the least costly way to its head over a grid of 16
   headings, a step costing more the steeper it climbs (1 + 40 x slope squared), 30 more past the way's steepest and 60
   more on water, and 3 m for each sixteenth of a turn, so a road climbs a hill in switchback legs. The grid's cells are
   6 m, wider for a city so its edge keeps within 150 cells of its middle. The way is thinned where its heights allow
   and its corners cut where the cut climbs no steeper, each only where the line stays off what its search kept it
   off (what the site keeps off, by half the way's width, and water); elsewhere it keeps the searched points. A road is
   16 m wide and climbs at most 0.12; a street 6 m and a lane 3.5 m, both at most 0.22.
3. **The streets and lanes** (`streets.rs`): marched off each way every 32 m, 8 m a step, each step turned toward the
   contour as the ground steepens, as World 2.0's are; a march stops at water, past its steepest, at the reach, near
   another way, at the heart, at what the site keeps off, or at a district's border. Streets leave the roads, lanes
   leave the streets, and in a city lanes leave lanes too.
4. **The plots** (`plots.rs`): rectangles both sides of every way, 8 to 14 m wide and 10 to 18 m deep, 1 m back from
   its edge and turned to it, kept off the ways, off each other, off the heart, off what the site keeps off and off
   water.
5. **The buildings** (`built.rs`, `standing.rs`): services first, then each plot by its district's shares
   (`districts.rs`), built by a chance that thins from the heart out to the reach, less along the roads in and by the
   harbour; a plot left unbuilt is a garden. Each building is the largest plan of its kind and look the plot holds
   (`plan_library.rs`), its door turned to its way and pulled forward until it stands no more than 4.5 m from the
   way's edge. A kind no plot holds stands as a house, or the plot stays a garden. A city's dense middle, within a
   0.22 of its reach of its heart (some 615 m in a port city), is built first in rows (`rows.rs`): along each side of
   every way there, each building laid to its plan's width against the last so their side walls stand together, two
   storeys or more where a plan of its kind stands so, shallower or through to the way behind where the block is narrow,
   and now and then a bench or a trough on its doorstep; its streets leave their way 44 m apart, not 32. Every plot
   there is then built where the rows left room. Each run of row buildings standing together is a terrace, which the
   page draws far off as one mass ([[Cities]]).
6. **The footings** (`footings.rs`): a building's floor stands 0.15 m under the highest ground beneath its walls, on a
   plinth where the ground under it spans 0.6 m or less and on a stone podium up to 6 m; past that its plot is a
   garden. Stairs climb to a sill standing more than 0.4 m off the land before its door, their foot on the land where
   they end, short of the edge the door fronts; where they would not fit before that edge the plot is a garden.
7. **The yards** (`yards.rs`, `outposts.rs`): a market square of 24 by 20 m on ground spanning no more than 4 m, open
   on its way, with a well, stalls in two rows facing in and shops behind it and down both sides facing it; a
   hamlet's green with its well toward its edge; fields fenced on all four sides; graves in rows along the contour
   behind their chapel.

### Its services and districts

A town stands up to three market squares 150 m apart, a tavern nearest its heart, a temple on its highest ground (a
hamlet's chapel where no temple fits), a hamlet's shop, and three warehouses nearest the harbour. Each district then
takes its share of the rest, out of ten a plot at a time: a market shops 5, taverns 2, houses 3; the nobles a palace 1,
manors 3, a bank 1, a library 1, houses 4; the temples a temple 1, a chapel 1, graves 2, houses 6; the guilds halls 3,
shops 3, houses 4; the harbour taverns 2, shops 2, warehouses 3, houses 3; the rest houses 7, shops 2, a tavern 1.

### A hamlet and a small place

A hamlet's ways in are streets, its first two joined into its spine through its green; lanes branch off only where its
reach is 100 m or more. A farm, a keep, a graveyard, a coven, a shrine and a ruin each grow at the end of one path from
their first way in: a farm its farmhouse, a barn beside the path and fenced fields along it; a keep its tower inside a
curtain wall 8 m out, open where a way crosses it, its yard's pieces inside; a graveyard its chapel with graves behind
it; a coven six huts round a clearing, their doors facing in; a shrine its offerings; a ruin its rubble. A cave grows
nothing: its mouth is its set piece ([[Layouts]]).

## Kinds, looks and plans

A building's kind is one of our own keys (`kinds.rs`): a house, a tavern, a shop of one of nine trades, a temple, a
chapel, a hall, a bank, a library, a palace, a manor, a farmhouse, a barn, a tower, a shrine, a hut or a warehouse
([[Our Own Keys for Materials, Places and Items]]). All but barns, towers and warehouses are walked into, and a
building is furnished by its kind ([[Layouts]], "The rooms").

A town wears one look, by its continent's biome (`looks.rs`; [[Each Town Keeps One Look, Suited to Its Climate]]):

| Look | Biomes | Houses | Temples, halls and the like | Roofs | Storeys |
|---|---|---|---|---|---|
| Temperate | temperate coast, woodland | plaster and timber | stone blocks | slate or tiles | 1 to 3 |
| Mountain | highland, steppe, tundra | rubble | stone blocks | slate or shingles | 1 to 2 |
| Desert | desert, savanna | sandstone | stucco | most flat, else tiles | 1 to 2 |
| Swamp | rainforest, swamp | planks | brick and timber | thatch or shingles | 1 to 2 |

Each look holds every kind at three sizes, spread over the kind's range, and four variants of each, their plans made
once in memory (`plan_library.rs`) and written for the page ([[Town Library]]).

## Where it stands

- **A port city** ([[Cities]]) grows its town over its footprint, 12 m inside its wall, its roads in from the gates
  and from beside the harbour each to its own forecourt at the foot of its flight up to the platform, off the plaza,
  the forecourts and the flights. Its ground is read once on a 16 m lattice and blended between. The buildings and
  yards' props stand as the plan's pieces; plinths and podiums stand as solids running 3 m under the lowest ground,
  and stairs and walls as solids too. Every plot of a city is built but for its thinning, so it keeps about the
  number of houses the owner asked for
  ([[Village Houses Face Their Street, the Port Cities Keep Today's Number, and Roofs Snow on Snowy Heights]]).
  A ruined city grows its town the same way and is then laid in ruins.
- **A patrol area's village** ([[Layouts]]) grows from a site of its own: its middle, its reach, a way in toward each
  area its paths will join it to, and a seed of its name; the land off the section's dry claimed ground counts as wet.
  Each building is then seated on the land, turned to face its street with its rooms turned inside it. A hamlet on
  heights climbs its hill street by street ([[A Hamlet on Heights Climbs Its Hill Street by Street]]): its lowest
  lane a step over its main street, each lane further up the hill a step over the highest below it where its ground
  stands half a step higher ([[Layouts]]).
- **The page** draws the buildings as forged models from the plans, each footing with its house: near, the
  building's model carries four stone walls 9.5 m deep under its floor; further, a footing deeper than 3.5 m adds
  one stone mass. The ways and squares are painted on the land: a road and a market as paving, a street, a lane and a
  field as earth, a green and a clearing keeping the land's own ground, within 2.5 km of the eye; a way fades to half
  strength as a pixel spans 3 to 12 m of ground and out by 60 m, so the streets still read from the plaza and the
  air. The wild is kept off the ways, squares and buildings as far as its crown reaches. In a city's dense middle
  every street, lane and market is cobbled, each road in laid with large flags, and the yards round its buildings
  packed earth, and the wild grows only in the gardens; past it toward the wall the land keeps its own grass and its
  wild, its streets trodden earth ([[The Cities Look Detailed and Like an Actual City, as Claude Builds Them]]). A roof
  takes its snowed twin where its floor stands at or above the land's snow line less 100 m ([[Procedural Textures]]).

## Limits

- A road in over ground steeper everywhere than about 0.27 takes the least climbing way there is, steeper than a
  road's steepest.
- The city's ground under its buildings is blended over 16 m, up to about half a metre from the land's own; wet ground
  keeps the town up to 16 m off broad water, and its rivers are read from the land's own lines.
- Water narrower than 2 m may slip between a plot's reads.
- Steep ground leaves many plots as gardens, so a town on a steep hill stands fewer buildings.
- The ways are painted only within 2.5 km of the eye, and follow the land under them, not their own heights.
