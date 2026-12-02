---
type: system
status: live
code:
  - crates/room/src/public/mod.rs#schedule
  - crates/room/src/public/mod.rs#open_public
  - crates/room/src/public/mod.rs#keep_public
  - crates/room/src/public/fissure.rs#play_fissure
  - crates/room/src/public/raid.rs#play_raid
  - crates/room/src/public/chest.rs#open_chest
  - crates/room/src/public/walk.rs#walk_inert
  - crates/room/src/public/seen.rs#public_seen
  - crates/gear/src/chests.rs#open_chest
  - crates/layout/src/grounds.rs#mark
  - crates/layout/src/grounds.rs#store_boxes
  - crates/layout/src/grounds.rs#grounds_of
  - crates/navmesh/src/lib.rs#join
  - crates/foes/src/factions.rs#LATTICE
  - crates/protocol/src/public_wire.rs#public_offset
  - crates/room-wasm/src/public_door.rs#parting
  - client/src/network/publicMessages.ts#publicOf
  - crates/room/src/sea_events.rs#schedule
  - crates/room/src/sea_events.rs#tick_events
  - crates/room/src/sea_event_ships.rs#stand_event
  - crates/room/src/flotsam_chests.rs#open_sea_chest
  - client/src/game/seaEventsLaw.ts#seaSchedule
  - client/src/game/seaEventsLaw.ts#seaBannerOf
  - client/src/game/seaBanners.ts#SeaBanners
---
# Public Events

Saltmere's patrol zone, the Saltgrass Downs, runs public events on a clock, as Destiny 1's do: the Fissure, where the
Lattice pour out of the ground until players seal it with crystal, and the Grey Tithe's raid on a hamlet's stores. The
owner decided what they are ([[Public Events Run on a Clock, After Destiny 1]],
[[Public Events Are Built in Full, on Claude's Autonomy]]); the numbers and the rest are Claude's
([[Public Events as Claude Builds Them]]). The server's room is the only authority: the page draws what each snapshot
says.

## How it works

**The clock.** The zones that hold events are listed in `ZONES` (the room's), `EVENT_ZONES` (the layout's) and the
page's `publicLaw.ts`: the Saltgrass Downs (`saltgrass-downs`) alone. It runs one event every 15 minutes of wall
time, the Fissure and the raid in turn. A zone added to the list would start 5 minutes after the one before it and
run the other kind first, so the two would overlap for its last 3. `schedule(zone, minute)` gives the
event a Unix minute falls in and the minute it starts; it is a pure function, so the room, the page and the tests agree.
The host sets the room's minute about once a second; an event begins in the first tick its minute comes, and a room
opened during one starts it with the countdown its start minute leaves, to the minute. A room keeps no event across
its closing. A room left empty stops ticking but may stay open: when the minute it is given jumps, its event keeps no
more than the countdown its start minute leaves, and one past its end is ended quietly, with no result, no chests and
its foes gone (unjumped, two minutes past its end). An event has 8 minutes; won or failed, its result shows for 12
seconds, and the next is shown from then.

**The grounds.** The layout marks them with its other sites ([[Layouts]]), in the Saltgrass Downs alone: three stores in
the first hamlet with room for them (Saltgrass), on clear ground beside its houses within 35 m of its plaza, 8 m apart,
1.5 m clear of every building, set piece and prop and 2 m off every way; the point its raiders come in from, 36 m out
toward the zone's nearest camp (Tithe Camp; in a zone with none, from the shore), or where a house or a way stands
across every point of that line, on the nearest bearing either side of it, 15 degrees apart and six turns at most, that
has a clear one (`grounds::way_in`); its banners stand either side of that bearing; their two banners, 28 m out, 6 m
either side; and in its first wilds (the High Downs) where its fissure opens, 12 m (or 9, or 15) from its middle beside
the obelisk its battlefield stands there, on ground 15.4 m east and west and 9.8 m north and south (the fissure's own
mesh, square to the grid, its long side east and west) clear of the obelisk, the ruins and everything standing, and the
spot its crystal growth rises, 14 to 20 m from the fissure. A store stands square to the grid as one of three stacks
(the page draws store `n` as the stack after its own), and its box, which a body runs into on the page and in the room
alike, covers that stack and the plundered one it turns into: 2.604 by 2.049 by 1.73 m high, 2.5 by 2.224 by 1.4 m, or
2.6 by 2.049 by 1.0 m; each is laid out in 2.604 by 2.224 m, room for any of them. The bake writes a zone's grounds into
its node file, for the Saltgrass Downs only: the Fissure's at its fissure's site, 25 m round, with its growth's spot;
the raid's at the middle of its stores, reaching 10 m past the farthest (20 m at least), with its stores, approach and
banners.

**The navmesh.** A node's room bakes its mesh round its garrison only ([[Navmesh]]). As a zone's room opens, it bakes a
rectangle round each ground (the Fissure's circle and its growth's spot; the raid's circle, its approach and where its
waves form) 16 m further, as far as a player shoots into the fight from, and joins them to the garrison's as parts of
one mesh, with no way between them. Baking both grounds as the Saltgrass Downs' real node file opens, natively in a
release build, measured once (tested offline): 466 ms. In Node's WebAssembly the room opens in 0.75 to 0.95 s, as
"Limits" gives.

**Its foes**, its growth and its tithe-taker among them, stand at the event's level (the top of the island's band,
raised by the voyage's seas), at home round the event's ground. Each but the growth and the tithe-taker hunts the living
player nearest its home as it stands, wherever they are, and fights a player within a leash of the event's reach (its
ground's radius, or its farthest point from its middle past it: the growth's spot, the approach, where the raid's waves
form) and 16 m more, measured from its own place (the ground's middle, or a Collector's post at its store), on ground
the room's mesh covers, or anywhere within 14 m of it ([[A Foe Gives Up Only When the Player Is Far Away]]); past that
it gives them up and walks back. A zone's room that holds events stands 48 foes alive at most and keeps 16 of them for
its event (the most it stands at once: a Fissure's living foes short of a wave, its fullest wave and its growth or
Warden); its garrison stands again, calls and arrives, its territories stand, a road's kill goal stands its group, and a
road's ward, waves, ambush and watchers stand, only while the foes not of the event stay within 32, as in any patrol
([[Enemies]], "Limits"). The growth, the Warden and Marrow stand half their health more for each player at the event
beyond the first (the most seen at the Fissure; those on the raid's ground as Marrow comes). The Fissure's growth and
the raid's tithe-taker the room handles itself: their brains are left be, so neither moves on its own nor strikes; the
growth stands where it rose, and the tithe-taker walks the navmesh at his own pace, keeping his way from tick to tick;
their statuses still wear off. A raid's approach, where its waves form and its raiders' home (the stores' middle) are
put on the navmesh as it begins, at its nearest point.


**The Fissure.** It opens and a wave of the Lattice pours out of it, 4 m round its middle, forming under a crown of
its crystal over the crack ([[Enemies]], "Arrivals";
[[Some Foes Stand Already, Others Arrive by the Tithe's Airships and the Lattice's Crystal]];
[[Foe Arrivals as Claude Builds Them]]): three foes and one more for each player seen at it beyond the first (six at
most), drawn from Husks, Flickers, an Idol and a Ravager. Another comes when two or fewer of its foes stand, but never
sooner than 30 seconds after the last, or 40 seconds after the last, while fewer than ten stand: the shards come at a
pace a group must keep up with. Each of its foes felled drops a crystal shard where it fell, an Elite or greater two. A
player walks within 1.5 m of a shard, reaching it ([[Gear]], "What a player reaches"), to take it, carries one at a time
and sets it within 6 m of the middle. A shard lies 30 seconds; a carrier who falls or leaves drops theirs where they
last stood. It needs 16 shards and 6 more for each player seen at it at once beyond the first, 40 at most; once sealed,
more players coming never raise it. Its four crystal spires (the module's parts) are boxes a body runs into while it
stands open; its mouth is open ground. Sealed, it closes: every foe of it still standing shatters, sharing no kill, and
it is won.
- **Heroic.** At 40% of the seal a crystal growth (an Idol's Elite health, named "Crystal Growth") rises at its spot
  for 45 seconds, rising over its first 2.4 and sinking over its last 3, as the page draws it, then is gone. A body
  walks through it: a box round it would stop every blow and shot at it. Broken in time, the event turns heroic: half of
  the shards still needed are added, every wave after holds an Elite (a Bulwark or a Ravager by turns), and the seal
  complete brings out the Warden (a Bulwark Miniboss, "The Warden of the Fissure"), posted where it climbs out 4 m from
  the middle under a crown of its own, clear of the spires that stand until it falls, who must fall to win; then the
  rest shatter.
- **Bonus:** sealed with at least half of the 8 minutes left; a Warden falling later keeps it.

**The raid.** Its banners are planted and its first wave is brought by a Grey Tithe airship, set down 14 m beyond its
approach, away from the hamlet ([[Enemies]], "Arrivals"), and marches in: two Collectors, two Runners and a
Crossbowman, the Runners and the Crossbowman Minors. The second brings two Collectors, an Enforcer, a Crossbowman and a
Runner; the third two Collectors, an Enforcer, and a Marksman and a Reeve, both Elite; every other foe is a Major. One
Runner more comes in each for each player on the ground beyond the first (three at most). A party of two or fewer on the
ground meets each wave a rank lower where a type comes lower: the Runners, Collectors and Crossbowmen as Minors, the
Marksman as a Major Crossbowman. A wave is broken when its foes have all fallen; the next comes 30 seconds later, or
30 seconds after that while the room has no room for it, each by airship, standing some 10 seconds after it is called.
Each Collector is sent to the standing store nearest it, to defend its ground there, 1.9 m from the store's middle on
the side the raiders come from; one standing within 2.5 m of its store plunders it, alone in 20 seconds. A store
plundered sends its Collectors to the next and loses the bonus. Every store plundered, the raid fails; the last wave
broken with a store standing, the Tithe give up and march out, and it is won.
- **Heroic.** With the second wave comes the Tithe-Taker, an Elite who never strikes, or as soon after it as the room
  has room for him, by airship, his round's time counted from when he stands. He walks from where the waves form to
  each standing store, nearest first, counts it for 10 seconds, and walks back out, at the pace that makes his round
  50 seconds (1.2 to 3.5 m a second); his time up, he is gone wherever he stands. Killed before then, the event turns
  heroic: the third wave holds an Enforcer Elite and a Marksman Elite more (they come at once if it is already in,
  eased for a small party as the wave is),
  and a fourth comes, led by Reeve Ancel
  Marrow, the Tithe's Hand (a Reeve Miniboss), with two Collectors and an Enforcer Elite; each player who struck him
  within the share's time of his fall, as a kill's pay is shared, is given the Reefwall's Old Boss if they gather its
  pieces ([[Quests]], "Atheric quests"). A raid waits for the tithe-taker to go before it can be won.
- **Bonus:** no store lost.

**Failing** by time or by stores leaves nothing lasting. Its foes withdraw, the room moving them: the Lattice into the
crack, the Tithe back to where they formed, at 4 m a second, each gone once it gets there or within 8 seconds.

**Taking part, and the chests.** A player took part who stood on the ground for 30 seconds of the event, or struck one
of its foes, or set a shard; their part is kept by their account, so leaving and coming back loses none of it. On a win
each of them gets a chest of their own, 3 m from the ground's middle on their side, seen by them alone: tier 1 won,
2 won with the bonus, 3 heroic, 4 heroic with the bonus. They open it within 2.5 m, reaching it ([[Gear]], "What a
player reaches") (`Asked::OpenChest`, ask 21 by the chest's number among their drops); it pays at once and is gone, so
it never pays twice. One not opened is opened for its player as its 2 minutes run out, or as they leave the room: the
server opens a leaver's chests (`room_parting`) before it keeps their character. A chest is of the event's level, raised
by the voyage's seas, and its XP and Aurem are the seas' reward times as much, as a kill's are. It holds, by tier:
1,500, 2,200, 3,200 and 4,500 XP and 120, 180, 260 and 360 Aurem at level 5, each growing with the event's level as a
kill's worth does, the XP growing the worn Art and the faction pledged while its cape is worn as a kill's XP does; 2, 3,
5 and 7 of each Fragment and 3, 4, 6 and 8 of the island's resource, the same at any level; one Essence of each stock
from the first heroic chest a player opens each day, at any level, and none from any other, as Destiny 1's first gold
event of the day sent an Ascendant material (`FIRST_HEROIC_ESSENCE`, kept with the day's record); and a Vestige always,
of the event's level, a foe's colours from a plain chest (a Major's) and a Boss's from a heroic one ([[Gear]]'s colours
by rank), the bonus's tier rolling twice and keeping the better; a Normal one comes as its item, kept in its slot's
nine, else the vault, else the mail ([[Gear]], "Commons drop as themselves"). Opened by its player, the chest pours its
Vestige out toward them, to be taken by walking over it ([[Gear]], "Drops"). One opened for them as it lapses puts its
Vestige in the ten, else the vault, and with no room there either on the ground where the chest stood, as any drop does;
a leaver's goes to the vault however full, since the ground they leave would lose it. Any chest, the raid's among
them, also gives 1 in 8 one of the public events' unique pieces of furniture not yet found, the Fissure Crystals then
the Tithe Strongbox ([[Decorating]], "Where a unique piece is found").

**The wire.** A snapshot of a zone's room carries `public_event` ([[Server]]), but one built on a base leaves it
out while it stands as the base's counted on, the page counting its countdowns on alike ("Limits"): the event running or
showing its result (kind 1 the Fissure, 2 the raid, 0 none) and its phase (0 waiting, 1 running, 2 won, 3 failed), its
ground and radius, its countdown in ticks; the next's kind, ground and ticks until it starts; its stage of how many; its
progress toward what it needs (shards set of shards needed, or the stores' health left per mille); its heroic task (0
not yet, 1 offered, 2 met, 3 missed) and its window's ticks; whether its bonus holds; the ticks until a raid's next wave
comes in (0 while none is on its way); and its marks, each a 24-byte struct, its place in f32: the fissure (how far
open), the growth (rising, standing, sinking, broken), each store (whole, plundered; always, even waiting), each shard
lying (its life left) and carried (by whom), the tithe-taker (arriving, counting, leaving), each banner and the
approach; and, in the Saltgrass Downs, Widow's Walk's lamp (9: its phase, 0 dark, 1 burning, 2 the Long Wait, 3 the
Reeve, 4 won, 5 lost; its number the signal-men still to come or standing; its health the fires lit of three) and each
of its warning fires (10: 1 cold, 2 lit) ([[Quests]], "Hidden missions").
New fight events: 16 begun, 17 next stage, 18 a shard taken, 19 a shard set, 20 heroic met, 21 heroic missed, 22 won,
23 failed, 24 a store plundered, 25 a chest opened. A heroic window still open as the event is won or failed is told
missed before the result, so the result is the last beat of its tick. A foe carries the name it stands under, if any; a
drop of kind 3 is a chest, with its tier. The browser reads it all in `client/src/network/publicMessages.ts`.

**Agreement.** Every path is tested natively in `crates/room/src/public/`. Two scripted players, reading only their
snapshots, play a whole Fissure and a whole raid through the room's door
(`crates/room-wasm/src/public_door_tests.rs`), at level 6 with Rare gear at 6: they win the Fissure, heroic, and
meet the raid's heroic task and fight it to its countdown's end, losing its last wave ("Limits"), under `main`'s fight
(its harm ×1.5 and ×0.75, its foes' pace and their swings at seven eighths, and the swings' chain the room keeps
whatever stroke is asked) ([[The Balance Pass Goes Halfway Back, and Loot Follows Destiny 1's Order]],
[[The Audit's Leftovers Are Fixed as Claude Suggested]], [[The Balance and Economy Pass as Claude Shapes It]],
[[A Foe's Plain Swing Takes Seven Eighths of Its Time]]); the same script, run through
WebAssembly by `server/public.test.ts`, comes to the same fingerprints ([[Agree to the Bit]]).

## At sea

The owner approved public events at sea too
([[The Tithe Takes Its Tenth, Derelicts Are Boarded, Storms Are Seen Coming, and Strikes and Events Come to Sea]]);
how they run is Claude's ([[The Sea, Islands and Fishing as Claude Builds Them]], "Sea strikes and public events at
sea"). The sea room runs them (`sea_events.rs`), apart from the land's rooms.

**The clock.** In the Grey Tithe's two waters by turns: the Sunscorch Coves at the top and bottom of each hour, the
Rimeholt Deep at a quarter past and a quarter to, so the sea runs one at a time. Each water runs a Tithe convoy and a
merchantman beset in turn, and the two waters run different ones at once. `schedule(water, minute)` is pure, and the
page's `seaSchedule` agrees with it minute by minute. Each has 8 minutes; its heroic task is the whole of it within
5; won or failed its result shows for 12 seconds. The sea waits for its minute as a land room does.

**A Tithe convoy.** A laden Tithe Brig (the Fluyt, their tribute ship, is not built: [[Hulls]]) with a Schooner ahead
and two Sloops on its quarters sails the last 2.9 km of a friendly lane to its water's port at 7 m/s, so it makes port
with a seventh of its countdown to spare. A lane to a port in a locked sea is sailed only as far as it stays in the sea
players sail ([[World Map]]): passing out of it, the convoy has made port. A player within 750 m of one of its ships
begins a fight with it and those near it, and the rest still at sea within 1.5 km of the fight come to its aid; those
not fighting hold while the laden ship fights. Sinking it, or its striking, wins the event; its making port fails it.

**A merchantman beset.** A merchantman of the houses, a Brig flying its house's colours as the traffic's ships do
([[Sailing]]), lies 4 km farther out along the same lane under the guns of a Tithe Schooner and a Sloop. Their fight
runs with no player in it until one comes within 750 m of its ships; it becomes theirs, the merchantman beside them
under their flag ([[Naval Combat]], "At sea"). Its Tithe ships all sunk or struck with it afloat wins it; its going
down fails it. Saved, it sails for Overlook.

**Taking part.** A player out of home waters takes part who sails within 2 km of its middle or of a ship still in it
for 30 s, or fights in a fight holding one of its ships; the first time, the sea tells them they are counted (line
46). Parts are kept by account, as on land.

**Its chests.** Won, each player at sea who took part finds a chest in the flotsam where it ended, lying 10 minutes,
opened for them as it goes if they leave it. It pays as a land event's chest (`open_chest`): tier 1, or 3 where its
heroic task was met, with a chance at the public events' unique pieces of furniture, and it counts toward the event's
triumphs in its water. The sea tells what it paid (line 45).

**Seen.** The sea's snapshot carries it in the table the land's do (`PublicEvent`), kind 3 a convoy and 4 a
merchantman: its middle (the laden ship, or the merchantman), 2 km round, its countdown, the next one's kind, place and
time, the laden ship's or merchantman's hull per mille, its heroic task, and a mark for each of its ships (9 a Tithe
ship, 10 the laden ship, 11 the merchantman), each one's hull and whether it is at sea, fighting or gone, and the
convoy's port (12). Its ships are drawn at sea as hostile and friendly ships are.

**The page at sea** (`seaEventsLaw.ts`, `seaBanners.ts`). Within 4 km of its middle the banner stands under the compass,
as on foot: "Public event at sea", its name ("The Tithe Convoy", "A Merchantman Beset"), its water, its countdown, what
to do, the laden ship's or merchantman's hull and the heroic task; it slides in as it begins and as it is won or fails.
The tracker shows its steps, the Tithe ships afloat counted. From 4 to 8 km the status line says it is near. The held
map at sea rings it in red with its name and time left ([[Held Map]]).

## The page

The snapshot's `public_event` is kept by the fight (`Fighting.public`), and its events (16 to 25) apart from the
fight's, which read every event as a blow. Each frame on foot, `game/publicView.ts` turns them into what the player
sees and hears; the words are `game/publicLaw.ts`'s, worked out from the event alone.

- **On its ground only**
  ([[Walk-in Windows Are Seen Through and Larger, Public Events Show on the Map, and So Does Every Player]]): the banner
  and the tracker's steps show while the player stands inside the event's ring (`inEvent`), running or showing its
  result; elsewhere neither shows, and the held map marks the event while it runs, with its name and the time it has
  left ([[Held Map]]). Between events no banner shows anywhere. The compass still marks the event's ground, and the
  tracker still counts a chest left lying.
- **The banner** (`combat/publicBanner.ts`), drawn as nodes of the game's own interface as every part of the HUD is,
  stands in the compass's column under the compass and over the boss bar and the target's plate, so neither stands on
  it, 440 px wide at most or three quarters of a narrower view (in a view under 480 px high, two lines across three
  quarters of it, clear of the crosshair: the result once over, the name, the heroic task and the clock, then the
  objective and its count).
  Running: "Public event" (or "Heroic public event") over the name and place, the countdown at the right, the
  objective and its bar (shards set of needed; the stores' health, with the wave in the objective and the next one's
  countdown while it comes), the heroic task with its window's countdown while it is open ("Break the growth", "Kill
  the tithe-taker"; for its first 5 s the call "A crystal growth rises: break it!" or "The tithe-taker has come to
  count: kill him before he goes") or "Heroic" once met, and the bonus ("seal it before 4:00", "lose no store"),
  struck through once lost. In the last minute the clock is red and pulses. A player carrying a shard reads
  "Take the shard to the fissure"; a store under attack puts
  "Store under attack" before the objective. Over, for
  its 12 s: "Event complete" with the chest's tier, or "Event failed" and why. Its tone (gold, heroic orange, won green,
  failed red) runs down its left edge; it slides in afresh at each beat (begun, a stage, heroic met or missed, won,
  failed, the heroic chance opening with an orange flare), and as the player steps onto the ground. A screen reader
  hears each beat and each stepping on (`announce`), never the ticking clocks. In a view under 1024 px wide the tracker
  gives way to it while an event runs or has just ended (it holds the same objective), and at a phone's width (600 px)
  the place's name does too.
- **The tracker** (`tasks.ts`) holds the steps while one runs: the shards still to carry or the Warden; the wave and
  the stores still standing; the heroic task; the bonus while it holds. After, "Open your chest (1:48)" while a chest
  lies, over the two minutes it lies, its clock never read out. The page counts it, and the next event's last minute, on
  the wall's seconds. As every task, it stands 10 s and fades, and a clock brings it back for none ([[Interface]], "The
  task tracker";
  [[Bounties and Quests Taken Show as Pickups, Ship Materials Join the Inventory, and the Tracker Fades]]).
- **The boss bar** shows the climax's Miniboss, the Warden or Marrow, without the phase line; the music takes its
  boss part while one stands. On the ground of a running event the music holds at tension at least, at the peak in
  its last minute and once heroic is met.
- **The compass** marks the ground, the heroic task's target while its window is open, a chest waiting and a store
  under attack ([[Interface]], "The compass").
- **Marks**: a ring at the ground's edge while it runs, laid on the land arc by arc, orange once heroic is met; a
  pillar of red light over each shard on the ground, fading with it; an orange one over the growth or the tithe-taker
  while the heroic window is open; a tall gold beacon over the ground for a player outside it, from a minute before it
  starts; a pillar over each chest waiting; the fissure's 6 m lip round a player carrying a shard; a small bar over
  each store while a raid runs (red and flashing under attack, a ring round the store filling as it is plundered, an
  orange one round the store the tithe-taker counts); the seal's shock ring spreading 45 m. `game/publicMoments.ts`
  works out these moments from the event as it was and as it is.
- **Props**: the marks go through `eventProps()` to the props' drawer every frame, each carried shard moved to its
  carrier's off hand as drawn (the player's own low in the left of a first-person view); the player's chests come
  from their drops (drawn as props, not as drop pictures), each the owner's chest from DFO built in code, a plain
  one timber with an iron hinge and a gold latch, a heroic one larger and all its metal gold ([[Pick - Chest]],
  `client/src/city/chestModules.ts`), and E within 2.5 m opens the one in reach (its lid swings open to 77 degrees
  and it stands open 6 s from the asking). The fissure, its scar and the stores stand square to the grid, as the
  room stands them; the Tithe's banner is drawn in its grey canvas. The page's own movement and fight stand the
  fissure's four spires (`game/fissureSpires.ts`) at the event's ground while it runs, as the room does, and takes them
  away once the room is lost. The crystal's lamps go
  with them, and a warm one at each raid banner's head. The fissure's chasm is seen through its mouth: each point of it
  under the ground is drawn at the depth where the eye's line crosses the land at the foot, a little nearer, so the land
  there gives way and nearer land or houses keep theirs. Its crack flares at each beat, its width eases to the room's,
  and a shard set arcs into it over 0.4 s. The Fissure won bursts the Lattice's death wave at four times a man's size
  where it seals (`sealWave`), in its picture's own texels; each Lattice foe coming while it runs climbs out of its wave
  played backwards. A raid won topples its banners; a failed Fissure closes into the plain turf. A Lattice figure is
  shaded darker than a man, its crystal's bright points glowing of themselves at night
  ([[The Lattice Is Shaded Darker, With Detailed Attacks and Projectile Tracers]]). The ground trembles (the camera's
  shake) as the Lattice pours out, a shard is set and the seal bursts. A room lost leaves no event on the screen but its
  stores, whose walls still stand; a page come mid-event replays no beat; and one back from a hidden tab slides the last
  beat in, but plays none of the sounds, stings, chimes or tremors kept meanwhile.
- **Sounds**, all samples the game already holds, none longer than 4.5 s, each held 5 s at most and faded
  (`HEARD_MOST_S`, `combat/worldSounds.ts`): the ground splitting (`amb.ice.crack`) or the Tithe sighted (`foe.alert`)
  as one begins and at each stage; a shard taken (`element.cosmic`, and the player's own chimes) and set
  (`finish.cosmic`); the growth broken (`shield.break`) or the tithe-taker killed (`kill`); the seal's burst
  (`story.crash`); a store plundered (`sea.ship.break`); a chest opened (`ship.ready` and the interface's open); a
  heroic task missed (the interface's refusal, in its ring alone); the heroic chance (`cast.charge` at its target); the
  Warden climbing out (`amb.ice.crack` and `story.crash`); a chest coming (`drop.land`); the last ten seconds (the
  interface's `tab`, in its ring alone); a Fissure failed (`amb.ice.crack`); a raid won (`story.flash`) or failed
  (`story.crash`). The next a minute off and the start make no sound of their own: the pickup's thud and chime are a
  pickup's alone ([[No Sound in the Patrol Zone Plays at Random]]). The interface's own (the chimes, the `tab`, the
  refusal) are not played while the game is paused. A chest opened shows in the reward feed with its tier as four pips,
  its XP and its reputation. **Stings**, through the music director's `moment`, in the place's own fight score, for a
  player in the event's ring alone: its victory for heroic met and won, its defeat for failed; a start stings nothing.
- **Alone**, the page asks its land worker for the node's grounds (`land_grounds`, from
  `layout::grounds::grounds_of`, which the bake calls too, on the same layouts), so a room in the page runs the
  events the server's does. Under `npm run dev` (or a build made with `NODE_ENV=development`),
  `/?offline&at=<zone>&public=fissure|raid` sets the room's clock so that event starts at once.
  Beside it, `&speed=<n>` runs n room ticks a drawn frame, `&bots=<n>` joins n scripted players that play the event
  as the rules' test plays it (`network/publicBots.ts`, the same `decide`; the browser's test proves they reach the
  rules' fingerprints), and `&heroic=0` leaves the heroic task alone. The bots and the page's own player stand at the
  test's level 6 with Rare gear: two bots seal the Fissure either way and, since each raid wave lands by airship some
  10 s after it is called, hold the raid's stores either way (`server/public.test.ts`). The page puts `__play` on the
  window for a picture script: its `speed`, `putPlayer`, `read`, and `until` (a test of each tick's snapshot that stops
  the frame's ticks once met), and `__qaLook` turns the camera without arriving again, so the room plays on. None of it
  is in a production build.

## Limits

- A ground's mesh that overlaps the garrison's joins no way across the two; whether one of the Saltgrass Downs'
  grounds does is unchecked.
- A zone's events wait for the host to set the room's minute, and a room never holds an event across its closing.
- The door test's scripted players stand over Saltmere's band of 1 to 4 ("Agreement"). They take a foe as standing
  while it is not dead (a sliver of health crosses as none) and wait 8 m from one still arriving, guarded: they seal
  the Fissure heroic at tick 16,378, and meet the raid's heroic task but lose to its fourth wave, Marrow felling them
  one at a time while he heals walking home, the stores at 732 per mille at its countdown's end. The room's own raid
  test, striking each foe once it lands, wins it heroic (`raid_tests.rs`), and so do the page's two bots beside its
  standing player (`server/public.test.ts`). The events'
  pacing ([[Public Events as Claude Builds Them]], "The Fissure's waves", "The raid's waves") comes from scripted runs
  at levels 2 and 4 with plain and magic gear, two to four players, made once: not kept in the repository, and not made
  against the rules as they stand (the great foes' health, the leash, the heroic third wave's easing).
- Built and tested but not pictured on the page: a store plundered, the tithe-taker counting and leaving, Marrow, the
  Tithe giving up, the raid's chest, the growth sinking unbroken, a lid swinging open, the scar risen, the Lattice's
  glow at night and the seal's wave in its picture's own texels.
- The props are pictured drawn on a page playing alone (its room in the page or in its own thread, a development or
  a production build); in a server's room they are unchecked.
- The Heart is in the roster only: it has no phases of its own and stands in no event.
- The stores, banners, fissures and growth spots are chosen before the layout stands its beacons and resource marks,
  climbs, cliff stairs, retaining walls, footbridges, talus and graves, so they could meet;
  `crates/room/tests/grounds_planned.rs` holds the Saltgrass Downs' finished layout's grounds clear of every box but the
  stores' own, and each fissure clear of its battlefield's obelisk and ruins.
- A vault filled past its 20 by a leaver's chest shows more than its limit until its player takes some out.
- The fissure's chasm is drawn a little nearer the eye than the land at its mouth ([[Modules]], "Limits").
- A chest's two minutes in the tracker run from when the page first saw it: a page come later counts the whole two.
- A store's box covers both its whole and its plundered stack, so a body meets it as the larger of the two.
- The fissure's spires are not in the navmesh: a Lattice foe's way may run into one.
- A snapshot built on a base leaves the events out while they stand as the base's counted on, but whenever anything
  of them changes (a shard's life, the tithe-taker's step, a store's health) they come whole, every mark among them,
  24 bytes each. Over the door test's two players a raid's snapshots average 602 bytes and a Fissure's 610; waiting,
  the events cost a snapshot nothing.
- Opening a zone's room bakes both its grounds' navmesh. Measured once in Node's WebAssembly, a release build
  opening the bake's own node file, fresh each time, three times on a machine shared with other work:
  Saltgrass Downs 0.75 to 0.95 s (its garrison alone 0.21 s at most); the module's memory after it 48.8 MB (27.7 MB
  at most without the grounds), and a WebAssembly memory never shrinks. Under the isolate's 128 MB, so the grounds are
  still baked as the room opens.
- The page stands the fissure's spires on its movement's floor, which counts a box a step high; the room stands them
  on the bare ground. They agree because a fissure's ground is chosen clear of everything standing.
