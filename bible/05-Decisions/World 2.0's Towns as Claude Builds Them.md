---
type: claude-calls
date: 2026-12-01
status: in force
---
# World 2.0's Towns as Claude Builds Them

Claude's calls in building [[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]] and
[[The Towns Grow Along Their Ground Before Their Pull Request Merges]], on the owner's autonomy ("do everything to
100%"). Each is the owner's to change.

DFO's World 2.0 is the specification, read as [[Porting from DFO]] asks: its town generator
(`src/world/gen2/settle/settlementGen.js`) and its tables of styles, settlement types and prefabs (`gen2/data/`), at
`webdev689/dfo-online-reference` commit `4383c9cb`.

| Call | Chosen | Why |
|---|---|---|
| Where a town grows | `crates/town` grows each town from its ground when its landmass is laid, by the same Rust in the bake (the server) and the land's worker (the page): ways in, streets, plots, buildings and yards. The city's own stages stay (its footprint, gates, harbour, walls, landmark, plaza, social space and hub); its grid of cells stays only as a survey of the ground and the page's drawing index, and only the landmark's base and each road's head keep a level | The server and every browser grow the same town to the bit ([[Agree to the Bit]]); Overlook's hub stands as it is |
| The ways | The roads in found as the least climbing way from each gate to the heart; the streets marched off them turning toward the contour, as World 2.0's do; a village's ways in run toward its neighbours | Streets that follow the ground, the owner's "hills, shore, roads in" |
| The plots | Rectangles both sides of each way, turned to it, kept off the ways, the water and each other; the wedges a bend leaves are yards | A plan of rectangular wings stands on any of them, and the drawer already turns any building |
| A building | Its plan from the plan library, the one that fits its plot, its door to its street no further than 4.5 m from its edge (World 2.0's), on a plinth, on a podium of stone up to 6 m where the ground falls away, or left as a garden | No ground levelled past a building's walls |
| The plan library | Only the buildings' plans (no blocks), written by `cargo run -p town --bin town_library` into `content/world/town/` and held to the tool by its test ([[The Town Library Stays in Git]]); the Rust builds the same plans in memory | The page draws from the file; nothing is fetched to grow a town |
| Kinds | Our own keys (a house, a tavern, a shop of a trade, a temple, a chapel, a hall, a bank, a library, a palace, a manor, a farmhouse, a barn, a tower, a shrine, a hut, a warehouse), never Daggerfall's numbers | [[Our Own Keys for Materials, Places and Items]] |
| A building's key | None minted yet: each building carries where it stands along its street; a ledger of keys, as World 2.0's, comes once something saved names a town building | Nothing saved or sent names one: homes are the hub's doors, places are areas, chests and breakables are kept by their layout |
| The looks | A town's buildings wear its climate's walls and roofs: temperate plaster and timber with stone halls, slate or tiles; mountain rubble with stone halls, slate or shingles; desert sandstone with stucco halls, flat roofs or tiles; swamp planks with brick and timber halls, thatch or shingles ([[Each Town Keeps One Look, Suited to Its Climate]]) | The owner's sandstone, timber and stone, from the wall sets the game already paints |
| Snow | A snowed twin of the roofs alone (1569), worn by a building whose floor stands where the land's snow is at least half faded in (its snow line less half its 200 m fade); the walls and doors keep their own pictures | The owner's "wherever the land around it lies under snow", read as the land's own snow, drawn on the same heights the terrain draws it by |
| Street lamps | Laid along the ways by the city: every 25.6 m on both edges of a road, every 22 m on one side of a street, 0.8 m in from the edge, 2 m clear of every building and door, 0.6 m of every prop and 12 m off the plaza | Every street lit, as the owner's "street lamps along the avenues and streets"; a road's spacing the avenues' lamps had, a street's a little closer on one side |
| The villages | A hamlet along a spine street between its ways in, side lanes for a larger one; a farm, a keep, a graveyard, a coven, a shrine and a ruin each grown round its own yard; a cave's mouth keeps its set piece | The patrol areas' kinds as the owner named them |
| The seeds | Each town's from its own name; never chosen to make a test pass | A test that holds at one seed only hides a fault |
| A warehouse | A kind of its own, by the harbour, not walked into | It holds goods, not people, as a barn does; the walk-ins stay homes, trades and halls |
| Gems | A shop's trade, not a kind of its own | A gem store is a shop as the others are, and one kind fewer to plan |
| A kind's plans | Three sizes a kind in each look, spread evenly over the kind's range, and four variants a size sharing its box | A plot finds a size that fits; the variants vary the roof, the door and the massing; 768 plans stay small |
| A plan's box | A 0.4 m square of open ground round the walls, a rear wing a storey lower and only on two storeys, a ledge round its notch, a pitched roof rising at least 0.6 m | The drawer runs eaves out only within the box, and lays a roof rising 0.5 m or less flat |
| The wall sets | Seven worn: the brick set (1062) no look wears is not painted | No building wears it |
| A market's stalls | A counter (41126), a canopy (41002) and carts (41214, 41239, 41241), in two rows facing in | The props' roles (`propRoles.ts`) name them a counter, a canopy and carts; 43725 and its kin are signposts |
| A coven's pieces | Its clearing's pieces without 41217 | A 25 m piece no clearing holds |
| A well | 43204 stands with its origin at the ground; a green's well toward its edge | Its shaft hangs 6 m below its origin; the green's middle, where an escort arrives and a ward stands, stays open |
| The districts' mixes | Out of ten, a plot at a time: a market shops 5, taverns 2, houses 3; the nobles a palace, a bank and a library 1 each, manors 3, houses 4; the temples a temple 1, a chapel 1, graves 2, houses 6; the guilds halls 3, shops 3, houses 4; the harbour taverns 2, shops 2, warehouses 3, houses 3; the rest houses 7, shops 2, a tavern 1 | Each district's own trade first, with houses among it everywhere |
| A temple or a chapel | A hamlet stands a chapel where no temple fits | A hamlet keeps a place of worship on ground too small for a temple |
| Gentle ground | A market square's ground spans 4 m at most; a plot whose stairs would not fit before its way is a garden | A market stands level; no stair runs onto a way |
| One path | A small place grows one path, from its first way in | One way to its door, as a farm or a keep is reached |
| A small place's heart | 4 m past its middle, away from its first way in; its path runs through the middle to its building beyond | An escort arrives and a ward stands at the middle, which stays open |
| A city's houses | Lanes off lanes, and every plot built but for the thinning | To reach about the houses the owner asked for (the port cities' test holds each within a quarter of the houses the blocks stood) |
| A city's ground | Read once on a 16 m lattice over the reach and blended between; wet where any node round a point is wet | A city's many thousand reads cost a few multiplications each; the city is seen, not walked |
| A road onto its forecourt | A ramp from the ground where the road crosses the forecourt's edge to its level, six metres to the metre of rise, the retaining wall cut for it | The roads stand on the land, the forecourt on its level; a body walks from one to the other |
| Where a village's paths end | A hamlet's at the point of its streets nearest its middle and 3.25 m clear of every building; a small place's at its middle, the open ground its lane runs through to its building beyond; a ring of three or more buildings round the middle (a coven's huts) at its rim | A track never ends on a lane narrower than itself, nor threads between huts, and the middle stays open |
| A walk-in's walls | Walled, for what stands against it, where no door of its plan opens out through that wall | Its linings are open at its windows, so no wall would ever count |
| A raid's ground | Reaches its hamlet's middle | The held map marks it there |
| A cave's mouth | Turned by its own model's door to face its way | Each mouth model opens its own way |
| The green | Painted neither paving nor earth: it keeps the land's ground, as a clearing does | A green is grass |
| A footing | Drawn with its house: four stone walls 9.5 m deep under its model; a mass only for a footing deeper than 3.5 m | Ten triangles a plan, not twelve a building, and nothing floats near |
| The wild round a town | A wild tree, bush or rock is kept as far off a town's ways, squares, pads and buildings as its kind's widest crown reaches at its size, not only by its trunk | Measured in Overlook, over a third of the wild's tall plants stood with a crown through a house or over a street |
| A city's dense middle | Within 0.22 of its reach of the landmark's middle, some 615 m in a port city, every way is built along both sides in rows: each building laid to its plan's width against the last, its side walls standing against its neighbours', two storeys or more where a plan of its kind stands so; where the room behind is too little for two rows back to back, one runs through to the way behind; the plots there then fill what the rows left. Past it three plots in four are built, thinning to a little over half at the wall, so each port city still stands about its count | The owner's "make it look detailed and like an actual city" ([[The Cities Look Detailed and Like an Actual City, as Claude Builds Them]]): grown Overlook stood its houses detached, about one to 1,700 m² over the whole wall, where main's blocks stood them packed; a test holds 85% of each street's and road's length there fronted within 2 m, and neighbours wall to wall |
| A dense middle's streets | 44 m apart off their way, 32 m elsewhere | Room for a row each side of every street, back to back with the next street's, and yards between |
| A city's ground | In the dense middle every street, lane and market paved in cobbles, each road in laid with large flags, and the yards packed earth within 8 m of each building; elsewhere the land's own grass, its gardens and fields, its streets past the dense middle trodden earth; the wild grows in the dense middle only in its gardens, past it as on the land | The earth inside the whole wall read as a mud field over 36 km², and a disc of it as a field where no house stood; earth and stone belong where the city stands |
| A road in's paving | 4 m past each side of the road: flags in the dense middle, paving past it | A cart's width of stone either side, so a road reads as a paved way through the town |
| A hamlet's streets on heights | Each lane runs level 20 m off the spine, ramps up no steeper than a track, then runs on with its houses on a terrace; the houses a ramp would stand beside give way | The owner's "streets step up" ([[A Hamlet on Heights Climbs Its Hill Street by Street]]), keeping every door on its own ground |
| How many steps a hamlet climbs | Several: its lanes taken from the lowest on the hill up, the lowest one step (0.08 of the massif's height) over the spine, each further up one step over the highest lane below it where its houses' ground stands at least half a step higher, else at that lane's step; a lane whose stretch cannot hold its ramp stands at the highest step its ramp reaches | The owner left the number of steps to Claude ("Your choice"); several steps follow the decision's words, each street "a little higher than the one below" |
| A row's doorsteps | About three buildings in ten stand a bench or a trough in the metre before their front, at its end away from the door | The street's frontages dressed as a lived-in town's, with the props the game has; a cart is too long for a doorstep and stands in the markets, and a crate draws 130 triangles to a bench's 40 |
| A market's well | The well house (43202) in its middle | The smaller well's box is mostly its shaft, and the page drew it as its roof lying on the paving: the dark slab in the market's middle |
| A lamp by a row | 2 m from a building's walls, read as 0.4 m inside its box | A row stands a metre back from its way, its walls a cell further; a lamp 0.8 m in from the edge stands 2.2 m from them |
| A terrace far off | Up to fourteen row buildings standing in turn within 2.6 m of each other and turning no more than 14 degrees drawn as one mass and one hull, along the first's row, as deep as they stand on the mean and walled to their mean eaves | The owner's "like an actual city" from afar: one roof line down a street, and a dense middle's thousands of buildings cost the frame no more than main's blocks did |
| The whole tier | Forged models out to 260 m of the eye (700 m before), masses past it; a terraced house's sides blind | From the plaza looking north the rows stand some 640 models within 260 m, where the town before them stood 182 within 700 m; the port's frame (portBudget.test.ts) holds within a quarter of main's only so |
| A city's wall | At most 2,800 m from the landmark (3,456 m before), the footprint's rays, its gates where the roads in cross it, its avenues and the ruined cities following; inside it the town built close to the wall, thinning toward it | The owner, shown v9: "where are the walls?": the wall stood some 2 km past where the outskirts thinned out, in no picture; now its houses stand to within a street of it, and each port city still stands about its count (0.89 to 0.92 of the blocks') |
| The wild past a city's dense middle | Trees, bushes, flowers and grass on the open land inside the wall as outside it, kept only off the ways, buildings, squares and pads; in the dense middle only in its gardens | The owner, shown v9: "the open land around it has no flora" |

## Not settled by this

- The props in the streets and the furniture in the rooms: DFO's Prop Forge builds them in code to the measures of
  Daggerfall's models ([[Forged Models]]). Told so, the owner answered "These are our models I thought"; they stay as
  they are.

Links: [[Towns]], [[Cities]], [[Layouts]], [[Town Library]], [[Pick - World 2.0 Settlements]].
