---
type: system
status: live
code:
  - crates/fishing/src/act.rs#Act
  - crates/fishing/src/act.rs#Pressed
  - crates/fishing/src/act.rs#Bite
  - crates/fishing/src/act_numbers.rs#numbers
  - crates/fishing/src/tuning.rs#zone_deg
  - crates/fishing/src/tuning.rs#wait_mult
  - crates/fishing/src/tuning.rs#throw_m
  - crates/fishing/src/tuning.rs#cast_point
  - crates/room/src/gather/fishing.rs#angle
  - crates/room/src/gather/fishing.rs#cast_at
  - crates/room/src/gather/fishing.rs#sea_ahead
  - crates/room/src/gather/fishing.rs#line_lands
  - crates/room/src/gather/fishing.rs#land_line
  - crates/room/src/gather/fishing.rs#keep_angling
  - crates/room/src/gather/sites.rs#DUNGEON_NODES
  - crates/room/src/gather/sites.rs#dungeon_waters
  - crates/wilds/src/pond.rs#pond
  - crates/protocol/messages.fbs
  - crates/room-wasm/src/fishing_door.rs#fish_step
  - crates/room-wasm/src/fishing_door.rs#sea_spot
  - client/src/rules/fishingRules.ts#fishingOf
  - client/src/network/anglerMessages.ts#anglersOf
  - client/src/game/fishing/footFishing.ts#FootFishing
  - client/src/game/fishing/linePrediction.ts#LinePrediction
  - client/src/game/fishing/fishWorld.ts#floatOf
  - client/src/game/fishing/reelMeter.ts#meterOf
  - client/src/firstperson/rodFrames.ts#rodFrame
  - client/src/game/skillMoves.ts#skillMove
---
# Fishing

The fourth life skill: a rod cast at water, the bite struck in its moment and a fighter worn down with the look on it,
or the hook slips. A fish landed pays Bog Pearl as any gather pays its material, with the Fishing XP and the chances
of Aurem, a Vestige or a piece of gear:
[[Life Skills Come, Forestry, Quarrying, Gathering and Fishing, Each 0 to 100 With Its Own Tool]]. The act is DFO's
rod ([[Pick - Fishing]]):
[[Fishing Comes From DFO's Rod, Off the Deck Too, and a Keeper in Overlook Trades Fish]]. What the owner did not say
is Claude's ([[Fishing as Claude Builds It]]).

## Where a cast is taken

| Water | Where | Paid from |
| --- | --- | --- |
| The sea | Off the shore of a node's land or a sea island's ground, where the look meets it | The place's own table for Fishing |
| A forest block's pond | A Fishing node at the middle of the pond about half of Explore's blocks hold, at its water's height, from its shore or wading in | The block's table, spent until the day turns |
| A dungeon's water | A Fishing node at each water landmark it stands, at the nearest point of the water a body beside it reaches | The node's table, spent for the run |
| A dungeon's pool | A dungeon with no water landmark stands none or one a run at a wall | The node's table, spent for the run |
| A pile of Bog Pearl | A Fishing node an island already stood | The node's table, spent as any node is |

The sea is under the look when the cast's point (3 m ahead at the look's height, within 4.5 m of the eye) lies over
the sea no more than 5.5 m above its surface. Lakes, rivers, decks, social spaces and homes take no cast. A node of
water within reach comes before the sea.

## How it works

- **One act, written once.** The `fishing` crate holds the rod's act, ticked once an input from the player's own
  buttons: Use held, the attack held and the look's bearing. Use held draws the rod back, its line hanging ahead of the
  angler along the look, and let go the cast flies 3 m at 0.3 s held to 12 m at 1.5 s. Into a node of water the line
  goes where the water is, whatever the look, and the fish is fought there. The wait is 5 to 30 s, halved in the first
  and last hours of daylight and doubled in a storm over the water (none under a dungeon's roof). Up to three nibbles
  dip the float; a strike before the bite scares the fish for 3 s more. At the bite there is 0.6 s to strike.
- **The fight.** A fish that fights under 0.2 comes straight in. A fighter darts up to 28 degrees either side of the
  cast and rests between darts. With Use held and the look in the catch zone it tires; off it the line strains; let go,
  it eases. Tired out, it comes in; at full strain the hook slips; a fight past 25 s is lost. Every fish fights as DFO's
  plain one.
- **The Fishing level** widens the catch zone, 5 degrees either side of the look at level 0 to 8 at level 100
  (`zone_deg`), as DFO's rank widened it.
- **The room rolls the bite** as the line lands: the wait by the sky over the water, the zone by the angler's level
  and the act's own dice, on the room's dice for the gather. Nothing of it crosses before then.
- **The pay.** Only a fish landed pays, and it is always clean; a missed bite, a slipped hook and a fight run too long
  pay nothing ([[A Missed Bite, a Thrown Hook or a Fight Run Too Long Loses the Fish]]). A landed fish is a gather of
  Fishing: Bog Pearl by the yield rules, the XP, the extra chances, and the full bag's rule
  ([[A Full Bag Still Gathers While Something Asks for It, and What It Cannot Hold Is Lost]]).
- **Refused casts.** A cast is refused, its refusal the player's answer, fallen, mounted, struck in the last ten
  seconds, with a bag full of all the sea gives, or with no water under the look ("Cast at the water."). A node of water
  spent for them, or whose all their bag is full of, is passed over for the sea ahead, as the page casts; with none
  ahead the cast is refused as that node refuses. A menu open takes no cast. A line that lands on dry ground, the look
  turned while it was drawn back, is put away with the same refusal.
- **A line is put away** when its angler strays a metre from where they cast, is struck, falls, mounts or opens the
  menu, or its node stands for them no more. While it is out, from the input that casts it, the attack is the rod's
  strike and the weapon is put away, on the page as in the room.
  An ended line stays told 1.5 s.
- **On the wire.** Each input carries the rod's buttons (`Input.rod`: Use held for the rod, the rod put away). Every
  line out or just ended crosses whole in each snapshot to everyone in the room (`Snapshot.anglers`): its act's 47
  numbers, where its angler stood and the node it went into, none for the sea.
- **On the page.** E offers "Hold to cast" at a node of water within reach, or where the page's rules judge the look
  meets the sea on the ground they predict on (`fishing_sea`); any other use within reach comes first, and a line out
  keeps E. The page plays the line ahead of the room input by input through the same act in the room's WebAssembly
  module, and each snapshot sets it to the room's act and steps the inputs since again, as the body is predicted. The
  prompt's ring gathers as the rod draws back; nothing is said while the line flies and waits; "Strike" at the bite;
  "Reel" with the ring filling as the fish tires. Use held through a reap to its end casts nothing until let go. A room
  joined again holds no line, and the page's goes with it. The reel meter stands over the crosshair: a float dipping at
  each nibble, "Strike!" at the bite, and in the fight an arc with the catch zone, the fish's mark, the line's strain
  and the fish's tiring. "It got away" and "The hook slipped" come as toasts; a landed fish's pay comes in the feed as
  any gather's.
- **In the world**, every line in the room is drawn as ribbons: the line from the rod's tip, sagging while it waits,
  and the float, white under a crimson cap, dangling, flying, bobbing, dipping and running with the fish. In first
  person the player's own line is tied where the hand draws the rod's tip, as a shot leaves the muzzle drawn; else at
  the figure's. Cast into a node of water, it goes to the water before the room's word as after.
- **In the hand.** In first person the rod stands in the right hand, the weapon put away: the forge's picture of it
  for the line's state (at rest, drawn back, flying, waiting, the bite, the haul), each frame placed where its grip
  meets the hand. Seen from outside, the figure plays the forge's `angle` move, a frame for each state
  of the line, where the forge draws it whole for the dress.

- **Heard.** Every line in the room is heard where it happens (`LINE_SOUNDS`, each the owner's pick:
  [[The Life Skills Sound Heavy at the Tree, Crisp at the Rock, Soft in the Plants and Quiet at the Water]]): the cast
  and a fish lost at the rod's tip; the float landing, each nibble, the bite, the reel taken up, the fish darting off
  and a fish landed at the float. A line first seen mid-act sounds nothing until it next changes.

## Limits

- One fish for every water: no kinds, no fish items, no trophies, no weapons from the water.
- No fishing off a deck at sea, no schools, no keeper trading fish, no rod skins.
- The cast and a fish landed are silent until the owner picks their recordings.
- A line another casts into a water spent for the player since before they came floats on the ground there, under
  the water: the page is told that water's height only while it stands for them.
- A pond's water is drawn, but the page judges no water under a body or an eye in it, so a body wading in a pond
  stirs no rings and an eye lowered into it does not see under water.
