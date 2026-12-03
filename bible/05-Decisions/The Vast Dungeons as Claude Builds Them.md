---
type: claude-calls
date: 2026-12-03
status: in force
---
# The Vast Dungeons as Claude Builds Them

Asked how to take [[Every Dungeon Gains Vast Climbs and Crossings, Hand-Built Rooms, Grand Sights and Collapses]]
forward, the owner chose "Take autonomy" ("Claude builds it on its own calls, each recorded and open to your change, and
comes back when it's done.").

## What it settles

Claude's choices in building it, recorded in [[Dungeons]], [[Reach]] and [[Navmesh]]. The owner can change any of
them.

## The great spaces

| Choice | Chosen | Why |
|---|---|---|
| Where they stand | The block before the last, and in a dungeon of five blocks the one after the way in's too, so none stands beside another; none on a mission's linear way or in a dungeon under three storeys deep | In the middle of the run, between its beginning and its end |
| How big | A whole block, 51.2 m each way, as deep as the dungeon (three to five storeys), open air to 7.2 m over its top storey's floor | The owner's "much larger areas": a great room stands 38.4 m across at the most, under a ceiling below 6 m |
| Their kinds | A Chasm, crossed on stepping stones over the whole drop (Destiny); a Descent, worked down ledges round the walls from a doorway at the top to one on the floor (Elden Ring); a Shaft, climbed up them from the floor to the top (Tomb Raider), never in the block after the way in's, too shallow to climb from. Drawn for each space | Three of the owner's four pictures, each laid as one block's open space |
| The ledges | Each step a running leap of 1.6 to 2.2 m, rising 0.3 m at most, or a drop of 2 to 3 m; a Chasm's stones 1.8 to 4 m across with gaps of 1.6 m; the lowest ledge 1 to 3 m over the floor | Every gap a run makes and a walk does not, every rise a jump mantles |
| A fall | Over a space's block, inside its rim, a fall of 6 m or more kills, judged by the room (`fall_zones`) | The owner's "Dies like they do when they fall in overlook" |
| Coming back | A checkpoint at each of a space's two landings, won once a living player stands there; checkpoints ranked by how far along the main way their ground lies, so none won before a space outranks its far landing | A missed leap costs the space, not the run |
| Foes | Never cross a space: the navmesh keeps the floors on each side, joined to none across it | No foe leaps, so one that tried would fall |
| What a space keeps out | No chest, band, seal, landmark, vault, prop or pot; a Chasm's floor is walked to by no way | Its floor is where a fall ends |
| A dungeon's size | Three to five blocks, a patrol's and a sea island's alike, so each holds a space between its way in's block and its last | Every dungeon gains one, as the owner chose |
| Proven | A body run by the movement crate crosses every space of 500 dungeons and the 18 Elite Dungeons, landing to landing, ledge by ledge, by a running or a walking jump; a body falling past a ledge's open face, pressing into it, catches its lip and hangs (over 1,500 ledges); one falling into a space dies of the fall | As every Ascent is proven climbed; the hang is the Tomb Raider climb's |

## The seal arenas

| Choice | Chosen | Why |
|---|---|---|
| An arena | For each seal of an Elite Dungeon, a block storey given over to one hall: an octagon 8 cells (25.6 m) each way where the storey's flights leave room, else 7, 6 or 5, under a 7.2 m ceiling, no pillar and no prop on its floor | The owner's "Hand-built seal arenas": each seal fought in a space built for it, as Destiny's encounter rooms are, not in whatever room fits |
| Where | The storeys an arena fits on, of blocks that are no great space and neither the way in's storey nor the end's, evenly spread along the chain; no gallery, vault, chest or landmark in one | The seals spread along the run as before; an arena is the seal's alone |
| How many | Two in four blocks, three in five: every Elite Dungeon its full count | No seal is lost where no ordinary room fits a Holdfast or an Ascent |
| Which seal | The kinds in an order drawn for each dungeon; each arena along the walk takes the first kind left that fits it, never two alike; the walk's first room past the way in's never an Ascent | Each kind about as often; the way in is not straight into a climb |
| The Ascent | Four to eight pads, rising to 4.4 m under the arena's tall ceiling | A longer climb, as the owner's "Improve the seals we have already" and their larger platforming ask |

## The CC0 pieces

| Choice | Chosen | Why |
|---|---|---|
| Their pack | One pack, `cc0.modules`, worn in any style, under its own key in `modules.json` | Each pick fits several styles; the styles' packs and their manifest stay as they were |
| Where a pick comes from | Its file kept on R2 by its SHA-256, put there by the workflow's first job; the build fetches it from there once a run, into a folder the second build reads | A site that moves or changes a file never changes a pack |
| What is mirrored | A zip's slim copy: the members the build reads, stored uncompressed under sorted names and a fixed date, pinned by its own hash and size beside the source's; a 7z or single file whole; none over 95 MB | R2 takes a file in one request of 100 MB at most, and the cave pack (206 MB) and the MegaKit (150 MB) are over it; the slim copies come to 205 MB in all, the largest the pillars' 7z at 40 MB |
| The MegaKit | Taken through itch.io's download form, its file then checked by its hash | itch.io gives no fixed link to a file |
| A COLLADA file | Read by the build's own reader | Blender 5.3 imports none |
| Parts | Each pick maps its materials' names to the game's parts, the rest its default part; the well, one material, wears wood above its stone ring | The picks' own textures never come over; the game's pictures draw them |
| Facing | Its front to the north (-y), its foot on the floor, its middle on the origin | As the build was asked; the page turns one to its wall when it lays it |
| Size | Scaled whole, never stretched, to the size `kits.json` gives: no side over it by 2%, one side as long | A model keeps its proportions; the size is measured from the build, so the contract says what the page gets |
| Budgets | A great structure 4,000 triangles, a statue or a large prop 2,500, a relic 1,200, a small prop 800, each counting its open pieces' backs; the coiled chain 1,500, the lantern's bracket 1,200 and the candelabrum 2,500 | A collapse stalls at 1,450 on the chain's links; at less the bracket fell to a triangle and the candelabrum lost its flames |
| Open pieces | Each made a thin solid, 0.2% of its size thick, its open edges closed | The page culls back faces, so a pane, a sheet or a funnel's open top vanished seen from behind; a back on the front's own points fought it in the light |
| The rock arch | Its middle 30% taken out and the two cut ends bridged | Its two horns met only at their points, and read as two halves |
| The stair under a vault | Kept as a stair, turned so its foot is to the north | Its pick holds five real steps, 0.31 m each, under the vault |
| The crystals | Flat faces | Each facet catches the light apart |
| Inside out | Each loose piece turned so it encloses more than nothing about its own middle, and checked the same way | Many picks hold open sheets (a rock arch's skin, a lantern's panes) whose outside Blender cannot guess |
| The colossus | One statue made three ways: standing 16 m tall without its staff and lamp, fallen on its back, and its head cut off at the jaw | A great space's giant, whole or fallen, from one pick |
| Shaped picks | The kneeling knight, the demon, the pew, the stone stairs, the ogre relief and the lantern's bracket turned to face north; the pew's legs cut to a seat's height; the ship's hull broken open on its north side | Each reads as what it is from the front; the pick's pew stood on legs as long as its back |
