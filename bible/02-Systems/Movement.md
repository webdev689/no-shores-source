---
type: system
status: live
code:
  - crates/movement/src/step.rs#step_body
  - crates/movement/src/step.rs#boost_run
  - crates/movement/src/body.rs#TUNING
  - crates/movement/src/body.rs#TICK_SECONDS
  - crates/movement/src/blocks.rs#ground_at
  - crates/movement/src/near.rs#Blocks
  - crates/movement/src/blocks.rs#pushed_out
  - crates/movement/src/terrain.rs#Terrain
  - crates/movement/src/heights.rs#Heights
  - crates/movement/src/floats.rs#fingerprint
  - crates/movement-wasm/src/lib.rs#movement_step
  - crates/movement-wasm/src/lib.rs#set_ground
  - crates/room/src/floor.rs#standing_on
  - crates/movement/src/platforms.rs#PlatformCourse
  - crates/movement/src/platforms.rs#platform_ride
  - client/src/rules/movementRules.ts#startMovementRules
  - client/src/player/player.ts#updatePlayer
  - client/src/game/lateTicks.ts#lateSeconds
---
# Movement

How a body moves, by rules built to run the same on a server and in every browser: walking and running, up steps
and off edges, jumping and falling, catching a lip to hang, mantle or vault, shimmying along it, and climbing a
wall too high to grab. The [[Test Ground]] plays it with DFO's controls ([[The Player Plays as in DFO]]).

## How it works

- **One crate for every machine.** The `movement` crate holds the rules. A browser runs it as WebAssembly through the
  `movement-wasm` door, and the [[Server]] runs the same crate in its rooms
  ([[Clients Predict With the Shared Rules]]). Its sines, cosines and arctangents come from `libm`, a pure-Rust maths
  library compiled into it, so every machine rounds them alike ([[Agree to the Bit]]).
- **Ticks.** A body moves in whole ticks of 1/60 s. Each tick takes the body and the player's controls: forward and
  sideways (held to -1 to 1), the look's bearing (wrapped within half a turn either way, as the fight's rules take it,
  so a browser's step and a room's agree), run, mounted, and jump, let go and the rider's boost pressed. A control
  that is not a number counts as none, so a body never takes one in. A press between two ticks is kept for the next.
  The view turns every frame. The body is drawn eased from the tick before toward the last, so it moves smoothly, a tick
  behind.
- **A rider's boost.** A boost tapped while mounted, once the last has recharged, sets the body's two clocks,
  `boosting` to `boost_seconds` and `recharging` to `recharge_seconds`. Each tick `boost_run` runs `boosting` down
  first and `recharging` only once it is spent, so a boost lasts 4 s and the next is taken 12 s after it ends. While
  `boosting` runs on a mounted body, its pace, walking or galloping, is `ride_boost` times its own. Dismounted, the
  clocks run on and the body goes at its own pace; a tap on foot does nothing
  ([[Other Ships Wear Their Players' Marks, the Sea Map Has No Fog, and New Players Ride a Bay That Bursts]]).
- **Blocks.** A course is a list of blocks, each a footprint, a top and an underside (`bottom`): a block from the
  ground up has its underside at or below the ground where it stands; a floor, a bridge or a roof has it over the
  ground. Each crosses as six numbers: west, north, east, south, top, bottom. The body, a square reaching 0.35 m each
  way from its centre, stands on the highest top under its centre within a step (0.5 m) of its feet (a footprint holds
  its own edges, so blocks laid side by side hold every point of their seam) and slides along a block's sides. A block
  is in the way only where it overlaps the body's column: its top over a step above the feet and its underside below the
  head. A move is judged where the feet end it: stepping down beside a taller block, the body is held where the drop
  would leave it overlapping that block, and slides on. A body walks under a block whose underside is over its head,
  stands on an upper floor's top, and falls off its edge as off any block.
- **Never inside a block.** Falling past the top of a block beside it, too slowly to clear it, the body is pushed out
  of it the shortest way, never past its far side. A body set down overlapping a block, as a blow's charge may leave
  it, is pushed out the same way before it moves. So no edge or corner holds a body fast. A block overhead, clear of
  the body's column, never pushes it. Hanging or climbing, a sideways move that would take the body into a block, the
  ledge itself or one meeting the wall, is not made.
- **The blocks near a body.** A course is kept with a grid over it (`Blocks`, `near.rs`), built once when the
  blocks are set: in the movement door, in a room, and in the room door's course. Each cell lists, in the course's
  order, every block whose footprint grown by the body's radius reaches into it, so a rule asks only the blocks of the
  cell under the point it tests. Every rule still tests each of them itself, and those left out could not have held
  the point, so the answers are the whole list's to the bit, first block found included. A cell is at least 2 m a
  side, and a course has at most about 16,000 of them; building the Saltgrass Downs' grid takes a quarter of a
  millisecond. A plain list still serves for a small course (the Test Ground's, a deck's). A straight line between
  two points, a look's or a noise's, asks the cells of the plan it spans (`near_area`), each block once, and reads
  every block a cell cannot hold (inside out, or not finite) besides, so a line is clear over the grid exactly as
  over the whole list (`crates/combat/tests/sight.rs`).
- **Moving platforms** (`platforms.rs`). A moving platform is a block that stands among a course's blocks, after
  them, where it is this tick (`PlatformCourse`). A body on the ground standing on its top, its middle over it, is
  carried with it before its own step, as far as the platform moved level that tick (`platform_ride`), sliding as a
  walk does, so a wall stops a body the platform would carry into it. The carry moves the body's place alone: a body
  that leaves the platform keeps only its own velocity. A Chasm's platform in a dungeon is one ([[Dungeons]], "A
  Chasm's platform").
- **Head room.** The body is 1.8 m tall. Rising, by a jump, a climb or going over a lip, its head stops at the lowest
  underside over it: its feet stay that far below and its upward speed ends. A lip is a block's top, and a slab
  overhead is never in the way, so it is never caught as a lip; a lip with no room to stand over it, under a floor
  above, is not gone over, nor mantled where what is over the body leaves its head no room to rise to the lip, as
  under a stair's high end. In the air a body never comes onto a top with no room to stand on it, as a table under a
  low ceiling: it keeps to where it was, so it is never pushed out from under the ceiling, through the walls round it
  (`crates/movement/tests/overhead.rs`).
- **Terrain.** The blocks stand on a terrain: any ground known by its height at a point (`Terrain`), so the rules
  need nothing of the crate that makes it. A node's room stands its bodies on the [[Land]]'s window round its node,
  and its city's boxes as blocks ([[Server]]); the [[Test Ground]] and its rooms use open ground at 0 m. A dungeon's
  room stands its bodies on the dungeon's own ground, its blocks a gallery's balustrades, a great space's ledges, a
  Crossing's sections and floats once opened, a chamber's climbed pieces and an Elite Dungeon's Ascents' pads, climbed
  as any block is ([[Dungeons]]). Where a
  terrain stands floors over one another, as a dungeon's storeys, it answers by the feet's height as well: the ground
  under them (`height_under`), its walls across a move (`walled_at`) and the floor under a shot (`floor_under`); a
  terrain of one floor answers these as it answers by (x, y). The rules ask them at every read of the ground under a
  body and every wall across its move. A body that joins or respawns in a node's room stands on the ground at its
  spawn, or on a block's top within a step of it.
  The ground under the feet is the higher of the
  terrain and the highest block top within a step. The feet follow the terrain up and down while a tick's drop is
  no more than a step; past that the body falls, and a fall lands on the terrain. A move whose path rises more
  steeply than the slope limit, or more than a step above the feet, is tried an axis at a time, as against a
  block's side, so the body slides along the rise. Walked slantwise, a slope too steep to walk straight up is
  climbed as steeply as the path rises. The rise is the terrain's own, so a block sunk into a slope is walked onto
  and off again. Climbing down a wall stops at the ground under the feet, the terrain or a block's top.
- **A grid of heights.** One terrain is a grid of square cells, each with its height or none (`Heights`), as a
  ship's deck is ([[Sailing]], "Its deck"). In a cell with a height, the ground blends the four cell centres round
  the point by nearness, leaving out any that hold none; a cell with none, or past the grid's end, stands 10 m over
  the highest cell, a wall at that cell's edge that no step or slope takes and no climb starts on, a climb holding
  to blocks alone. A wall is judged along the whole of a move, each cell it passes through in turn and both cells
  beside a corner it crosses, so a run's tick, longer than a cell, never carries a body through a wall one cell thick,
  nor between two walls that meet at a corner. So a passage one cell wide is walked to its end. A vault or a mantle is
  never taken across one of these walls, nor a shimmy along a wall: at a deck's edge the body stays on its side of a
  rail it jumps at or hangs from. A course of blocks laid over the open sea is held so by its rim (`Heights::rim`, cells
  of `RIM_CELL_M`): open under the blocks wherever one covers a cell's middle, a wall everywhere else, so no body leaves
  the blocks for the sea. The browser's doors make the same rim from the blocks (`movement_set_rim`, `fighter_rim`).
  No body climbs over it (`Terrain::climbs`): it takes hold of no wall, hangs from no lip, and goes over only a lip
  within a vault (1.2 m) of the floor under it, foes alike ([[Climbing Is Off in the Prologue]]).
  A body standing on it
  faces north (its bow). The browser hands it to its door as numbers (the grid's shape, then each height, NaN for
  none), the same numbers the sea room stands its walkers on.
- **Foes move by the same rules.** A foe's brain asks for the controls a player's keys would, and its room steps its
  body by them as it steps a player's ([[Foes]]); the [[Navmesh]] tries each of its climbs and drops by these rules,
  with those controls, before it lays one.
- **Crossing into a browser.** A body is 24 numbers, its boost's two clocks last, and its controls 8, the boost
  last, little-endian 64-bit floats in one fixed order, so no number is rounded on the way. The door keeps the course,
  and steps the body in memory it reserved once; it leaves alone memory too short for a step.
- **Predicting on the land.** The door also keeps a window of the land, handed over as the JSON the land's door cuts
  (`setGround`): every later step stands on it, the same ground to the bit as the node's room, and a body asked to
  stand does so on its ground. Anything that is not a window is open ground at 0 m again. The game's `standOn`
  (`game/footGround.ts`) sets a node's window and its city's boxes together, for the browser that predicts a node's
  room ([[Server]]).

## How the body is held

| Mode | What moves it on |
|---|---|
| Ground | Walks, runs or rides where the controls point; let go does nothing. A jump, once the feet have stood 0.1 s, lifts it into the air, or goes over a lip within reach (1.8 m). Pressed into a wall too high to grab, stopped across its face however it slides along it and looking within 45° of square, it takes hold square to the wall and climbs ([[A Tall Wall Is Climbed Within 45° of Square]]). Off an edge higher than a step, it falls |
| Air | Falls under gravity. Pressed into a wall with the lip within reach (1.95 m in the air), it hangs, facing the way it looked as it caught the lip, square or not, or goes over a low lip |
| Hang | Hung as it was caught, never turned square. Sideways shimmies along the lip's face, only while the lip is still held both as caught and square to it, so a shimmy never rounds its end; forward goes over, square to the face, so it lands on the top as from a square hold; let go lets go |
| Climb | Forward climbs and sideways moves along the wall; a jump kicks off it; at 1.8 m below the lip, it hangs. The
lip of a face built of blocks stacked flush is the top of the stack, so a seam is climbed past, and a hold caught at a
seam climbs on. A block on the wall's top is stacked on it only where its face is as near as the wall's, it reaches back
over the wall's face, and it runs along the wall where the body holds it: one set back on the top, one standing wholly
out past the face, or a post beside the hold, is not |
| Mantle | Rises first, then goes over onto the lip. Where it would land past the lip's end, as from a hold caught slantwise there, it lands on the nearest point of the top along the face |
| Vault | Arcs over a lip up to 1.2 m on a block up to 0.8 m deep, landing 0.2 m past it, met head on or slantwise |

## Tuning

DFO's numbers ([[The Player Plays as in DFO]]), in `TUNING`: walking 4.43 m/s, running 7.59; a foe on the ground at
three quarters of those ([[Foes]], "Moving"). A jump leaves at 4.5 m/s against gravity of 20 m/s², about half a metre
high. Shimmying and climbing go at 1 m/s. Riding goes at 6 m/s and galloping at 12, until No Shores has riding speeds of
its own; a rider's boost goes at 1.5 times the horse's pace (`ride_boost`) for 4 s (`boost_seconds`), then takes 12 s to
recharge (`recharge_seconds`), the owner's numbers. A mantle or vault takes (0.25 + 0.22 × rise) × 1.05 seconds, DFO's
time at middling skill. The eye stands 1.7 m over the feet; the crown 1.8 m.

The slope limit is the game's own: terrain rising 1.19 m a metre, about 50°, is the steepest walked up, Claude's
choice ([[The World Is Claude's to Mold]]). The pace is the same up a slope as on the flat.

## Agreement

A scripted run over a small course, through every mode, is fingerprinted: FNV-1a over every number of the body at
every tick. `crates/movement/tests/agree.rs` takes it natively and `client/src/rules/movementRules.test.ts` through
WebAssembly, and both hold the same value.

Two runs over real nodes' windows are fingerprinted the same way: across Mistfall's social space on the rainforest
continent, into its parapet, over it and along the terrace beyond, then over a patrol area's open land. The room's
side (`crates/room/tests/agree_node.rs`) takes the windows and boxes the bake cuts and steps them natively; the
browser's (`client/src/rules/nodeWindow.test.ts`) generates the continent and settles its city in the land's door,
cuts the same windows there, and steps them through the movement door. Both hold the same value.

A tick's cost among a patrol area's boxes: bodies run 600 ticks each from the Saltgrass Downs' spawns and from
every fiftieth of its 21,971 boxes, turning, running, jumping and letting go among its buildings. Natively
(`cargo test --release -p room --test near_blocks -- --ignored --nocapture`) a tick takes 238 µs over the whole list
and 8.0 µs through the grid; its boxes keep to what is drawn ([[Layouts]],
"Boxes", [[What a Body Meets Keeps to What Is Drawn]]). The same test steps every run over the list and over the grid
and holds them equal at every tick.

## Limits

- The Test Ground stands bodies on open ground at 0 m; a node's room, and the [[Game]] on foot in a node, stand them
  on the [[Land]].
- A body that lands on terrain steeper than the slope limit stands there and does not slide down, so a jump can
  gain height up a slope too steep to walk.
- A body slides along a rise too steep for its path an axis at a time, as along a block, not along the rise's own
  contour.
- Stepping up onto a block on foot, the head is not checked against a ceiling: a step can take it up to 0.5 m into
  an underside just over it, as up a lighthouse's stair under its door's arch.
- Pushed out of a block it fell beside, a body moves up to 0.35 m sideways in one tick.
- Whether the body is mounted is the client's to say; the rules take it as a control.
- A frame counts for at most 0.1 s, so below 10 frames a second the body moves slower than real time. On foot
  (`lateTicks.ts`), the player's own ticks, and a room in the page with them, make up a slow frame to 0.3 s: the 24
  ticks a room waits on late inputs less the 6 it leaves once they come again ([[Server]], "A player whose inputs
  stop"), so its inputs keep the room's clock and are not stood still for. The rest of a longer frame is not made
  up: the room has stood the player still for it.
