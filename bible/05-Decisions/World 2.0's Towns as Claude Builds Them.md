---
type: claude-calls
date: 2026-12-01
status: in force
---
# World 2.0's Towns as Claude Builds Them

Claude's calls in building [[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]],
on the owner's autonomy ("do everything to 100%"). Each is the owner's to change.

DFO's World 2.0 is the specification, read as [[Porting from DFO]] asks: its generator (`src/world/gen2/settle/`) and
its tables of styles, settlement types and prefabs (`gen2/data/`), at `webdev689/dfo-online-reference` commit
`4383c9cb`.

| Call | Chosen | Why |
|---|---|---|
| Where World 2.0 grows | At a block's scale: its stages after the districts (lanes, plots, buildings, yards) lay each 102.4 m square of 16 x 16 ground tiles, and the city's own World 2.0 stages (footprint, ways in, districts, terraces, walls, ramps, landmark, plaza) and the layouts' placing of villages stay as they are | Every system that stood a block (the city's cells, the patrol areas' villages, the page's drawing, the ground, the street lamps, collision and the walk-in buildings) stands World 2.0's own blocks unchanged |
| The town library | Laid once by `crates/town` and written to `content/world/town/` (an index, a file a family, the buildings' plans), held to the generator by its test: 17 families, 140 blocks, about 850 buildings | The server and every browser read the same files, so they agree to the bit without generating anything at run time ([[Agree to the Bit]]) |
| The families | Houses, a tavern, shops, a market square, a temple, a guild hall, great houses, a palace, a bank, a hamlet in one block, a farm, a ruin, a keep, a graveyard, a coven's clearing, a shrine and a cave's mouth, under four-letter keys of our own; the districts and the patrol areas ask for them as they asked for Daggerfall's | World 2.0's settlement types and prefab roles, as the towns used them |
| The lanes | A lane through each block from the middle of one edge to the middle of the other, bending up to 9 m, with side lanes to the other edges; a path to the middle in the wild | Lanes meet their neighbours' at the edges, as World 2.0's streets join |
| The styles | World 2.0's laws (lane widths, plot sizes, setbacks, storeys, roofs) at a town's, a village's and the wild's scale, under no culture's name | No name of Bethesda's ([[Own Work]]) |
| A building | Its plan made from its plot in the forged buildings' form: storeys of 3.2 m, a pitched roof (gabled or hipped by its seed) or a flat one with a parapet, a ledge round three sides, a balcony over its door on an upper floor, a lower wing behind; drawn by the Building Forge and walked into and furnished as every walk-in building is | Our own buildings, drawn and furnished by the code that already draws and furnishes buildings, so no mesher of DFO's comes over |
| A building's key | Its model id, from 1,000,000,000 in the library's order | Nothing saved names a town building: homes are kept by their own keys (`west-1`) |
| Their materials | The game's own texture archives: eight wall sets (1060 to 1067, each its walls and its window), a roof set (1069) and a door set (1074), painted by the painters the game has | Our own keys, not Daggerfall's texture numbers ([[Our Own Keys for Materials, Places and Items]]) |
| The yards' props | The forged props: market stalls, fences, gravestones, a ruin's rubble, a keep's and a shrine's pieces, a cave's stones | The decision names the town blocks and the buildings, not the props |
| A cave's mouth | The dungeon's mound or cave mouth in the block's middle, at the height the server stands it (`room::entrances`) | The server's entrances stand where the blocks stand them |

## Not settled by this

- What each town's buildings look like beyond these walls and roofs: the port cities keep their own design and motif
  ([[Every Island Is Seen Whole and Reached by Nodes]]); a style of the owner's choosing is the owner's.
- The props in the streets and the furniture in the rooms: the forged props are Daggerfall's models measured
  ([[Forged Models]]), and this decision names the town blocks and the buildings, not them.

Links: [[Cities]], [[Layouts]], [[Town Library]], [[Pick - World 2.0 Settlements]].
