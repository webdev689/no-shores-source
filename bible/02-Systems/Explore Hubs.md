---
type: system
status: live
code:
  - content/world/land/continent-1.json
  - content/world/regions.json
  - crates/layout/src/explore_hub.rs#laid
  - crates/layout/src/forest.rs#woods
  - crates/layout/src/settle.rs#settle
  - crates/city/src/explore_hub/mod.rs#lay
  - crates/city/src/explore_hub/mod.rs#spliced
  - crates/city/src/explore_hub/mod.rs#with_arm
  - crates/city/src/explore_hub/gate.rs#gate
  - crates/city/src/explore_hub/underbough.rs#RIDE_SECTION_M
  - crates/city/src/explore_hub/underbough.rs#RIDE_NARROW_M
  - crates/city/src/explore_hub/underbough.rs#BREACH_AT
  - crates/bake/src/sites.rs#counters_of
  - client/src/layout/layouts.ts#laidNodes
  - client/src/game/landMap.ts#landSheetOf
  - client/src/game/nodes.ts#isExploreHub
  - client/src/game/nodes.ts#arrivalFacing
  - client/src/game/islandWords.ts#exploreEntry
  - client/src/game/seaMarks.ts#landfallMarks
  - server/arrival.ts#offRegionOf
  - crates/room-wasm/src/breach_door.rs#stand_gate
  - crates/room/src/pathway.rs#open_pathway
  - crates/room/src/pathway.rs#turn_back
  - client/src/game/explore/pathwayGate.ts#PathwayGate
  - server/accounts/finding.ts#BREACH_ZONES
  - client/src/game/audio/place.ts#placeOf
---
# Explore Hubs

An explore hub is a region's town: a social space drawn on its island's land, where Explore sets out from, reached
from the island's tiles by its Explore tile
([[Explore Sets Out From Each Region's Hub Town, Its Wilderness Changing Each Week]]). Saltmere's Beacon Shore holds
the first, Underbough, built on Claude's calls ([[Underbough as Claude Builds It]]).

## How it works

- **The node.** A hub is a drawn node of kind `social` in its island's land file, its id never ending `-social`,
  which names a city's social space ([[Cities]]); `isExploreHub` tells the two apart. It is listed among its region's
  nodes in `content/world/regions.json` ([[World Map]], "Regions"). Underbough's claim is a ring 640 m east to west and
  520 m north to south round (2811600, 1205300), 4.5 km south-east of Overlook's centre and 3.6 km from the coast,
  on a plain 2 to 3 m over the sea and all but flat, with its three spawns on a green at its west edge.
- **The town.** The city crate lays a hub's town by hand where it has one (`city::explore_hub::lay`; Underbough
  alone): its streets, houses, keepers and townsfolk in a frame of its own round its centrepiece, moved onto the drawn
  node, every built thing on the floors it names, each a capsule, at one level, the land's at the centrepiece.
  Underbough is built round a great oak whose roots run through Oak Square, its trunk 11 m of bark, its three great
  limbs sweeping up into its crown, a lantern hung on a chain from each, its crown one of the world's own trees grown
  3.3 times over and sunk in the trunk so its leaves spread from the bark's head; West Lane runs in from the arrival
  green, Gate Lane north-east to the Breach's gate in a hollow of its own, Pathway Lane east to the Pathway Gate,
  standing open onto a ride through the forest; its keepers are the Mage, the vault and the mail. Its trees stand over
  the lanes' edges, round its greens and in the gardens behind its houses, each crown clear of whatever rises into its
  leaves (a lamp's head stands under them, a house's eaves and the gatehouse never in them). Its lanes are flagstones,
  trodden earth fraying from their sides and round the square's rim into the grass; its earth paths and yards are
  painted on the ground, their edges soft and wandering, as a layout's paths are.
- **Its houses for sale.** Every house of Underbough's but the Hall, the Bough and the Post House, 31 in all
  (`villa-1` to `villa-31` in the order the town lays them), has a shared door a home is bought behind, as Overlook's
  doors are ([[Decorating]], "Homes";
  [[Houses Are Bought in Underbough as in Overlook, Each Owner Entering Their Own Behind a Shared Door]]). The town lays
  each door's middle, where one stands 1.2 m before it and the way they face, and moves them with the town
  (`underbough::home_doors`); its layout's hub and so its node carry them. The page keeps each house's width, depth,
  storeys, back jetty and door along its front in a table (`villaHouses.ts`) that a test holds to the town's own.
- **The Breach's hollow.** The Sunken Gate (`breach-gate`, [[Modules]]) stands at Gate Lane's foot 150 m east and 150 m
  north of the oak, unturned, entered from the south: its yard on floors laid in bands that hug it, so the banks
  rise within 13 m of its sides, and its cliff, with the sealed doorway, stands into the bank behind it. Gate Lane's
  flagstones run on to its way in, and townsfolk walk out to look at it as they do at the Pathway Gate.
- **The Pathway Gate and the ride.** Where Pathway Lane leaves the town, 150 m east of the oak, a stone gatehouse
  stands across it: a round arch 8 m wide and 9 m tall, its opening 6.4 m, between two towers 12 m tall, battlements
  over all three, a slit in each tower's faces lit as the lamps come on and a lantern hung beside the arch on each
  tower's faces; its two timber doors, strapped with iron, their boards cut to the arch's round head so that shut they
  would fill it, stand swung open into the town, and a stone wall 6 m tall runs from the towers up either bank. Nothing
  there is pressed: a body walks under the arch and out along the ride, a straight path of earth 4 m wide cut due east
  through the forest on a floor 14 m wide at the land's own height, running 2.3 km from the gate so its end never shows.
  The town's section runs out along it to 2,150 m east of the oak (`RIDE_SECTION_M`): 20 m wide from the cut in the
  dell's banks, 160 m east of the oak, to 400 m east of it, where the banks fall away beside it, and 80 m wide on
  through level forest (`RIDE_NARROW_M`). The town still
  stands round the middle of the drawn ring, and a node's middle and its sheet on the held map are its town's
  (`laidNodes`, `landSheetOf`).
- **Its layout.** The settle lays each hub after every other node, and its claim comes after theirs among the claims
  each layout keeps clear of, so the others are laid as they are without it (`explore_hub::laid`, [[Layouts]], "Laid on
  the land"). Its section is its claim whole where no town stands, and its spawns are as drawn.
  Where a town stands in it, its sculpt claims the drawn ring cut back 10 m past the Pathway Gate's line, a wing
  carrying it on round the Breach's hollow, and leaves the town's floors at the land's level, the banks round them
  rising about 18 m (the massif's roll takes them between 13 and 21 m): Underbough's floors keep their level a little
  past their capsules, their edges wandering out by up to a third, and the banks then climb in ledges of about 4 m to a
  rolling top 14 to 17 m over the dell, closing it all round, the carving fading to the land 140 m past the claim. Its
  section is that claim, with the hollow's yard past the cut, to the wing's end, and the ride's arm spliced in along
  the cut (`spliced`): the banks' tops past the cut, which fall away to the forest, lie outside it, so no body on foot
  walks up them from the ride and in over the dell's rim before straying kills it. Flat
  pads at the town's level cover its floors, gathered from a 2 m grid into about 110 rectangles, so every solid stands
  where it was laid: the town's solids are the layout's, in their order, their boxes the layout's boxes, its earth paths
  and yards the layout's ways, lanes painted as a village's are (`paintOfLayouts`), and it lays no paths of its own. The
  rest of the town (its plaza's bounds and level, its keepers' stations, its townsfolk's ways and posts, its trees and
  bushes, its places by name, its walks' grain and the trodden earth along its flagstones and round its square, painted
  only) is the layout's `hub`, written only where a town stands. A hub with no town is walked along one lane, a track,
  from its first spawn to the middle of its claim, and carves nothing.
- **Its woods.** A town stands shrouded in forest (`forest::woods`), of the trees its climate grows tall in its groves,
  in the shares its cast grows them (on Saltmere six oaks to four pines): one about every 7 m over the drawn ring and
  40 m either side of the ride to its end, past the section's (the town's `wooded`), in nine squares of ten, thinning to
  none 120 m past their edge; each at least 2.5 m off every floor as laid (on the level
  ground where a floor's edge wanders out too), on dry ground, up the banks' rocky risers as on their ledges and tops so
  their crowns close over the faces, its crown clear of all the town stands, roofs, eaves and walls up the banks too,
  by as far as its kind's leaves reach at its largest (an oak 5.5 m, a pine 7.4). Along each lane and the
  ride, at points about 24 m apart, a great one grown 1.7 times over is looked for either side at the level foot of the
  bank, its crown reaching out over the way: it stands where the first such foot out takes a tree, its crown clear of
  the town, and no other great one stands within its crown's span. So the lanes have few, West Lane three, all on its
  north side, Gate Lane five and Pathway Lane two by the gate, and the ride a pair every 24 m from 36 m past the gate
  to its end, none nearer, where a crown would reach the gatehouse. The ride leaves the dell through a cut in its
  bank, its sides 12 to 16 m high for 50 m past the gate and falling away over the next 100 m, and from 200 m past the
  gate it runs through level forest, the land either side lying within a metre of it and the land under it falling
  0.45 m in its 2 km. Underbough's are some 7,640 oaks, 4,800 pines and 198 great oaks, 188 of them down the ride.
- **Its room.** The bake writes its node file as any drawn node's ([[Server]], "The bake"), and a town's counters from
  its keepers' stations as a city's social space's are (`counters_of`): every keeper's but the chandler's. As a social
  space its room stands no garrison and serves those counters, Underbough's Mage, vault and mail, and a fall there
  kills as it does in a city's. The bake seats the Breach's gate where its layout stands the module, and its room
  stands the gate there (`breach_of`, `stand_gate`). From each spawn a body walks the town's ways to each of the three
  counters and up Gate Lane to the gate's arrival, and one running east down Pathway Lane goes under the arch and down
  the ride to its end without leaving the section, and none running off the ride gets up the dell's banks before
  straying kills it (`underbough_walked.rs`). Past the section's end or off the ride's arm a body is warned back, and
  dies if it stays out, as past any section's edge ([[Reach]]).
- **On the page.** The page's node takes the town's keepers, ways, posts and plaza as a city's social space's does
  (`laidNodes`), so its townsfolk walk and its keepers answer at their counters. Its solids are drawn as a city's
  social space's, its walks' flagstones in their grain; its woods are planted among the land's nature, the great ones
  at their size; its trees and bushes as a city's are, the oak's crown among them, which no distance thins out and
  no cull drops while it shows ([[Nature]]). Its sheet on the held map is its layout's, framed on its town, with its
  town's places by name, its trees and bushes, its landing and its keepers ([[Held Map]]).
- **Reaching it.** Docked or ashore off its region, the island's tiles show an Explore tile for each hub the region
  holds, first among its places after a story mission under way ([[Interface]], "The island's tiles"): the town's name,
  its kind "Explore", no levels, its forest's dungeons of the day, each on a line of its own by the block and depth to
  ride to and its tier ("Hartswood · Depth 4, Normal dungeon"), with the day's modifier they carry at Elite and Abyss,
  and its press, "Explore", lands there. A landfall frames the region's places with the
  town among them; a player arrives at its first spawn facing from its spawns toward its town's middle. Its room takes a
  player from the sea only with the ship off its region (`offRegionOf`, [[Server]], "The host"); no gate leads into it.
- **The Breach's gate.** Underbough is the Drowned Vale's zone ([[Breaches]]): its room stands the gate where its
  layout stands the `breach-gate` module, and no other node's room does (`stand_gate`). The finder launches the Breach
  from it (`BREACH_ZONES`), its runs are named for it (`node-underbough--breach-<tier>--run-<8>`), and a test of the
  Breach copies it. A player launched for a run arrives at the gate from anywhere; one leaving the run comes back to
  the gate, wherever the ship lies; one who logs out in the run, or anywhere else that keeps no place, logs back in
  where they last stood in the town, out of the gate's company. Back at sea from the town, the ship lies where it lay
  ([[Game]], "At sea").
- **The Pathway Gate's choice.** The missions are begun at a hub's Pathway Gate
  ([[Missions 1 and 2 Come In Now, Begun Through the Pathway Gate, With the Downs' Rewards in Overlook's Region]]):
  every mission in `content/quests/missions.json` names Underbough, the story's first two and the houses' nine. Its
  node file carries the gate (`pathway`: the arch's middle and the bearing into the town), and its room lays each
  mission's mouth there, a quest place of the mission's own name 20 m round the arch, so a story's step to the mouth
  is met coming up to the gate and its guards' kill goal stands them (the Tithe's guards of mission 1, its watch of
  mission 2) round a point 10 m past the gate's line on the ride's side, clear of the arch's towers, none inside the
  town (`open_pathway`, `stands_round`). Walking out through the
  arch, from the town's side to the ride's within 4 m of its middle, asks in the window the dock's landing asks in
  ([[Interface]], "The landing's confirmation") whether to explore the forest or, with a mission waiting (the story's
  current step, or the house's quest's, at a mission's mouth or in its run), begin it
  ([[Walking Out Through the Pathway Gate Asks to Explore the Forest or Begin a Mission, and Declining Turns You Back]]):
  with none waiting "Explore the forest?", "Or turn back into the town.", Turn back (Esc) and Explore (Enter); with one
  "Begin Under the Downs?", "Or explore the forest, or turn back.", Turn back (Esc), Explore and Begin (Enter); with the
  story's mission and the house's both waiting "Begin a mission?", Begin with the story's mission's name (Enter), and
  the house's mission's press and Explore beside it. The game's keys rest under it as under an entrance's card
  (`pathwayGate.ts`). Begin goes into the mission's run as a mouth's press goes ([[Dungeons]], "The ways in"): the
  company's run of it or a new one, at Normal. Explore sets out into the forest's first block as E at the ride's end
  does, the room taking a set-out within 20 m of the arch's middle as well (`ask_forest`); with the block not laid
  yet the player is told so and turned back. Turn back has the room stand the player under the arch, 1.5 m on the
  town's side, facing in (`turn_back`, `TurnBack`); walked out through the arch again, it asks again. With a foe
  alert and set on the player, the gate asks nothing; a step of guards stood at the mouth (a `kill` with a `spawn`)
  waits for no mission and walking out to it asks nothing, so its foes are fought at the gate and the mission is
  asked once they are down: one standing past the gate's line within the mouths' 20 m of the arch's middle, not
  hunted, is asked as a mission comes waiting (never by the room's first word on the gear), with no step back in. A menu
  opened over the question draws over it and has the keys, Escape and the pad's B; the question stands under it, asked
  again as the menu shuts. One out of a run under ground stands under the arch, 1.5 m on the town's side, facing in
  (`pathway_mouth`, `underGate`); out of the harbour's, back aboard. The mission's tile on the island lands at
  Underbough, in its region ([[Interface]], "The island's tiles").
- **Not a city.** What reads a social space as a city's asks `isExploreHub` first: a town's mark stands over its own
  ground, its sheet on the held map is its own land and never the city's plan, no city's pier sloops lie off it, its
  arrival does not look down over a parapet, the port's tile stays the city's, and the stranger neither meets a
  player in it nor asks its room to hear her task, which its room refuses whether it has keepers or not.

## Limits

- Underbough is the only hub. Its ride's end is the way into the first block of its forest ([[Explore's Forest]],
  "Riding it").
- A body climbs the gatehouse's towers and wall as any wall on the land; they stand inside the section, so a body on
  them is not warned back.
- A rider galloping on the horse's boost can leave the ride's arm, climb the dell's banks where they fall away beside
  it and come in over their tops before its warning runs out: a body may stand 10 s outside its section, and a
  boosted horse covers about 140 m in that time, more than the climb. On foot no body can.
- A story's goal at the town's own areas by name (its Pathway Gate's among them) is met by nothing: its node file
  carries its areas for the held map alone, no quest place of theirs.
- Every hub sounds as Underbough's woods do, whatever its climate, and its banner names it a social space, as
  Overlook's does.
