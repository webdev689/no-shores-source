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
| Snow | A snowed set of each wall and roof set, worn by a town whose land lies under snow | The owner's "on snowy heights now" |
| Street lamps | Laid along the ways by the city, both edges of a road and one side of a street, clear of doors and props | Every street lit, as the owner's "street lamps along the avenues and streets" |
| The villages | A hamlet along a spine street between its ways in, side lanes for a larger one; a farm, a keep, a graveyard, a coven, a shrine and a ruin each grown round its own yard; a cave's mouth keeps its set piece | The patrol areas' kinds as the owner named them |
| The seeds | Each town's from its own name; never chosen to make a test pass | A test that holds at one seed only hides a fault |

## Not settled by this

- The props in the streets and the furniture in the rooms: DFO's Prop Forge builds them in code to the measures of
  Daggerfall's models ([[Forged Models]]). Told so, the owner answered "These are our models I thought"; they stay as
  they are.

Links: [[Cities]], [[Layouts]], [[Town Library]], [[Pick - World 2.0 Settlements]].
