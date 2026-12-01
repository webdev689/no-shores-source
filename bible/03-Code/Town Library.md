---
type: code
code:
  - content/world/town/index.json
  - crates/town/src/lay.rs
  - crates/town/src/plans.rs
  - crates/town/src/families.rs
  - crates/town/src/grown.rs
---
# Town Library

`content/world/town/` holds the town library: World 2.0's blocks of our own, laid once by `crates/town` and written
by `cargo run -p town --bin town_library`, its test holding the files to the generator
([[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]],
[[World 2.0's Towns as Claude Builds Them]]). Each block is a 102.4 m square of 16 x 16 ground tiles of 6.4 m: its
lanes, its plots along them, a building of our own on each plot and its yard. A city's districts fill their cells with
the library's blocks and a patrol area's villages stand them ([[Cities]], [[Layouts]]); the page draws them.

## Files

- `index.json` says what every field means, each family's kind, file and blocks under its key, and a row per block:
  its name, file and how many buildings and props it stands.
- One file per family, one block per line: `{"name", "buildings", "props", "ground"}`.
- `buildings.json`: every building's plan by model id (from 1,000,000,000), in the forged buildings' form
  ([[Forged Models]]): the only buildings the page, the bake and the land's worker read.

## The families

| Key | A block of | Where it stands |
|---|---|---|
| `HOME` | Houses along lanes | The residential, temple, guild and harbour districts; a hamlet's houses |
| `TAVN` | A tavern among houses | The market, harbour and residential districts; a hamlet's tavern |
| `SHOP` | Two shops among houses | The market, guild, harbour and residential districts; a hamlet's shop |
| `MRKT` | A paved market square, its stalls, and shops round it | The market and harbour districts |
| `TMPL` | A temple and its yard | The temple district; a hamlet's temple |
| `HALL` | A guild hall among houses | The guild district |
| `MANR` | Great houses and their gardens | The noble district |
| `PALC` | A palace and its gardens | The noble district |
| `BANK` | A bank, a library or a gem store | The noble district |
| `VILL` | A hamlet in one block | A hamlet of one block |
| `FARM` | A farmstead, its barn and its fenced fields | A farm |
| `RUIN` | A ruin's broken stones | A ruin |
| `KEEP` | A keep's tower and its yard | A keep |
| `GRVE` | A graveyard round its chapel | The temple district; a graveyard |
| `COVN` | A coven's clearing | A coven |
| `SHRN` | A wayside shrine | A shrine |
| `CAVE` | A dungeon's mound or cave mouth | A cave's mouth |

## Frame and fields

| Field | Meaning |
|---|---|
| x, y, z | Metres east of the block's west edge, south of its north edge, and up from its ground |
| yaw | Degrees clockwise from north, turning a model's +z (its forward: x right, y up, z forward) towards east |
| `buildings` | `[modelId, x, y, z, yaw, buildingType, record]`: a building's plan is `buildings.json`'s under its id; its door is in its -z face, toward its lane. 0 to 13 are shops and halls, 14 a temple, chapel or shrine, 15 a tavern, 16 a palace, 17 to 20 houses (all walked into), 21 a barn and 22 a keep's tower |
| `props` | `[modelId, x, y, z, yaw, scale]`: a forged prop, its lowest point on the ground; a cave's mouth at the height the server stands it |
| `ground` | Base64 of 256 bytes, the 16 x 16 tiles row by row from the north-west tile. A byte is the tile's record, plus 64 for one quarter turn and 128 for two: 1 dirt (the lanes), 2 grass, 10, 11, 12 and 51 the edges between them by their corners, 46 a market's paving, 54 a farm's ploughed field |

## The buildings

A building's plan is made from its plot (`plans.rs`): storeys of 3.2 m, a pitched roof the Building Forge gables or
hips by the building's seed, or a flat one with a parapet; a ledge round three sides; a balcony over its door on an
upper floor; a lower wing behind. Their walls, windows, roofs and doors are the game's own texture sets: eight wall
sets (1060 to 1067, record 3 each one's window), the roofs (1069) and the doors (1074), painted by the game's own
painters ([[Procedural Textures]]).

## Grown towns

`grown::grow` grows a town on its own ground, not yet called by the cities or the layouts. It finds its roads in
by the least climb, marches streets along the contour and lanes off them, and turns plots to every way. Services
come first: a market square ringed by shops facing it, with stalls and a well; a hamlet's green and well; a tavern
near the heart; a temple on high ground; warehouses by a harbour. The rest go by each district's shares, as many as
the site's built share holds, thinning toward the reach; the rest stay gardens. Each building is a plan from the
look's library with its door turned to its way and no more than 4.5 m from its edge. It stands on a plinth (0.6 m of
ground) or a podium (6 m), with stairs where its sill stands more than 0.4 m off its way; past that, its plot is a
garden. A farm, a keep, a graveyard, a coven, a shrine or a ruin stands at the end of its one path; a cave grows
nothing. The town returns its ways, plots, squares, buildings, props, stands (footings, stairs, walls) and quarters
(each way-side's run of plots).

## The seed

Each block's draws are seeded by its family's key, its number and the library's own seed (`town::SEED`). The layouts
answer any change of blocks across a whole continent: a hamlet's track leaves its block another way, a climb takes
another heading, a run no longer fits where it did. Of the first ten seeds tried, the chosen one met continent 1's
layout tests best; the layouts were then mended until every one of the rooms' tests held with it (their ways, stairs,
keeps, ledges and works kept clear of what the blocks stand). A change to the library is tried the same way:
regenerate at a few seeds and run the rooms' tests; what fails at every seed is the layouts' to mend, what fails at
some is the seed's.
