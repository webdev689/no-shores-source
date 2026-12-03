---
type: system
status: live
code:
  - client/src/models/model.ts#ForgedModel
  - client/src/models/tables.ts#BuildingTable
  - client/src/models/buildings.ts#buildingModel
  - client/src/models/buildings.ts#withoutDoors
  - client/src/models/buildingPlan.ts#buildingMasses
  - client/src/models/buildingPlan.ts#buildingBox
  - client/src/models/props.ts#propModel
  - client/src/models/propRoles.ts#PROP_ROLES
  - client/src/models/roomKit.ts#kitModel
  - client/src/models/doors.ts#withDoors
  - client/src/models/parts.ts#partBuilder
  - client/src/models/parts.ts#facePlace
  - content/world/town/plans.json
  - content/fixtures/forgedBuildings.json
  - content/forged/props.json
  - content/forged/roomkit.json
  - content/forged/parts.json
  - client/src/models/propParts.ts#partsOf
  - tools/forgedParts.mjs
---
# Forged Models

The buildings, props and room kit that Overlook's towns are built from, each made in code from a measured table: the
props and the room kit under their classic model ids, the buildings by the town's own plans ([[Town Library]],
[[Towns]]). They are DFO's Building Forge, Prop Forge and Room Kit ([[Pick - Forged Models]]), brought
over whole with the Daggerfall measures and texture archives their plans are built on
([[Every Island Is Seen Whole and Reached by Nodes]], an exception to [[Own Work]]). Each builds DFO's shape to the bit,
but where the owner had a fault fixed: the well house (props 43202 and 43204), whose posts run up to carry its ridge
where DFO's stop at the eaves ([[The Well House's Roof Is Fixed]]); a sign's board, which wears its picture once; a
prop as drawn, which closes its undersides ([[The Patrol Zone's Drawing Faults Are Fixed]]); and a slope's picture,
laid down its fall, a ruin's walls a hand inside its plinth and a door's sill a centimetre over its floor as drawn
([[The Saltgrass Downs' EDZ Pass as Claude Builds It]]).

## The tables

`content/forged/` holds three tables, keyed by classic model id, and `content/world/town/` the buildings':

| Table | Pieces | What it measures |
|---|---|---|
| `content/world/town/plans.json` | 768 | The box, a plan of wings on a 0.4 m grid (each wing's eaves, ridge and rectangles, whether it is a platform, and a balcony's underside), the pictures the walls, roofs and glass wear, and the door, by model id from 1,100,000,000 |
| `props.json` | 434 | The box, the three pictures the piece wears most, its doors, a board's top cover, a canopy bed's bedding and a tall rock's relief |
| `parts.json` | 255 | The boxes a prop's drawn shape fills (14,671), for each piece its box alone does not keep to, written from the forge |
| `roomkit.json` | 751 | The box, the pictures, each face square to an axis as a rectangle on its plane, each sloped face as its triangles, and the doors |

A page fetches and parses the table it needs and hands it to the layer, which reads no file itself.

DFO's 387 buildings, measured from Daggerfall's, stand nowhere in the game
([[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]]). Their table is kept as
`content/fixtures/forgedBuildings.json`, a fixture the drawer's and the textures' tests build from, so the forge
keeps building every part of a plan (covered ways, steps, curved halls) the town's buildings do not use yet.

## The model

Every forge answers a `ForgedModel`: positions, normals, UVs and indices, its parts and its doors.

- **Frame**: metres in the model's own frame (a prop's the classic model's), y up, the floor near y 0.
- **Winding**: each triangle's (b - a) x (c - a) points along its normal, out of the solid.
- **Pictures**: a part is one picture, by archive and record (Daggerfall's, or the game's own sets from 1000),
  drawn as `count` indices from `start`.
  UVs count pictures: u across a face, v down it from the picture's top row. Most faces are laid at 40 texels a
  metre, so their UVs run past 0 to 1 and tile: sample with repeat wrapping, each face by its own plane: a wall by its
  run and its height, a flat face from above, a slope (a roof's, a pyramid's) along its eaves and down its fall, so a
  roof's picture runs from its ridge to its eaves on every slope (`facePlace`). A door's or a window's picture is laid
  once over it, and so is a sign's on each face of its board, upright and the right way round from that side
  (`once`).
- **Doors**: three corners, the normal, the type and the index saves match on: a prop's as measured, a town
  building's as its plan lays it.

## Buildings

`buildingModel` reads the plan as masses, one for each wing's rectangle, from the ground (or a covered way's
underside) to its eaves. It walls each side that stands in the open; a taller wing's wall rises over a lower wing's
roof. A pitched wing gets a roof, gabled or hipped by the building's own seed, its eaves out 0.3 m over open ground
with a soffit under them, and up to two chimneys. A flat wing gets a parapet; a wing a door opens onto is a terrace.
Windows are laid a storey apart along each wall, clear of every door and of a lower wing's gable whose end stands
in the wall, each its glass picture's window and frame
alone, without the wall the picture paints round it (`frameOf`, the textures' `windowFrameOf` in the city's climate):
2 m wide at the frame's proportions, narrower where a storey holds no more over its 0.9 m sill
([[Walk-in Windows Are Seen Through and Larger, Public Events Show on the Map, and So Does Every Player]]). An open
building's (one walked into) are holes through its wall, the window laid again on its room's lining facing in and its
panes clear, so it is seen through from either side; `openingsOf` says where they go through. `withoutDoors` builds a
model again with its faces whole and no door, for a town wall or gate that opens into nothing.

`buildingMasses` answers the same plan as solid boxes with the roof the forge puts on each (gable, hip or flat), its
ridge height and its ridge's run. A far view draws them and a collider can stand on them. `buildingBox` is the
building's box. Both use only + - * /, min, max and integer maths, so any engine reads the same numbers.

## Props

Each prop is one of 65 families (`PROP_ROLES`): a bed, a wardrobe, a shelf, a cart, a headstone, a rock, a temple.
A family builds from the piece's box, its pictures and its doors alone, from boxes, prisms, gables, pyramids, wedges,
logs, wheels and rocks. A piece with a door is turned to face it; shelves and the ladder that stand against a wall by
their +z side are mirrored. A rock's, a ruin's, a column's and a headstone's shape comes of the piece's own id. As
drawn its solids are closed underneath (`propModel`'s `closed`): a box keeps its bottom unless the family skips it, and
a gable, a pyramid, a prism and a wedge their bases, so a roof over open ground (a gazebo's, a well house's, a gate's
lintel) or a piece standing proud of a slope shows its underside from below, not the sky through it. DFO's open shape
is what the fidelity test pins and what a body meets.

## Parts

What a body meets of a prop is the shape it is drawn as, not its box ([[What a Body Meets Keeps to What Is Drawn]]):
`propParts.ts` cuts the piece's floor plan into columns 0.25 m across at most, each as high
as the piece's mesh reaches over it, and joins neighbouring columns into boxes of its own frame. A column's heights
are those of the faces crossing it, a gap lower than 1 m, as a dungeon's span holds a body, filled, an underside lower
than that taken to the floor, and what stands no higher than the layouts step over (0.45 m) left out; a column no body
reaches from outside, walled round, is filled to the floor, so a closed piece is solid and one with a door or a gap
stays open. Columns are joined whose tops lie within 0.25 m and whose undersides are both the floor or both overhead
within 0.5 m. A beached boat is so its hull, deck, deckhouse and mast, a signpost its post with its arms over a body's
head, a gate's arch its piers and bar. No part's top stands more than 0.45 m from the mesh (`propParts.test.ts`).
`node tools/forgedParts.mjs` writes every piece's parts into `content/forged/parts.json`, but for a piece its box
keeps to or one stepped over whole, and a test holds the file to what the forge builds; the rules read it with the
props' measures ([[Layouts]], "Boxes"). It is kept in git by the owner's word
([[The Meadow Art Is the Owner's, Its Tables Stay in Git, and the Grass Takes the Trees' Rain]]).

## The room kit

Each face is laid on its plan in its picture, anchored at the face's own top left. A wall that meets a floor takes a
skirting, and one under a ceiling a cornice, where the box leaves room.

## Doors

A piece's faces are cut clear of each door's passage: the space up to 4 m before it, a hand past its edges, from just
over its sill. A face 2 m or more out that looks back at the door, and a floor near the sill, are kept. The door's
picture is laid once over its face, and a frame of jambs, a lintel and a sill runs back into the piece and forward
through the cut, left out where it would leave the box. The room kit's doors stand in its faces already: they are
framed only. A building walked into has no door pictures: its doorways are cut through the wall they stand in, from
half a metre before each door's face to half a metre past it (a measured door can be set back in its wall, and its
normal points in or out), so a doorway is open from outside as well as from inside.

## Limits

- Normals and door frames use the platform's hypotenuse, and prisms, rocks and round pieces its sine, cosine and
  arctangent, as DFO's did. Another engine may round their last bit otherwise. The fidelity test pins Node's bits.
- Building DFO's 387 buildings takes about 0.6 s in Node, the props 0.05 s and the room kit 0.1 s. Build a model when
  a town needs it and keep it. DFO's buildings run from 10 to 5,344 triangles, 206 in the middle.
- The props' and the room kit's pictures are Daggerfall's archives and records; the town's buildings wear the game's
  own (1060, 1061, 1063 to 1067, 1069 and 1074). Swapping them by climate is not part of this layer.
