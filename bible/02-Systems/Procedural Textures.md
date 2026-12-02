---
type: system
status: live
code:
  - client/src/textures/picture.ts#paintPicture
  - client/src/textures/picture.ts#pictureUses
  - client/src/textures/catalog.ts#pictureSize
  - client/src/textures/climate.ts#climateArchive
  - client/src/textures/climate.ts#snowedArchive
  - client/src/textures/palette.ts#PALETTE_RGB
  - client/src/textures/portableMath.ts#pow
  - client/src/textures/finish.ts#finish
  - client/src/textures/render.ts#render
  - client/src/textures/recipes/walls.ts#paintWall
  - client/src/textures/recipes/rooms.ts#paintRoom
  - client/src/textures/recipes/things.ts#paintThing
  - client/src/textures/recipes/dungeons.ts#paintDungeon
  - client/src/textures/recipes/dungeonRock.ts#paintDungeonRock
  - client/src/textures/recipes/dressing.ts#paintDressing
  - client/src/textures/recipes/surfaces.ts#paintSurface
  - client/src/city/surfaces.ts#surfacesOf
  - client/src/textures/surfaceList.ts#swatchPicture
  - client/src/textures/rock.ts#hewn
  - client/src/textures/recipes/ground.ts#paintTerrain
  - client/src/textures/shipPictures.ts#shipPictures
  - client/src/ships/flagPictures.ts#flagPictures
  - content/world/town/plans.json
---
# Procedural Textures

DFO Online's procedural textures, brought over whole ([[Pick - Procedural Textures]],
[[Every Island Is Seen Whole and Reached by Nodes]]). They paint every picture the town's buildings, the props and the
room kit wear, and the ground's twelve tile sets, in code; the land, the islands at sea and the passages' hollows wear
the ground's tiles, and the islands' rock the caverns' layered wall ([[Island Drawing]],
[[The Islands and the Passages' Hollows Wear the Procedural Textures]]). The pictures are filed as Daggerfall files its
textures, by archive and record, at Daggerfall's sizes and in its palette, so every model's mapping holds. No texture
file is read. Props wear them, not flat colour ([[Props Wear the Procedural Textures, Not Flat Colour]]).

## The public calls

- `paintPicture(archive, record, frame, uses)` answers a picture, or null where nothing is painted: `width`, `height`,
  `rgba` (the top row first, every texel opaque) and `glass` (1 a texel for a window's panes, top row first too, or
  null for a picture with no window).
- `pictureUses({ buildings, props, roomkit })` reads the forged tables (the town's plans in `content/world/town/`, the
  props and the room kit in `content/forged/`) into what each picture is
  named for (`wall`, `roof`, `window`, `door`, `floor`, `ceiling`, `slope`, `prop`, `cloth`), carried to every
  climate's and season's turn of it. Within an archive that holds many kinds, the use chooses what is painted.
  `pictureArchives(uses)` lists the archives those uses name.
- `windowFrameOf(archive, record)` says where a window picture's window and frame stand in it, as its recipe lays them
  (a wall family's opening by its kind, a city's special walls' lattice, a thing's leaded window): what a building
  lays as its window ([[Forged Models]]).
- `shipPictures()` answers the five pictures a ship's parts wear ([[Sailing]]): hull and deck from the ship archive,
  spar, canvas and iron painted on the same surface and finish. `flagPictures()` answers a flag a side (a player's, a
  friendly ship's and the Grey Tithe's), 64 texels square: the side's ground over a faint weave, and
  the faction's emblem the plates show in its middle, two texels a pixel across and three down, so it stands square
  on a flag half again as long as it is deep; then one each flag a player may dress their ship in, its ground and its
  device in its ink, and one each emblem a player may wear, its sign on its own ground.
- `pictureSize(archive, record)` gives a record's size and frames from the catalog; `climateArchive` moves an
  archive to a climate (desert, mountain, temperate, swamp) and season (summer, winter, rain); `PALETTE_RGB` holds
  the 256 colours; `DRESSING_ARCHIVE` names the dressing in the desert's numbering.

## How a picture is painted

A recipe paints a surface at two sub-texels a texel side: each place a material, a tone and a relief. Walls and
rooms are families written as a few words per set (a face, a frame, corner stones, bands, a window); roofs, doors,
dungeons and the archives that stand alone paint by their kind, a signpost's and a signboard's boards filed among
stone and leaves (86.2, 86.3, 89.4) as a shop's sign is; the ground mixes four classes where they meet by its
climate's rules. A winter set is its summer one with snow, finished alike, so the two differ only where the snow lies.
An animated record's frames share one seed, so only the part that moves, a hearth's fire, changes.

The finish lights the surface from the top left with cast shadows, darkens hollows, ranks each material's places by
tone over its palette shades, and averages each texel's sub-texels to the nearest shade. A picture's seed is its
archive and record.

## The dungeons' sets

The painter paints five dungeon sets in each climate, each with the same five records: two wall strips, a floor, a
ceiling and a trim. Sets 22, 23 and 24 are masonry: rubble and brick walls, flagstones, framed slabs and cobbles.

- **Set 19, the mines**: rock hewn by picks, its chip scars and pick marks lit. One wall has a squared timber post
  spiked to the rock, the other is plain rock. The floor is packed earth with gravel and a few stones. The ceiling
  is lagging boards under a cap beam, with rock showing where boards are missing. The trim is a beam with iron nails
  and an iron strap.
- **Set 20, the caverns**: natural rock. One wall is layered beds, the other the same beds broken into tilted
  planes along fractures; both have a mineral vein and damp streaks. The floor is worn rock, sand and pebbles. The
  ceiling is rough rock with stalactite stubs along a crack. The trim is a rounded rock ledge.

Each climate has its own stone, as for the other sets: sandstone and grey timber in the desert, grey stone and dark
timber in the mountains, warm rubble and brown timber in temperate lands, green and dark stone in the swamp. The
caverns' veins are red in the desert, white in the mountains, rust in temperate lands and teal in the swamp, and
only the swamp's streaks run with slime.

Set 21, the dressing, is what the dungeons' built pieces wear: six pictures 64 by 64, as dense as a dungeon floor.
Record 0 is bones and skulls heaped over dark gaps, ivory to yellowed. Record 1 is carved stone: a band of runes between
two fillets over a panel of knotwork. Record 2 is a plain weave with an undyed border stripe, faded in patches and
frayed. Record 3 is rope, its strands laid on the diagonal. Record 4 is dark hewn rock with black coal seams and glints
of ore. Record 5 is hammered gilt brass, tarnished in the hollows. Each climate carves its own stone and holds the
caverns' vein as its ore. The cloth takes a dye of its land that stands off its stone: indigo in the desert, madder red
in the mountains, weld green in temperate lands, lichen purple in the swamp.

## The props' surfaces

Archive 1025 is the props' own: eight pictures 64 by 64 that tile, for the materials no other archive paints. Record 0
is wrought iron, hammered into facets, pitted, its pits weeping rust and rust bloomed in patches. Record 1 is bone,
its grain running one way with fine pores, yellowed in patches. Record 2 is an undyed plain weave, each thread its own
thickness, with slubs, faded faintly in patches, so its repeat never shows as squares from afar. Record 3 is wax,
clouded, with runs of drips and a few dents. Record 4 is fired clay, ringed by the wheel, flecked with grit and crazed.
Record 5 is bark, ridges split by wandering furrows. Record 6 is lime plaster, pale and even under a soft cloud, with
fine sand, pin-holes and a hairline crack. Record 7 is dressed stone, tooled smooth in bands of fine chisel strokes,
with no joint in it and a few pits.

The props' surfaces (`client/src/city/surfaces.ts`) are eighteen pictures in one small texture array every place
shares, painted once by the city's workers: boards (171.3), wrought iron, gilt brass (the dressing's 1321.5), bone, the
weave, wax, clay, bark, rope (1321.3), ashlar (109.1), rubble, grass and earth (the ground's 302.3, 302.2, 302.1),
lime plaster (1025.6), dressed stone (1025.7), flagstones (324.2), shingles (369.3) and leaves (89.0). Each is painted
as a detail: every channel over its own mean, laid about a middle grey, so a prop drawn in its own colour times the
detail keeps that colour and gains the surface; one whose texels stray less than a fifth from its mean is lifted to a
fifth (`asDetail`). The ashlar, dressed stone, rubble, flagstones and gilt keep their light alone, every channel alike,
so a stone's own flecks never stain what wears it and a gilt trim stays an even gold, brighter on its facets and darker
where they meet; the plaster keeps its light alone too, laid quiet at a twentieth of its mean whatever it was painted
at. Every cloth's dye wears the one weave. What wears them, and where a mesh has no uv how each is laid, is in
[[Modules]], [[Island Drawing]], [[Cities]] and [[Dungeons]]. A forged prop's plain swatch (archive 0 or 1, one palette
colour) is painted by the city's workers as the surface its colour reads as, a brown as boards, a light grey as ashlar,
a dark grey as iron and any other hue as the weave, in that colour (`swatchPicture`), its detail made as that surface's
is, so an ashlar swatch keeps its light alone; `paintPicture` itself still paints DFO's swatch one colour throughout. A
face that wears a swatch has its uv scaled as a model's buffers are laid (`swatchUvScale`), so the surface lies at the
texels a metre it lies at everywhere else. A city's solids' timber (a stall, a crate) is a layer of its own, apart from
the walls that wear the same picture, and lifted as a prop's is. A picture only forged props wear that strays less than
a fifth from its mean, as the ground's grass on a mound does, is lifted to a fifth about its own colour as the workers
paint it (`liftFaint`, `liftsFaint`); one a building's walls, roof, floors or doors wear too stays as painted, for the
props as for them. The game's buildings wear only the town's own sets, so every Daggerfall picture a prop wears is a
prop's alone and lifted where faint.

Daggerfall's archives 121 and 321 are arches, so No Shores files its own sets 1000 further on. The dressing is 1021 in
the desert, 1121 in the mountains, 1321 in temperate lands and 1421 in the swamp, and `climateArchive` turns it as it
turns a dungeon set.

The town's buildings wear the game's own sets ([[Town Library]], [[Towns]]): seven wall sets, 1060, 1061 and 1063 to
1067, each its walls (records 0 and 1) and its window (record 3; record 2 is left empty, as no building wears one), the
roofs (1069) and the doors (1074), their recipes in `recipes/wallFamilies.ts` and `recipes/things.ts`. They take no
climate's or season's turn: a town wears one look for its climate ([[Each Town Keeps One Look, Suited to Its Climate]]).
Where a town stands on snowy heights its roofs snow over
([[Village Houses Face Their Street, the Port Cities Keep Today's Number, and Roofs Snow on Snowy Heights]]). The roofs
alone take a snowed twin, 1569, 500 further on (a range of its own, apart from the sets numbered in a row), painted as a
winter roof is: blanketed, the roof showing through in the hollows. The walls and doors keep their own pictures on snowy
ground. `snowedArchive(archive, ground, snowLine)` gives the archive a building's set takes: the roofs' twin where its
ground stands where the land's snow lies at least half, 100 m below the snow line, the middle of the land's 200 m fade
(`SNOW_FADE_M`), else itself. `pictureUses` carries the roofs to their twin. The city's drawer passes it each building's
floor and its landmass's snow line, measured as the terrain measures its own ([[Cities]]).

## Same bytes everywhere

The maths is IEEE arithmetic only. Sine, cosine, exp, log, atan2, pow and hypot are written out (`portableMath.ts`)
as V8 computes them, since ECMAScript lets each engine round its own. The pictures DFO Online also paints are the
bytes its own painter gives: the tests pin 78 of them. The mines, the caverns, the dressing and the props'
surfaces are the game's own: the tests pin all 72 of their pictures, and all 29 of the town's and the roofs' twin's 4.

## Limits

- Painting is on the thread that asks: about 20 ms for a 64 by 64 wall, 30 ms for a 64 by 128 one and 40 ms for a
  ground tile, warm, in Node, so the city paints them off the page's thread, in up to four workers ([[Cities]]).
- Pictures are fully opaque; the glass mask is the only extra layer. Nothing here uploads to the GPU.
- Two painters do not wrap at the edge, so their pictures show a seam when repeated: the ploughed field (ground
  record 54), whose furrows are 6 or 7 texels apart, and the diagonal and crossed board floors, 9 texels a board.
- A sine or cosine of more than 2^19 times pi/2 falls back to the engine's own; no recipe comes near one.
- An archive no recipe knows, such as the creature sprites, paints nothing, nor does a frame past a record's own.
