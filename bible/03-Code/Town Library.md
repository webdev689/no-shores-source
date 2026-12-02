---
type: reference
code:
  - content/world/town/index.json
  - crates/town/src/plan_library.rs#plans_library
  - crates/town/src/plans.rs#plan
  - crates/town/src/bin/town_library.rs
  - crates/town/tests/plans.rs
---
# Town Library

`content/world/town/` holds the plan library: every building a town may stand, by look, kind and size, in the form
the page's drawer reads ([[Towns]], [[Forged Models]]). `crates/town` makes the same plans in memory
(`town::plans_library`), so the bake and the land's worker read no file to grow a town; the page reads the file to
draw what they grew. The files stay in git beside the tool that writes them ([[The Town Library Stays in Git]]).

## Files

- `plans.json`: every plan by model id, from 1,100,000,000, one a line, in the forged buildings' form: its box, its
  grid of 0.4 m squares, its wings (each its eaves, ridge, rectangles, and whether it is a platform), its walls,
  window, roofs and door pictures, and its door.
- `index.json`: what every field means; each look's wall sets, roofs, share of flat roofs, pitch, storeys and the
  biomes whose towns wear it; each kind's key, its plans' key and whether it is walked into; and each look's plans
  by kind as `[id, width, depth, storeys]`, smallest first.

## How they are written

`cargo run -p town --bin town_library` takes away the folder's `.json` files and writes both from
`plan_library::plan_texts`. The test `crates/town/tests/plans.rs` holds each committed file to what the tool writes,
byte for byte, and fails on any other file in the folder; a change to the plans is made in the crate, then the tool
is run. The same test holds every plan's wings within its grid and apart, a rear wing a storey lower than the main
one, a ledge against the walls, the eaves within the box, a roof flat or rising at least 0.6 m, every look and kind
at every size, and each look's walls its climate's.

## A plan

A plan is made from its shape (`plans.rs`): its kind's ground at its size, storeys of 3.2 m within its kind's and its
look's, and by its own draws (seeded by its id) a balcony over its door on an upper floor, a ledge round its other three
sides, and a lower wing behind, a storey lower, only on two storeys or more and where 8 m or more stands behind its
front. A main wing of two storeys or more needs 7.2 m along its longer side for a walk-in's stair: where it runs
shorter, the plan gives up its ledge, and where that is still not enough it is widened to 7.2 m. Its front is its -z
side, where its door opens. A pitched roof rises at least 0.6 m, which the Building Forge
gables or hips by the building's seed; a flat one has a parapet. Its box takes in a 0.4 m square of open ground round
its walls, so the drawer runs its eaves out 0.3 m over it.

Its walls, window, roofs and door are the game's own texture sets: seven wall sets (1060, 1061 and 1063 to 1067, each
its walls in records 0 and 1 and its window in record 3), the roofs (1069) and the doors (1074), painted by the game's
own painters, the roofs' snowed twin 1569 on snowy heights ([[Procedural Textures]]).

| Look | Houses | Temples, halls and the like | Roofs (records of 1069) |
|---|---|---|---|
| Temperate | 1060 plaster and timber | 1061 stone blocks | 0 slate, 1 tiles |
| Mountain | 1064 rubble | 1061 stone blocks | 0 slate, 2 shingles |
| Desert | 1067 sandstone | 1063 stucco | 1 tiles, three in four laid flat |
| Swamp | 1065 planks | 1066 brick and timber | 3 thatch, 2 shingles |
