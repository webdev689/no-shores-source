---
type: system
status: live
code:
  - crates/fishing/src/act.rs#Act
  - crates/fishing/src/act.rs#Pressed
  - crates/fishing/src/act.rs#Bite
  - crates/fishing/src/tuning.rs#wait_mult
  - crates/fishing/src/tuning.rs#throw_m
  - crates/fishing/src/tuning.rs#cast_point
  - crates/fishing/src/fish.rs#Fish
  - crates/fishing/src/catch.rs#roll
  - crates/fishing/src/schools.rs#near
  - content/fishing/fish.json
  - crates/room/src/angling.rs#angle
  - crates/room/src/angling.rs#spot_refused
  - crates/room/src/angling.rs#keep_angling
  - crates/room-wasm/src/fishing_door.rs#fish_step
  - client/src/game/fishing/footFishing.ts#FootFishing
  - client/src/game/fishing/linePrediction.ts#LinePrediction
  - client/src/game/fishing/fishNews.ts#tellLine
  - client/src/game/fishing/fishCues.ts#cuesOf
  - client/src/game/fishing/fishSounds.ts#playFish
  - tools/item-pictures/fish_models.py
  - crates/room/src/sea_angling.rs#keep_deck_lines
  - crates/room/src/sea_angling.rs#schools_near
  - client/src/game/fishing/fishWorld.ts#floatOf
  - client/src/game/fishing/reelMeter.ts#meterOf
  - client/src/city/floatModule.ts#floatModules
  - client/src/game/compendium/fishTab.ts#fishSections
  - client/src/firstperson/rodFrames.ts#rodFrame
  - tools/forge/tools/sprite-forge/fprod.py
  - tools/forge/tools/sprite-forge/angling.py
  - content/fishing/angler.json
  - crates/gear/src/angler.rs#buy_from_angler
  - crates/gear/src/angler.rs#wear_rod_skin
  - client/src/game/npc/anglerWares.ts#anglerRows
  - client/src/game/fishing/rodSkins.ts#ROD_SKINS
  - client/src/forge/rodLayers.ts#carriedWithRod
  - tools/forge/tools/sprite-forge/rodskins.py
---
# Fishing

A rod cast at the water, from a shore, standing in it, or off the deck of the player's own ship at rest. The bite is
struck in its moment and a fighter is worn down with the look on it, or the hook slips. Nineteen kinds of fish bite,
each in its own waters, hours and weather, and now and then a weapon comes up from the water. It is DFO's rod and its
act, ported ([[Fishing Comes From DFO's Rod, Off the Deck Too, and a Keeper in Overlook Trades Fish]]); what the owner
did not say is Claude's ([[The Sea, Islands and Fishing as Claude Builds Them]]).

## How it works

- **One act, written once.** The `fishing` crate holds the rod's act, ticked once a room tick from the player's own
  buttons: Use held, the attack held and the look's bearing. Its numbers are DFO's: Use held draws the rod back, and
  let go the cast flies 3 m at 0.3 s held to 12 m at 1.5 s, along the look. The line waits in the air until the room
  says what bites. The wait is 5 to 30 s, halved in the first and last hours of daylight, doubled in a storm over the
  water, halved again in a school. Up to three nibbles dip the float; a strike before the bite scares the fish and the
  wait runs 3 s longer. At the bite there is 0.6 s to strike, else the fish is gone.
- **The fight.** A fish that fights under 0.2 comes straight in over 1.2 s. A fighter darts across the water up to
  28 degrees either side of the cast and rests between darts by its kind. With Use held and the look within 5 degrees
  of it, it tires; held off it, the line strains, faster for a stronger fish; let go, the strain eases and the fish
  recovers a little. Tired out, it comes in; at full strain the hook slips; a fight past 25 s is lost. A missed bite,
  a slipped hook and a fight run too long each lose the fish
  ([[A Missed Bite, a Thrown Hook or a Fight Run Too Long Loses the Fish]]). A school's fish
  fight a quarter harder.
- **The act crosses the wire whole.** Its 47 numbers, its own dice among them, go and come back exactly, so a page
  set to the room's act runs on from it as the room does. Its fish's fight, rests and speed are the plain ones until
  the fish bites, so nothing of what bites crosses before then.
- **The fish** are in `content/fishing/fish.json`, in the order they cross the wire: each one's place (a shore, a
  deck, or either), its band of waters (cold, mild, warm; a deck's fish take any), its hours, its weather, whether it
  bites only in a school, its rarity's weight, its fight, its rests and speed, and its size. A shore's band is its
  climate's: tundra, highland and steppe are cold; desert, savanna and rainforest warm; the rest mild.
- **The catch** is rolled on the room's dice as the fish bites: one in 40 a weapon, which comes straight in; else a
  kind that bites in those waters, by its rarity's weight (common 100, uncommon 35, rare 10, legendary 3), one in 50 of
  them a trophy, up to three tenths bigger than the biggest ordinary catch of its kind.
- **Schools** stand by the sea's own law: in cells 1.5 km across, one cell in five holds one in each hour of world
  time, at a point drawn from the cell and the hour alone. A cast landing within 25 m of one is cast into it.
- **In the room.** Each input carries the rod's buttons (`Input.rod`: Use held for the rod, and the rod put away). Use
  newly held casts where the room allows it, and from then on the act runs once an input, its attack a strike and never
  a swing, the fight's other buttons held off. A cast is refused, its refusal the player's answer, without the rod, in a
  room fished nowhere in (a dungeon, a deck, a social space, a home), on horseback, fallen, struck in the last ten
  seconds, with the menu open, or where the look does not meet water: the cast's point, 3 m ahead at the look's height
  within 4.5 m of the eye, over a node's sea, lake or river or an island's sea, no more than 5.5 m above its surface.
  Standing in water is no bar. As the line flies the room reckons the waters it lands in (the shore's band by the
  island's climate, night and the hours of dawn and dusk by the sun there, a storm where the sky's storm stands over
  0.5, the storm at sea's own, [[Storms at Sea]]), the wait they give and the act's own dice; as the fish bites it rolls
  the catch for those waters on its own dice. A fish landed is counted and measured; a weapon comes as the world's loot
  does, Magic or finer a sealed Vestige laid at the angler's feet and a Normal one opened and kept. A line is put away
  when its angler strays a metre, is struck, falls, mounts or opens the menu. An ended line stays told 1.5 s. A line
  that lands on dry ground, or on the angler's own deck, the look turned as it was drawn back, is put away and the cast
  refused for want of water.
- **Off the deck.** At sea each step of the player's walk on their own deck carries the rod's buttons, and the sea plays
  the line in the deck's frame as the room does ashore, while the ship lies at rest and in no fight, the cast's point
  off the deck over the sea ([[Sailing]], "Its deck"). The catch is rolled for the sea it lands in: off the deck's fish,
  the Moonscale Eel at night, the Storm Marlin where the sky's storm stands over the water, the Gilded Albacore only in
  a school. A weapon there is carried or posted. A refused cast is told (code 26). The line is put away once the ship
  gets under way or fights, or its angler walks a metre from where they cast. On the page the deck walk plays the line
  as ashore (`deckFishing.ts`): E offers "Hold to cast" where the page judges the spot as the sea does, with the same
  prompt, reel ring, toasts and sounds, and every deck line near is drawn, its float and line laid from its ship's deck
  into the world, another's on their ship as it is drawn riding the swell. In first person the line runs from the rod
  drawn in the hand, as ashore. A refused cast comes as a toast with its refusal's words. A step the sea lets go untaken
  in a flood of steps hands its rod's buttons on to the next, so no press is lost.
- **Schools at sea** are told to each player in the sea snapshot (`schools`), those within 3 km of their ship that
  stand in open water held by no home port; the page's rules find the same by the same law, and a test holds the
  page's `schoolsNear` to the schools the room told. Each is drawn as broken water, fish leaping and birds circling
  and diving over it (`schoolLook.ts`), and the nearest is named in the notices: "A school rises to the north". The
  notices are the sea's, said each frame on the deck or at the helm: gone below, into a derelict's hold or a dungeon,
  no school is named.
- **On the wire.** Every line out or just ended crosses whole in each snapshot to the players near it (`Angler`), on
  land within 150 m and at sea off the decks of the ships each is sent: its act's
  numbers, where its angler stood, and once landed what came up, its size, a trophy, a record; and the rod's skin it
  was cast with, which its float is drawn in for everyone near.
- **On the page.** E offers "Hold to cast" where the page's rules, on the ground they predict on, judge the look meets
  water (`fishing_spot`); a line out takes E before anything else. The page plays the line ahead of the room input
  by input through the same act in the room's WebAssembly module, and each snapshot sets it to the room's act and
  steps the inputs since again, as the body is predicted. The prompt says "Hold to cast" with the keycap's ring
  gathering as the rod draws back, nothing while the line flies and waits, "Strike" at the bite, and "Reel" with the
  ring filling as the fish tires. A fish landed comes as the obtained notice with its own picture, its size and a
  record said; "It got away", "The hook slipped" and "A sword from the water" as toasts.
- **In the world**, every line near is drawn: the float a small model of its own, built in code (`floatModule.ts`),
  white under a crimson cap with a quill (each of the rod's skins a float of its own, its body, cap and quill in the
  skin's own), its foot on the waterline, laid as a prop sunk as far as the water hides it;
  it hangs from the rod's tip while it is drawn back, flies out in an arc, bobs on the swell and dips at each nibble,
  is snatched under at the bite, then runs with the fish by its bearing and comes in as it is reeled. The line runs
  from the rod's tip to it as a ribbon of the marks, a pale cord sagging while the float waits and taut once bitten.
  A figure holds its tip 1.35 m ahead and 2.35 m up.
- **The rod in the hand.** In first person the rod takes the weapon's place while the line is out, its frame and tip
  chosen from the act ([[First Person]]); in third person the figure plays the forge's fishing move, a frame for each
  of the rod's states, the weapon put away, and others see the same ([[Sprite Forge]], "Fishing").
- **The meter and the Compendium**: the reel meter round the crosshair ([[Interface]], "The reel meter") and the
  Compendium's Fish tab.
- **Sounds**, on the game's own synthesiser through the world's volume: the cast's swish, the float's plop, a nibble's
  tick, the bite's plunge, the reel's ratchet while Use reels, the line's creak once hard pressed, the hook slipping,
  and the fish landed.
- **Pictures.** Each fish is a model of its own in `tools/item-pictures/fish_models.py`, baked side-on on the
  diagonal at 24 cells by `write.py --fish` into `client/src/combat/shoreFishPictures.ts` and `seaFishPictures.ts`,
  joined by `fishPictures.ts`.

## The Angler

Wenna Brack, the Angler, keeps a counter on Overlook's seaward walk. She gives the rod at the first meeting (ask 106),
and trades her wares for fish (`content/fishing/angler.json`).

- **Her wares**, each held once: six unique pieces for a home or the cabin ([[Decorating]]), four ship's dresses
  ([[Shipyard]]), four dyes, Moonscale moving ([[Gear]], "Cosmetics"), the Angler's Mark ([[Gear]], "Emblems"), and
  six skins for the rod. A ware crosses the wire by its place in the file.
- **Priced in kinds of fish**: each ware names the fish it takes and how many, the commons in tens, the uncommons in
  fives, the rares and the Storm Marlin by the one (a test holds every price to its fish's step).
- **The trade** (ask 118, the ware's place in `column`) is answered at her counter alone, the room judging its reach
  as every counter's: refused away from it (`NotHere`), for a ware held already (`Kept`), and with fewer of any fish
  than it takes (`FishShort`, 203, "Not enough fish."), taking nothing. Bought, the fish are taken from the counts,
  exactly, and the ware is held: the piece found, the dress, dye or emblem kept, the skin among `catches.skins`.
- **Her page**: rows For a home, For the ship, Dyes, Emblem and Rod skins, each ware its own picture with its price
  under it as each fish's picture and the count it takes, red where fewer are held; "Held" once held. Then the
  player's fish. Her greeting, thanks and her line for too few fish are `content/story/keepers.json`'s. The counters
  have no trade sound of their own beyond the hold's, and hers has none either.
- **The rod's skins** (Driftwood, Brass-Bound, Whalebone, Lacquered Red, Gilded, Moonscale) are worn as a dye is: from
  the Appearance screen's Rod row (ask 119, the skin's number in `column`, 0 the plain rod), anywhere. The skin worn is
  `catches.rod_skin`, the skins held cross as `rod_skins`. In first person the rod is drawn from the forge's
  `Rod<Skin>` frames (`fprod.py`, a variant a skin, its cane and grip graded onto the skin's colours and its fittings
  a metal in their own); on the figure from its `prop_rod_<skin>` layer (`props3p.py`), which the dress names
  (`rod`) for everyone to see; a skin the forge has not drawn yet falls back to the plain rod's. The float is the
  skin's own. The Compendium's Cosmetics tab holds a Rods' skins section.
- **The title** Angler (the seal Every Water) is kept for landing one of every kind: its one triumph, Every Kind,
  counts each kind landed once (the moment `fish`), and a character who fished before it counts what they kept as
  their gear is next earned ([[Titles]]).

## Limits

- Fishing has no ranks: the catch zone is DFO's novice's 5 degrees for everyone.
- The act's own dice cross the wire with it, so a page could foresee each dart's bearing: the price of predicting the
  act on the page.
- The Test Ground draws no water, so its room takes no cast there; the pond in its course is the rules tests' alone.
