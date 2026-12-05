---
type: system
status: live
code:
  - content/explore/beacon-shore.json
  - crates/wilds/src/forest.rs#forests
  - crates/wilds/src/shape.rs#floor
  - crates/wilds/src/tract.rs#lay
  - crates/wilds/src/dress.rs#dress
  - crates/wilds/src/dress.rs#cave_pieces
  - crates/wilds/src/pond.rs#pond
  - tools/islands/kits/wilds.py
  - crates/wilds/src/venture.rs#stop
  - crates/room-wasm/src/forest_door.rs#forest_tract_json
  - crates/room/src/forest_mission.rs#mission_tract
  - crates/room-wasm/src/forest_mission_door.rs#mission_tract_json
  - client/src/game/explore/forestMission.ts#missionBlock
  - client/src/rules/forestRules.ts#startForestDoors
  - client/src/game/explore/forestIsle.ts#tractIsle
  - client/src/game/explore/forestPond.ts#pondField
  - client/src/game/explore/forestShots.ts#forestShot
  - crates/room/src/forest_waves.rs#barren
  - crates/room/src/forest_dungeon.rs#door_of
  - crates/room/src/forest_day.rs#dungeons_of_the_day
  - crates/room/src/forest_dead.rs#dead_of
  - crates/room/src/forest_dead.rs#bands_of
  - crates/room/src/forest_dead.rs#pay_forest_find
  - crates/gear/src/forest_week.rs#ForestWeek
  - crates/room/src/gather/sites.rs#forest_nodes
  - content/explore/notes.json
  - client/src/game/explore/forestDead.ts#ForestDeadShown
  - crates/room/src/forest_foes.rs#roster_of
  - crates/room/src/forest_foes.rs#wave_from
  - client/src/game/explore/roomJoin.ts#joinCopies
  - client/src/game/explore/openGround.ts#openIsle
  - client/src/game/explore/openGround.ts#growMeadow
  - client/src/game/groundShots.ts#groundFrames
  - server/forestHost.ts#openForestRoom
  - crates/gear/src/forest_rewards.rs#beat_waves
  - crates/room/src/forest_rewards.rs#chapel_of
---
# Explore's Forest

The wilderness past an explore hub's Pathway Gate ([[Explore Hubs]]): contained blocks of towering old forest on steep
ground, each leading to the next without end, after Red Dead 2's Tall Trees
([[Explore's Forest Is Contained Blocks, Each Leading to the Next, After Red Dead 2's Tall Trees]]), laid anew each
week from handcrafted shapes ([[Explore Sets Out From Each Region's Hub Town, Its Wilderness Changing Each Week]]).
The Beacon Shore's, past Underbough, is the first, built on Claude's calls ([[Explore's Forest as Claude Builds It]]).

## How it works

- **A hub town's forest.** Each forest is a file in `content/explore/` (the Beacon Shore's, `beacon-shore.json`): the
  hub town it lies past (Underbough's node, whose region's sky lights it), its climate, the islands' kit its modules
  come from, the level over the sea its heights are written from (the Beacon Shore's 6 m, its floors clear of the sand
  the islands' drawing paints on ground under 3 m), and its tracts, the blocks a trip rides through. A tract is written
  by hand: its names, its trail from its way in to its way on, each turn with the height the ground stands at there, how
  far either side of the trail is kept clear, its floors (the open ground off the trail, each a capsule), the heights
  the floor rises to off the trail, how high its banks rise, its cliffs (stretches of the trail, a share of its length,
  and the side), its stacks, outcrops and elder trees, how thick its trees, ferns and the great trees on its floor
  stand, its set pieces (a module of the islands' wilds kit by name, where it stands and the way its front faces), and
  its caves (a stretch of the trail and the shares along it where the cave opens into a chamber). A file that would lay
  wrong is refused as it is read: a kit missing a kind of thing the dressing places, two tracts of one key, a tract
  with no name, a trail of one turn or a run of none, walls lower at their top than their foot, trees or ferns closer
  than 2 m apart, a set piece the kit has no module for, a cave whose mouths and chambers do not fit along its
  stretch, a level under the sea, or fewer than three tracts.
- **The Beacon Shore's seven.** A stand of great trees, 320 m of trail climbing 6 m over broad floors, its banks 16 to
  26 m; a gorge, 330 m between cliffs on both sides nearly all its length, its walls 26 to 36 m; a ridge path, 410 m
  rising 13 m and falling to 5 m, a cliff along one side; a glade, a round clearing 100 m across with an elder tree and
  a rock stack in it; a climb, 540 m of switchbacks rising 19 m; a ruined village, after The Witcher 3's, its lane
  280 m through a clearing 64 m across between twelve ruins (five cottages, four long houses, two barns, the chapel
  with the well before it) and two elder trees; and a cave, after Skyrim's, 355 m from a dell through a rock face into
  a tunnel 50 m long, a chamber 24 m across, 50 m more of tunnel and out through a face into a second dell, its walls
  22 to 30 m. Each has four names.
- **Laid each week.** A tract is laid whole from its kind and a seed (`Tract::lay`): mirrored north to south or not;
  the trail's inner turns swayed up to 3 m across its way and raised or lowered up to 0.8 m; its floors widened or
  narrowed by up to 8 in a hundred; its rises shifted up to 1.5 m; its set pieces shifted up to 1 m and turned up to
  5 degrees. The floor's height is eased between the heights
  written along the trail and its rises, rolling up to 1.2 m away from the trail. Past the floor's edge the bank rises
  to its height, drawn from the tract's range and swinging by up to three tenths round the tract, in 12 m, rough on its
  face, and the ground ends 2 m past its top, so a body that scrambles up is held there, inside the tract. The ground is
  a grid of heights 2 m apart over the floors and banks, and 44 m past them, where the page draws the woods on at the
  bank's top.
- **Its dressing.** From the region's kit (`dress`): cliffs every 9 m along each cliff's stretch, set into the bank at
  the floor's edge facing the trail; stacks and outcrops as written, and boulders scattered off the trail; elder trees
  as written, the kit's tallest tree; great trees, grown 2.4 to 3.4 times over, on a grid over the floor (as thick as
  the tract says), the banks and the woods past them; ordinary trees, 1.1 to 1.8 times over, between their crowns; ferns
  off the trail, and grass along its edges, each kind drawn from draws of its own, so one kind changing moves no other.
  The cliffs, rocks and trees it places stand 9 m clear of its doors and where a body arrives, and nothing with a solid
  stands within the trail's clear breadth; each tree stands at the lowest of the ground round the trunk the page draws
  it with, so on a bank its downhill side is in the ground; the page grows each tree as its climate's kind (on Saltmere,
  oaks and pines, [[Nature]]). Its set pieces stand on the lowest of the floor under them. A cave's mouths stand at
  either end of its stretch facing out, its chambers where written, their floor open 11.5 m round, and the tunnel's
  stretches between, overlapping, at most 5 m apart along the trail and each turned to it, so the tunnel winds as the
  trail does (`cave_pieces`); a tunnel ends 11.5 m from a chamber's middle, under the roof over the chamber's door,
  which is the tunnel's own arch. Nothing else stands in a set piece's or a cave piece's footprint, but a tree stands up
  to 2 m inside a tunnel's or a mouth's sides, its trunk through the rock's flank and its crown over it, as on the
  banks, and 4 m off a chamber's outer face, its crown out of the dome; no fern or grass grows under a cave's roof.
- **Its doors.** Its way in stands at the trail's first turn and its way on at its last, each facing into the tract;
  a body arrives 6 m along the trail from its way in, facing along it.
- **Riding it.** Within 15 m of the ride's end past the hub town's gate, E offers "Into the forest"; at the room's yes
  the trip is set out on the character and the page goes behind a fade that names the block and its depth ("Hartswood
  · Depth 1") into the block's room. In a block the place's name is the block's, its depth and hub town's forest
  under it ("Depth 1 · Underbough's forest"; in a house's mission's block, "Mission · Underbough's forest"). Within 6 m
  of a block's way on E offers "Go on"; within 6 m of its way in, past the first block, "Back to" the block before, and
  held 1.2 s, "Hold to go home to" the hub town; the first block offers home alone. A block's room is public: eight
  players a copy, up to nine copies as they fill. Once the block's week has turned its way on and its dungeon's door say
  "The forest has changed" and only home is open. A way that fails stands the player back in the block they left, told
  why, just inside the way they took (inside its way on for "Go on", else at its arrival); should that fail too (the
  week turned between the yes and the join), home to the hub town, at its ride's end when the way was home, else where
  it stands any arrival. A trip to elsewhere (the ship) that fails joins the block again. An answer that comes after the
  page has said "No answer. Try again." still takes the player where it went.
- **A trip.** A week's forest past a hub town (`Venture`) stands a tract at every depth from 1, the first past the gate,
  without end, drawn from the hub and the week alone, so every player riding it that week rides the same forest. In each
  round of as many depths as the forest has tracts (the Beacon Shore's seven) every tract stands once, in an order drawn
  for the round, never the same tract twice in a row; each is named by one of its own names, the next of them each round
  it comes round again; and each depth's tract is laid from the week's and the depth's seed.
- **What a block holds.** Drawn from the block's own seed, its hub, week and depth, so every copy of its room holds
  the same (`forest_dead.rs`). The Grey Tithe patrols a ruined village: a band of 2 to 4 at each of its posts, walking
  a beat among its spots where they give one, from depth 6 one band in three led by an Elite and from depth 11 every
  band. A gorge, a ridge, a climb or a cave holds a light band of 2 one block in two; a stand or a glade holds none.
  Their levels are the hub island's band raised by the depth. A village holds 3 to 5
  dead, any other block 0 to 2, each at one of its spots: posed where it fell, beside a note, or to search, about a
  third each. Each lies as a forge figure in its `fallen` move, dressed as townsfolk are from its own number.
- **The dead's notes and searches.** A note is one of the 16 in `content/explore/notes.json`, each a few lines about
  the Grey Tithe; E within 2.5 m of its body reads it, its words in a panel high in the view until the player walks
  off. A body to search is searched as a container is, E held beside it ("Hold to search the body"), once a week by
  each character in whichever copy (`gear::forest_week`). It pays a level-0 gather's Aurem every time (3 to 9), its
  chances of a Vestige and a piece, and one time in ten one material drawn by weight from the region's table
  (`content/lifeskills/tables.json`, ship materials among them), as much as a gather of that material's skill gives at
  level 0 ([[Chests and What Is Searched Give Materials One Time in Ten, the Life Skills Being Where They Come From]]).
  Each one searched counts toward a quest's `dead_searched` goal ([[Quests]]).
- **A questline.** One note in five, drawn from its block's seed, begins one the first time a character reads it in a
  week, unless one is under way. Its marked body lies two blocks deeper than the note, then its cache four, each
  standing in its block for that character alone. The tracker leads to each ("Reach depth 5", then "Search the marked
  body" or "Open the cache"), and the compass points at it in its block. The marked body pays as a body and counts as
  one searched; the cache, a plain chest, pays 10 Aurem a depth and a material one time in ten. A character has one
  questline at a time, kept beside their trip and lasting the week.
- **Barren blocks.** A glade is always barren, and a stand one week in three, drawn from its own seed, so every copy
  of the block agrees; no other tract is. As a player stands in one, the Grey Tithe's airship brings its foes in
  waves, each next once the last is down, stood clear of the players and sent hunting the nearest: two waves in the
  first five blocks, one more each five blocks deeper, at most five; each wave two to four foes, one more for each
  player past the first up to three more, from the roster at the block's depth, at its hub town's island's levels
  raised by depth. Until the last wave is down its way on is shut: the room refuses it and the
  page says there "The way on stays closed until the last wave is down"; its ways back and home never are. The last
  wave down is told to every player in the block, an event a quest can count (its goal's kind `waves`), and the block
  stays open for its room's life; a new copy of it starts again.
- **A block's dungeon.** One in four of the blocks that are neither a village nor a glade holds a dungeon, drawn from
  its seed. Its door, one of a sea island's three (the caverns, the crypt or the mines, the style the dungeon is laid
  in), stands at one of the block's spots off the trail facing it, the same in every copy, and offers a sea island's
  door's words. Through it, the room willing, a player goes behind the forest's fade into a regular dungeon's run, laid
  from the block's seed as a sea island's is ([[Dungeons]]), its tier rising with depth: Normal to depth 10, Elite to
  20, Abyss deeper, each asking what a sea's dungeon of its tier asks. Its foes stand at the block's depth's levels, as
  the block's own do, never raised by its tier (`forest_dead::forest_levels`). The trip is kept in it; out of it, by its
  exit or a fall, the player stands 1.5 m before the door in the block, facing out.
- **The dungeon of the day.** Each day one block's dungeon at each tier is the dungeon of the day, drawn evenly among
  the week's blocks holding one at that tier's depths: Normal's 1 to 10, Elite's 11 to 20, Abyss's 21 to 30
  (`forest_day.rs`); a tier whose depths hold none that week has none. A run of it opened that day carries the day's
  modifier at Elite and Abyss and pays the day's first clear at its tier ([[Activities]]). The Journal and the town's
  Explore tile name each by its block and depth, as the fade does ("Hartswood · Depth 4"); the Journal says its
  depth's levels.
- **Its nodes.** Each block stands two or three of its own trees, felled with the woodaxe (Forestry), and one or two
  of its own ferns, reaped with the sickle (Gathering), where the ground beside them lets a body stand. They are chosen
  as a sea island chooses its trees and shrubs ([[Islands]], "Resource nodes"): each at its piece's edge, at least 12 m
  from the others, drawn from the block's own seed, so every copy of the block stands the same. A block has no rock to
  quarry ([[Life Skills Come, Forestry, Quarrying, Gathering and Fishing, Each 0 to 100 With Its Own Tool]]). Each
  pays from the region's table, the Beacon Shore's, as its bodies do. A node worked stays spent for that character
  until the day turns at 09:00 UTC, in every copy of the block, kept beside their week (`gear::forest_week`); the page
  draws it worked, a stump or a reaped patch, until then.
- **Its pond.** About half the blocks hold a small woodland pond, drawn from the block's seed on a stream of its own
  after all else the block lays, so a block without one is laid to the bit as it would be with no ponds. It stands
  where its ground is gentle (the sixteen cells round its middle within 0.8 m of each other), its middle 7.5 m past
  the trail's clear breadth, 24 m from the arrival and each way, out of the bare ground under a cave's roof, 8 m from
  every post and spot (where the block's foes, waves, dead, door and marks stand), and clear of every ruin, rock and
  great tree; small trees, ferns and grass in its way are cleared, nothing stands within 5.5 m of its middle and no
  meadow grows there. Its four cells are dug into a bowl: its water 0.4 m under the lowest ground round it, its bed
  0.6 m under that, so a body wades to its middle no deeper than a knee and its shore reaches the middle within a
  node's reach (2.5 m). A Fishing node stands at its middle at its water's height, drawn as nothing but its water, paid
  from the block's table and spent for the character until the day turns as its trees are ([[Fishing]]). The page
  draws its water still and fresh, as an island's lake is drawn, only in its bowl (`pondField`), and draws the block's
  ground at half its cells so the bowl's slopes stand where the room's ground has them.
- **What else it gives** (`gear::forest_rewards`, `room::forest_rewards`;
  [[The Downs' Rewards in Overlook's Region as Claude Builds Them]]). In Underbough's forest: a dungeon's cache opened
  counts toward Under the Downs, a block's waves beaten toward Public Service, and deeper than depth 10 toward Above
  and Beyond, and one of its dead searched toward Lamplit Ways, the Saltwarden's triumphs ([[Titles]]); its waves
  beaten roll Storm Slate's chance and a foe felled there Pale Gold's ([[Gear]], "Cosmetics"), and its waves beaten
  give Fissure Crystals and the Tithe Strongbox one time in 8, each once ([[Decorating]]), and the day's first pay one
  Essence of each stock, at any depth ([[Gear]]); the first of its dead
  searched finds "The First Lamp" ([[Lore]]); a questline's cache, or a dungeon's deeper than depth 14, may hold
  Lanternfall's cold lantern, a dungeon's cache deeper than depth 10 Deepwatch's Keeper's Lens, its waves beaten
  deeper than depth 10 the Reefwall's Old Boss, and its dead searched,
  its waves, its foes and a thunderstorm over it count Lanternfall's and Gullwing's steps ([[Quests]], "Atheric
  quests"). A ruined village's chapel holds Widow's Walk's chest at its middle, for a character of level 22 or more who
  has not had its crossbow ([[Quests]], "Hidden missions").
- **On the page.** The room module lays a tract of a hub's week's trip at a depth, and its ground, as the room will
  (`room_forest_tract`, `room_forest_heights`), with the middle of the hub's region, whose sky lights it, and where
  nothing grows (under a cave's roof); the page reads both, checking every field before it draws from it, and refuses a
  week or depth the room module would read as another (`startForestDoors`). Page and room lay a tract to the same bits
  (`content/fingerprints.txt`). The page shows a tract as the islands' layer shows open ground (`tractIsle`), its floor
  a grove's leaf litter, with a grove's meadow of the kit's grass and shrubs grown over it off the trail's clear
  breadth, off its banks' rock, out from under a cave's roof and 3 m clear of the arrival; the meadow stands nothing
  solid. Its pictures are drawn through the game's own renderer from a rider's eye at the arrival, halfway along the
  trail, over the whole tract, or on foot at its pond's shore (`forestShot`, `tools/forestShots.json`,
  `tools/workShots.json`).
- **A mission's block.** A house's second mission is run on one block of Underbough's forest, laid from its kind and
  seed as any block is, the same every week ([[Dungeons]], "A house's mission out in the forest"): drawn and stood on
  as a block, the room module laying it by the mission's id, but holding only the run's foes, at no depth of the
  trip, its ways offering nothing.
- **Straight into a block, alone.** Playing alone, the game page's address `?offline&at=<hub town>&forest=<depth>`
  stands the player in that block of the hub town's forest of this week by the rooms' clock, as if they had ridden
  there from the block before: they arrive in the hub town, and once they stand there on foot with their gear heard
  the forest goes on into the block as a yes to set out does, once a page. The rooms' worker gives the block's room
  the character on the trip, depth N from N - 1, so its ways and its dungeon's door take it, and the player stands at
  its way in. A depth that does not lay is told as any block that fails to load; a hub town with no ride, or none
  given, drops the depth with a warning in the console. Online the depth is not read: a server's room judges an
  arrival by the trip kept on the character. The [[Test Ground]]'s panel builds the address (`exploreHref`,
  `client/src/network/forestLink.ts`).

## Limits

- A company rides the public copies with everyone else: a copy of its own
  ([[Life Skills and Explore as Claude Builds Them]], "A block's company") is not yet built. The trip has never been
  played in a deployed room.
- Online a room's name holds a depth up to 999,999 (`server/roomNames.ts`); alone the depth runs to the room module's
  own limit.
- A note lies nowhere to be seen: it is read at its body. The questline's cache is the plain chest.
- The cave has no underground stream, and from over it its tunnel shows as a ridge of rock between its banks, since
  the ground cannot run over it.
- A set piece stands on the floor as it rolls, not levelled under it: its stone footing hides up to 0.6 m. A body
  walks into a house by its door, and finds nothing there.
- The trail is not drawn worn into the ground; logs and other floor pieces stand nowhere, the kit's driftwood having no
  solid; the free models the owner may pick for its rocks, cliffs, floor pieces and set pieces are not yet chosen
  ([[Explore's Forest May Wear Free CC0 and CC-BY Models, Each the Owner's Pick, Credited]]).
- A tract's trees are oaks or pines by where they stand, as on an island, not by the tract.
- A body walks every tract from its arrival to its way on and back to its way in, its trail clear and climbing no more
  than a quarter of a metre a metre (tested offline); a horse on it is not yet tried.
