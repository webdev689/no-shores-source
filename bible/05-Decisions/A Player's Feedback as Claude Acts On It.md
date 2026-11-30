---
type: claude-calls
date: 2026-11-30
status: in force
---
# A Player's Feedback as Claude Acts On It

Every call Claude made acting on [[A Player's Feedback Is Claude's to Act On, in Full]], on the owner's "Make the best
and most detailed decisions". Each is the owner's to change.

## What a hand reaches

| Call | Chosen | Why |
|---|---|---|
| What it covers | Everything a player takes, opens, searches, gathers, reads or uses that lies or stands in the world: drops, chests and containers, a public event's chest, the Fissure's shards, material nodes, lore, wrecks, a quest's search points, the Breach's Lodestone and hidden chests, the passages' lamps and reliquaries; the page's "Ammo full" keeps to it too. Keepers, the bounty board and a patrol beacon's tasks, the dungeons' doors, a struck ship's colours cut on its open deck, Home asked at a lit lamp and the sea's flotsam stay as they are | A keeper stands inside a stall and is reached across its counter, and [[A Mark Over What a Player Can Use Is Seen Through Walls]] keeps their marks seen; a beacon's tasks are taken as the board's; a deck and the sea have nothing between |
| The rule | The thing's foot no more than 2 m above or below the body's feet, as drops already were, and a clear line from the chest to 0.3 m over its foot, past no box or rock of the place; the line ends 0.3 m short of the thing, so one hung on a wall is used from the room's side; a container is reached at its box's nearest face; a thing standing as solids of its own hides itself with none of them, a wreck's hull lying in several along its length among them | The player took things through walls and from floors above; the rule is the combat's own sight (`clear_line`), written once in Rust |
| The page | Offers a prompt only where the room would take it, asking the room's own rule through its WebAssembly | A prompt the room refuses is a promise broken |
| Known limits | A block knee high between the player and the thing refuses it; a thing within about 0.3 m of a wall thinner than that is still reached through it; a node or a chapter of lore set on a block's top would be refused from it (none is: the layouts keep nodes clear of solids, and no chapter lies at a place), and a quest's point on one could hide its prompt (unchecked whether any stands so) | The line is the combat's, which a low block stops; the short end lets a lamp on a wall be used; the page judges a thing with no height of its own at the ground's |

## A quest's search points

| Call | Chosen | Why |
|---|---|---|
| Where a point stands | On ground walked to from its place's middle by a walk alone (no climb, vault, mantle or drop), inside the section's bounds, and within 3 m of the middle's ground's height; failing that, the nearest ground that is, out to the place's reach; only then where it stood before. Changes in part [[What a Body Meets Keeps to What Is Drawn]] ("A puzzle's points") | A walk that climbed counted, so points stood up hills, on roofs and on wall tops, and some outside the bounds |
| A run's points | Read from the way straight in at its mouth, bearing 0 straight in; an area's still from north. The bake's node files carry each run's way in, and a page playing alone writes the same; a point is checked as content to stand within its place's 35 m square at any bearing, as a run turns it | A run's mouth is at the foot of the rock face it is cut into, so bearings from north laid half its points in the rock |
| The Tithe Barns | Its four points stand along its keep's gatehouse, the roofed way in from its mouth: The gate (6 m in), The guards' bench (12 m), The tally board (17 m) and The tithe sacks (21 m), walks of 8 to 23 m where two had been 44 and 57 m; the stormcaller's line is "Their tracks lead into the Tithe Barns. Search the keep. Gather Brineglass too." | The place is a keep where the Grey Tithe store their tenth, not barns; the points are named as spots along the one passage they stand in, never as rooms the keep does not have there |

## Out of bounds

| Call | Chosen | Why |
|---|---|---|
| What the bounds hold | Besides the carved floor and the ways, every ground a body walks to from them without climbing, in the node's claim: dry, no steeper than a body walks up or down, and not raised by the carving more than a step (`walked_cells`) | Measured on the first landmass, every section left walkable open ground outside it, up to 166 m past its edge (counted before the rock's top was set apart); the Saltgrass Downs' section grows from some 780,000 m² to 974,000 m² |
| The rock's top | Stays outside: ground the carving raises past a step is reached only up its faces, so the edge comes at a cliff's foot; beside a lookout, which a climb reaches, a body that steps off it onto the rock is out of bounds | [[A Run on the Rock's Top Is Held by Out of Bounds]]: a body that climbs off onto the rock is warned, and dies if it stays out |
| Ground below a drop | Stays outside where only a step down a drop reaches it | A body could not walk back up from it |
| What stays where it stood | The talus and the cliff-top ruins follow the floor's own line, as before | Their places hang on the cliffs, not on the bounds |
| Its cost | The edge holds 3.4 to 4 times the corners it did (the Saltgrass Downs' 6,392, from 1,888); the bounds check each player asks each tick passes over an edge wholly north or south of the player at once, so it takes 11.7 µs at 6,392 corners where it took 7.5 µs at 1,888 (natively) | The check is the room's for every player every tick, so its cost is kept near what it was |
| Known limits | Where a node's claim crosses open ground, its edge is there, as near as 14 m to a way; dry ground within some 20 m of the sea stays outside, as the section's cells keep 8.5 m back from it; whether rock between two floors closer than about two cells is closed into the section beside a rampart run is unchecked | The claim is the node's own land and the sea's margin the section's; widening either is another change |

## The first lessons

| Call | Chosen | Why |
|---|---|---|
| The ride to the Harbourmaster | Coming up to his stall counts walked up as well as ridden (within 8 m of his counter); the step keeps its words, "Ride to the Harbourmaster's stall" | The step before it is "Get down": a new player who did so and walked on was held there; nothing else in the lesson needs the saddle at the stall. Changes in part [[The Welcome's Gifts, the Hordes, the Ride and the Lessons as Claude Builds Them]] ("The marked point", "How the riding steps are judged") |
| The bow's step | "Equip it from the Ranged slot", as the sword's step names the Melee slot. Changes in part [[The Prologue, Horses and the Welcome to Overlook as Claude Builds Them]] ("The bow's lesson") | The player was not told where the bow goes |
| A sign the arms were taken | As the sword and shield, and then the bow, go into the pack, a notice at the foot: "In your pack. Press I to equip it from the Melee slot" (the Ranged slot for the bow), its key as bound, opening the Character page | The feed at the right showed the item, but nothing said it was in the pack or where it is equipped; the notice is the one the keepers' gifts already use |
| Changing shot in a sea fight | Every sea fight's task, the prologue's first, adds "Aim, then change shot" with its keys as bound (the aim's and the wheel's, or the pad's LT and D-pad left and right), and under it what the shot in the guns does: "Round shot: holes their hull", "Grapeshot: cuts down their crew", "Chain shot: tears their sails, slowing them", "Heated shot: sets them alight". Changes in part [[Quests Get a Task Tracker, and the Placeholder Panel Goes]] | Under "No need to sink them", a player who never played Black Flag learns the way to beat a crew; the wheel changes the shot only while the guns are laid (out of the aim it zooms); the words follow the rules' own weights (crates/naval/src/guns.rs: grape four times a ball's harm to men, chain four times to canvas, heated sets fires) |

## At sea

| Call | Chosen | Why |
|---|---|---|
| The speed | Whole knots, "12 kn", 10 px past the compass's right end, at sea and in fights, hidden with the compass while the held map is up | The compass already stands at the top's middle in both, and a ship's way is read with its heading |
| Where it shows | At sea after the prologue: the prologue's storm and its fight show no compass, so no speed | The player asked for it when sailing; the story's beats keep their own display |
| What it reads | On a voyage its way at the world's own time (a Sloop under full canvas 23 knots, its class's way and the canvas it keeps), never the voyage's pace, which hurries the world's time; at rest 0; in a fight, measured off where the fight lays the ship on the fight's own clock, eased over a third of a second | The pace is how fast the world's time runs, not how fast the ship sails; the fight's steps reach the page bunched between its frames, so its own clock measures them true |

## A ship of the player's own

| Call | Chosen | Why |
|---|---|---|
| What more is dressed | The guns: a fifth part, the finish of the ship's ironwork (its guns and fittings, the mesh's iron), after the flag. Sails, trim and hull were dressed already (canvas, stripe, paint), with the flag | Of the parts the player named, the guns were the one a ship's mesh draws apart and nothing dressed |
| The finishes | Ship's Iron as built; Blackened Iron and Bronze (Magic, 1,000 Aurem, ship level 1); Brass and Gunmetal (Rare, 2,500, level 5); Gilt (Legendary, 5,000, level 20); bought once and kept for every ship, as every dress is | The other parts' prices and levels; Gilt's level the paint's and stripe's Legendary entries' own |
| How it looks | The finish's colour laid over the iron's picture with its light kept, as the hull's paint is laid; iron set flush in the side (the Frigate's lower ports' dark panes) and glass keep theirs | The guns keep their shading and read as bronze or gilt, not as flat colour, and a port stays dark |
| The helm | Not dressed | The ship's painter lays the wheel among the spars, with no part of its own to dress |
| A deploy's two builds | A room of this build hears a word of four dresses from one of the build before, its guns as built; one of the build before refuses a word of five | Rooms of both builds may run for a moment as one deploys; a parked ship lives in the sea room's memory alone, so a deploy loses it whatever its word |

## Character creation

| Call | Chosen | Why |
|---|---|---|
| What is added | A Felid and an Anole each take a shade of their own on the slider a Human's tone has, read "Coat", "Scales" and "Skin", its ground drawn by the same shading; hair from seven colours to twelve: Raven, Chestnut, Copper, Ash and Platinum among the seven, darkest to lightest | More choice at the helm that the forge's renders already hold; new hair styles, faces or builds need renders made on the owner's computer ([[Heavy Renders Run on the Owner's PC, Not on Actions]]) |
| A beast's shade | Its own body and face lifted toward white by up to a quarter, or darkened to 0.6 of their light, every channel alike, the middle shade the forge's own; a Human's tone as before | The forge publishes no skin ramp for the beasts, which wear layers of their own; changing each channel alike keeps their hue |
| The five new colours | Made in the page from the forge's own ramps, step for step: Raven black's with a cold blue in its light steps, Chestnut half brown and half auburn, Copper red with 0.35 of blond, Ash grey with 0.35 of blond, Platinum white with 0.3 of blond | No new published file, and each keeps the forge's sixteen steps of light |
| Looks kept before | A Felid's or an Anole's look kept with a tone draws in that shade; the keepers and townsfolk of the beast races stand at the middle shade, as drawn before | The tone the look holds is the player's own choice; nothing decided ever varied the keepers |

## The fires

| Call | Chosen | Why |
|---|---|---|
| Smoke at a wall | On foot, a fire's smoke and embers lean downwind only as far as the column runs before it meets a solid of the place, half the fire's height short of it, then rise straight up its face; a fire along an edge by the nearer of its two ends. Changes in part [[Lights as Claude Builds Them]] ("A fire's smoke on land") | Smoke stopped by a wall rises up it; the wind it leans with is the weather's, which the ships' sails take too, so the smoke and the sea agree already |
| A wall light's flame | The sconce's and the wall brazier's glowing flame shapes are not drawn; the game's own fire, already burning where they stood, is the flame seen; the Beacon's keeper's statue's raised lamp burns the game's fire too, 0.58 m tall, in place of its glowing ball. Changes in part [[Lights as Claude Builds Them]] ("A module's open flame") | The game's fire is drawn in its pixel look, flickering in frames as a sprite does, so no flat lit shape stands where a flame burns; a flame modelled in Blender and baked to 2D, as the player put it, is a render made on the owner's computer and is not made here |
| Candles, braziers in pairs, a glow beside glass | Keep their glowing shapes: the chapels' and the chandler's candles, the war tables' and gates' braziers, the outposts' fire pits and braziers, the stalls' candles beside their lanterns, and the keeper's statue where an outpost stands it | A module's glows are gathered into lights 3 m across, so one drawn fire would burn for a whole row of candles or two braziers, between them; an outpost's brazier's flame and coals are one glow, whose fire could stand low in its bowl (unchecked); an outpost's props light lamps alone, with no drawn fire. Each wants its flames marked apart in its module, which a module's next bake can do |

## What waits

| Call | Chosen | Why |
|---|---|---|
| The invisible collision and the textures | Wait on the player naming the places they meant | The feedback says where of neither; an earlier pass already holds every box to what is drawn ([[What a Body Meets Keeps to What Is Drawn]]) |

Links: [[Gear]], [[Quests]], [[Navmesh]], [[Reach]], [[Layouts]], [[Prologue]], [[Interface]], [[Shipyard]], [[Sky]],
[[Cinema]], [[Cities]].
