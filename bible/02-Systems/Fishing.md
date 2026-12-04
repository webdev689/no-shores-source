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
  - crates/fishing/src/fish.rs#Fish
  - crates/fishing/src/catch.rs#roll
  - crates/fishing/src/catch.rs#bite_of
  - crates/fishing/src/schools.rs#near
  - crates/gear/src/catches.rs#Catches
  - crates/gear/src/angler.rs#wares
  - crates/room/src/gather/catches.rs#keep_catch
  - crates/room/src/sea_angling.rs#looks_off_deck
  - crates/city/src/hub/courts.rs#angler
  - content/fishing/fish.json
  - content/fishing/angler.json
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
  - crates/room-wasm/src/fishing_door.rs#fishing_deck
  - client/src/rules/fishingRules.ts#fishingOf
  - client/src/network/anglerMessages.ts#anglersOf
  - client/src/network/fishMessages.ts#fishOf
  - client/src/game/fishing/footFishing.ts#FootFishing
  - client/src/game/fishing/linePrediction.ts#LinePrediction
  - client/src/game/fishing/fishWorld.ts#floatOf
  - client/src/game/fishing/reelMeter.ts#meterOf
  - client/src/game/fishing/deckFishing.ts#DeckFishing
  - client/src/game/fishing/schoolLook.ts#schoolProps
  - client/src/game/fishing/fishNews.ts#caughtNotice
  - client/src/game/fishing/rodSkins.ts#rodSkinSvg
  - client/src/game/compendium/fishTab.ts#fishSections
  - client/src/game/npc/anglerWares.ts#anglerRows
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
| The sea off the deck | The player's own ship's deck at sea, the ship stopped, the look over the rail | The table of the island whose water the ship lies in |

The sea is under the look when the cast's point (3 m ahead at the look's height, within 4.5 m of the eye) lies over
the sea no more than 5.5 m above its surface; off a deck, when that point lies off the deck. Lakes, rivers, a deck
boarded, social spaces and homes take no cast. A node of water within reach comes before the sea.

## What bites

Nineteen kinds of fish (`content/fishing/fish.json`), each with its waters (the shore, off a deck, or either), its
climate band, its hours, its weather and whether it bites only in a school:

| Fish | Where | Rarity |
|---|---|---|
| Grey Char, Frostjaw Cod | Shore, cold (tundra, highland, steppe) | Common |
| Ice Pike | Shore, cold | Uncommon |
| Pale Sturgeon | Shore, cold | Rare |
| Saltmere Herring, Copper Bream | Shore, mild (any other climate) | Common |
| Mud Eel | Shore, mild | Uncommon |
| Ghost Carp | Shore, mild | Rare |
| Sandfin Mullet, Reef Snapper | Shore, warm (desert, savanna, rainforest) | Common |
| Parrot Wrasse | Shore, warm | Uncommon |
| Sunscale Grouper | Shore, warm | Rare |
| Silver Mackerel, Bluefin Bonito | Off the deck | Common |
| Lantern Squid | Off the deck, at night | Uncommon |
| Pale Swordfish | Off the deck | Rare |
| Gilded Albacore | Off the deck, in a school | Rare |
| Moonscale Eel | Anywhere, at night | Rare |
| Storm Marlin | Off the deck, in a storm | Legendary |

- **The water's band.** The sea off a shore, a forest block's pond and a dungeon's water all bite the shore kinds of
  the place's climate band: a forest block's by its hub town's forest, else the island's own. A deck bites the deck
  kinds whatever the band.
- **The roll.** As the fish bites, the room rolls what it is: one catch in 40 a weapon; else a kind that bites in
  these waters at this hour and in this weather, by its rarity's weight (common 100, uncommon 35, rare 10, legendary
  3). Night is where the sun is down; a storm where the sky's stands over half its strength. Under a dungeon's roof
  there is neither.
- **Its size.** An ordinary catch grows within its kind's sizes; one catch in 50 is a trophy, a centimetre to three
  tenths over the biggest.
- **Its fight.** The kind fights, rests and darts by its own numbers, given the act as it bites, so nothing of it
  crosses before then; a school's fish fight 0.25 harder on the fight's scale of 0 to 1, at most 1. A weapon is dead
  weight and comes straight in.

## How it works

- **One act, written once.** The `fishing` crate holds the rod's act, ticked once an input from the player's own
  buttons: Use held, the attack held and the look's bearing. Use held draws the rod back, its line hanging ahead of the
  angler along the look, and let go the cast flies 3 m at 0.3 s held to 12 m at 1.5 s. Into a node of water the line
  goes where the water is, whatever the look, and the fish is fought there. The wait is 5 to 30 s, halved in the first
  and last hours of daylight and doubled in a storm over the water (none under a dungeon's roof). Up to three nibbles
  dip the float; a strike before the bite scares the fish for 3 s more. At the bite there is 0.6 s to strike.
- **The fight.** A fish that fights under 0.2 comes straight in. A fighter darts up to 28 degrees either side of the
  cast and rests between darts. With Use held and the look in the catch zone it tires; off it the line strains; let go,
  it eases. Tired out, it comes in; at full strain the hook slips; a fight past 25 s is lost. Each kind fights by its
  own numbers (`content/fishing/fish.json`): its fight from 0.1 to 0.95, its rests between darts and its speed.
- **The Fishing level** widens the catch zone, 5 degrees either side of the look at level 0 to 8 at level 100
  (`zone_deg`), as DFO's rank widened it.
- **The room rolls the bite** as the line lands: the wait by the sky over the water, the zone by the angler's level
  and the act's own dice, on the room's dice for the gather; off a deck, on the sea's own stream for its catches,
  apart from its flotsam's. Nothing of it crosses before then.
- **The pay.** Only a catch landed pays, and it is always clean; a missed bite, a slipped hook and a fight run too
  long pay nothing ([[A Missed Bite, a Thrown Hook or a Fight Run Too Long Loses the Fish]]). A landed catch is a
  gather of Fishing: Bog Pearl by the yield rules, the XP, the extra chances, and the full bag's rule
  ([[A Full Bag Still Gathers While Something Asks for It, and What It Cannot Hold Is Lost]]). Besides, a fish is kept
  as one of its kind, a count up to 999, its size kept as the kind's biggest when it is; a weapon is rolled as the
  world's loot of a Minor foe at the water's level, a melee or ranged weapon from the water, a Normal one kept as found
  and a finer one sealed, laid at the angler's feet ashore and carried or posted off a deck.
- **Off the deck.** Off the helm on their own ship at sea, a player casts over the rail only while the ship lies
  stopped ([[Fishing Off the Deck Waits for the Ship to Stop]]) and out of a fight. Each step on deck carries the rod's
  buttons, and the line is played once a step in the deck's own frame. Taking the helm (and so moving off), a fight
  calling the player to the helm, or a step a metre from the cast puts the line away, and it stays told 1.5 s as any
  ended line. A line that falls on the deck or on land, a coast's or a standing island's, is put away and refused as a
  cast over the deck is. A cast refused off the deck is told to the player ("Bring the ship to rest." while under
  way).
- **Schools.** The sea is cut into cells 1.5 km across; each hour of world time a cell holds a school one time in five,
  at a point the cell and the hour draw, the same on every machine, none over land or in home waters. Each ship is told
  the schools within 3 km. A line off a deck landing within 25 m of one is in it: the wait halved, its fish fighting
  harder, and the Gilded Albacore biting there alone.
- **The Angler.** Wenna Brack keeps a counter on Overlook's seaward walk at the parapet over the harbour, between the
  benches. Her wares (`content/fishing/angler.json`) are held once and priced in kinds of fish, the commons in tens,
  the uncommons in fives, the rares and the legendary by the one: six unique pieces of furniture, four of ship's dress,
  four dyes, the Angler's Mark emblem and six rod skins. A ware held is asked for no more; too few fish is "Not enough
  fish.". A rod skin bought is worn anywhere, the plain rod always back, and every line cast with it shows it to all.
- **The Angler title.** Its triumph counts a catch of each kind; fish kept before it count once what is due is earned.
- **Refused casts.** A cast is refused, its refusal the player's answer, fallen, mounted, struck in the last ten
  seconds, with a bag full of all the sea gives, or with no water under the look ("Cast at the water."). A node of water
  spent for them, or whose all their bag is full of, is passed over for the sea ahead, as the page casts; with none
  ahead the cast is refused as that node refuses. A menu open takes no cast. A line that lands on dry ground, the look
  turned while it was drawn back, is put away with the same refusal.
- **A line is put away** when its angler strays a metre from where they cast, is struck, falls, mounts or opens the
  menu, or its node stands for them no more. While it is out, from the input that casts it, the attack is the rod's
  strike and the weapon is put away, on the page as in the room.
  An ended line stays told 1.5 s.
- **On the wire.** Each input carries the rod's buttons (`Input.rod`: Use held for the rod, the rod put away), and at
  sea each step on deck (`Course.rod`). Every line out or just ended crosses whole in each snapshot to everyone in the
  room (`Snapshot.anglers`): its act's 47 numbers, where its angler stood, the node it went into (none for the sea),
  once landed what came up, its size, whether a trophy and a record, and the rod's skin. At sea the lines off decks
  cross in the same field to their anglers and to those their ship is sent to, in the deck's frame, with the schools
  the ship is told of (`Snapshot.schools`). The gear carries each kind's count and biggest, the skin worn and those
  held (`Gear.fish`, `fish_biggest`, `rod_skin`, `rod_skins`); the Angler's asks are 118 (a ware) and 119 (a skin).
- **On the page.** E offers "Hold to cast" at a node of water within reach, or where the page's rules judge the look
  meets the sea on the ground they predict on (`fishing_sea`); any other use within reach comes first, and a line out
  keeps E. The page plays the line ahead of the room input by input through the same act in the room's WebAssembly
  module, and each snapshot sets it to the room's act and steps the inputs since again, as the body is predicted. The
  prompt's ring gathers as the rod draws back; nothing is said while the line flies and waits; "Strike" at the bite;
  "Reel" with the ring filling as the fish tires. Use held through a reap to its end casts nothing until let go. A room
  joined again holds no line, and the page's goes with it. The reel meter stands over the crosshair: a float dipping at
  each nibble, "Strike!" at the bite, and in the fight an arc with the catch zone, the fish's mark, the line's strain
  and the fish's tiring. "It got away", "The hook slipped" and "A weapon from the water" come as toasts; a fish landed
  comes as a notice, its own picture in the ring, its name ("Trophy Storm Marlin" for a trophy) and its size ("41 cm",
  "3.1 m"), "Your biggest yet." after it for the biggest of its kind; what a catch pays comes in the feed as any
  gather's. The fish's pictures are baked from Blender models (`tools/item-pictures/fish_models.py`).
- **Off the deck, on the page.** Walking their own deck, E offers "Hold to cast" where the room's own rule
  (`fishing_deck`) says the look meets the sea off the deck, after the wheel's and the cabin's doors' uses; each step on
  deck carries the rod's buttons, and the line, its prompt, its reel meter (over the view's middle) and its end's words
  are as ashore. Whether the ship lies stopped is the sea's to judge: a cast under way is refused, its words ("Bring the
  ship to rest.") among the sea's lines. Every deck line the sea tells of is drawn on its own ship as drawn, the
  player's on theirs. Each school told is drawn on the sea where it stands: its broken water, three fish leaping in
  turn and four birds circling and diving over it; with the ship at rest the sea's lines say where the nearest rises ("A
  school rises to the north").
- **The Angler's page** ([[Counters]]): her wares under their kinds, each priced on one line in fish, the player's fish
  in her purse; held to buy. **Rod skins**: a row on the Appearance screen to wear one or the plain rod, their tiles in
  the Compendium's Cosmetics, and the float's cap the page draws in the skin's colour ([[Menu]]). **The Compendium's
  Fish**: every kind, how many held, the biggest and where it bites ([[Menu]]).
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

- The rod held in the hand, in first person and on the figure, is the forge's picture of the plain rod: a skin on it
  needs a forge render, which waits on the owner's yes. A rod skin worn shows only on the float's cap, and is told to
  others only on a line out.
- Off a deck the player's own line runs from the figure's hand, not the first person's drawn rod tip, and no line off a
  deck is heard: the sea plays none of the line's sounds.
- Off a deck, a full stock is paid what it can hold as any find is: no material an ask wants is kept aside, as the
  full bag's rule does ashore.
- A line another casts into a water spent for the player since before they came floats on the ground there, under
  the water: the page is told that water's height only while it stands for them.
- A pond's water is drawn, but the page judges no water under a body or an eye in it, so a body wading in a pond
  stirs no rings and an eye lowered into it does not see under water.
