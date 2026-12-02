---
type: decision
date: 2026-12-02
status: in force
---
# The Patrol Zone's Drawing Faults Are Fixed

> "In the patrol zone there seems to be a lot of pop in issues, the mountain side textures are moving, a lot of
> geometry is missing parts, signs are textured wrong, you can see through props with roofs. Etc
>
> Please take autonomy, be thorough and fix any and all issues. Come back when this is 100% complete"

## What it settles

- The faults the owner names in the patrol zone are fixed: things popping in, the textures on the mountainsides
  moving, geometry missing, signs wrongly textured and props with roofs seen through ([[Game]], [[Layouts]],
  [[Modules]], [[Forged Models]]).
- The forged props differ from DFO's where those fixes ask it: a sign's board and a prop's undersides as drawn. The
  Prop Forge's pin to DFO's props moves for the signs, as it did for the well house
  ([[The Well House's Roof Is Fixed]]).

## Claude's calls

| Call | Chosen | Why |
|---|---|---|
| Missing geometry | The layouts' city is built once the modules its own solids stand have come, those fetched ahead of the rest (`loadModulesFirst`), not once every module the world has has come | It waited for all 773 meshes (about a minute on a first visit, measured headless), so the veil lifted after its 20 s on a zone with no building, prop or rock, and all of it popped in later |
| Pieces far off | The layouts' city changes its tiers at twice a port city's distances: its pieces stand whole to 1.4 km, faded out over 1,120 to 1,400 m | At 560 to 700 m a hulk, a ruin or a tent across the open downs faded in where it was plainly seen; a patrol zone's pieces are few |
| A mesh that failed | Asked for again 20 s on, and each city that stands its module (a port city or the layouts') built again once it comes, no other (`modulesMended`, [[The Saltgrass Downs Gets a Design Pass Toward Destiny 2's EDZ Look]]) | A module short of a group was drawn short of it for the rest of the visit |
| The land's mesh | Its rings' vertices slide onto the next ring's grid by their distance from the eye, not from their ring's middle (`morphOf`) | The middle jumps two quads at a time, so a far hillside jumped a sixth of its slide at a step as the eye walked |
| The ground sampled round the player | On whole steps of the world, the 4 m close-up and the 16 m middle ground alike (`latticeCorner`) | Sampled again every 400 m and 1.5 km on points a few metres off the last, every cliff shifted and every plant on it was scattered anew |
| A cliff's strata | Run by the height each pixel is drawn at, not the ground's under its map point | Where a far ring's triangle spans a cliff, the strata rode up and down the face as the mesh slid |
| A sign | Its board wears its picture once on each face, upright and the right way round from that side, its edges wood | The picture, a framed board with its device in the middle, was tiled at 40 texels a metre from the model's origin, so its frame and device fell anywhere |
| A prop's undersides | Closed as drawn: a box's bottom, and a gable's, a pyramid's, a prism's and a wedge's base | A roof over open ground, or a piece standing proud of a slope, showed the sky through it from below |
| What a body meets | Kept to DFO's open shape, so no part moves | The undersides close what is seen, not what is stood against |

Links: [[Game]], [[Layouts]], [[Modules]], [[Forged Models]], [[Nature]].
