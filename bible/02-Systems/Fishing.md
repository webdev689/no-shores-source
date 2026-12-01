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
---
# Fishing

A rod cast at the water, from a shore, standing in it, or off the deck of the player's own ship at rest. The bite is
struck in its moment and a fighter is worn down with the look on it, or the line snaps. Nineteen kinds of fish bite,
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
  recovers a little. Tired out, it comes in; at full strain the line snaps; a fight past 25 s is lost. A school's fish
  fight a quarter harder.
- **The act crosses the wire whole.** Its 47 numbers, its own dice among them, go and come back exactly, so a page
  set to the room's act runs on from it as the room does.
- **The fish** are in `content/fishing/fish.json`, in the order they cross the wire: each one's place (a shore, a
  deck, or either), its band of waters (cold, mild, warm; a deck's fish take any), its hours, its weather, whether it
  bites only in a school, its rarity's weight, its fight, its rests and speed, and its size. A shore's band is its
  climate's: tundra, highland and steppe are cold; desert, savanna and rainforest warm; the rest mild.
- **The catch** is rolled on the room's dice as the line lands: one in 40 a weapon, which comes straight in; else a
  kind that bites in those waters, by its rarity's weight (common 100, uncommon 35, rare 10, legendary 3), one in 50 of
  them a trophy, up to three tenths bigger than the biggest ordinary catch of its kind.
- **Schools** stand by the sea's own law: in cells 1.5 km across, one cell in five holds one in each hour of world
  time, at a point drawn from the cell and the hour alone. A cast landing within 25 m of one is cast into it.
- **In the room.** Each input carries the rod's buttons (`Input.rod`: Use held for the rod, and the rod put away).
  Use newly held casts where the room allows it, and from then on the act runs once an input, its attack a strike and
  never a swing, the fight's other buttons held off. A cast is refused, its refusal the player's answer, without the
  rod, in a room fished nowhere in (a dungeon, a deck, a social space, a home), on horseback, fallen, struck in the
  last ten seconds, with the menu open, or where the look does not meet water: the cast's point, 3 m ahead at the
  look's height within 4.5 m of the eye, over a node's sea, lake or river, an island's sea or the Test Ground's pond,
  no more than 5.5 m above its surface. Standing in water is no bar. As the line flies the room rolls the catch on its
  own dice for the waters it lands in (the shore's band by the island's climate, night and the hours of dawn and dusk
  by the sun there, a storm where the sky's storm stands over 0.5), and seeds the act's dice from them. A fish landed
  is counted and measured; a weapon is kept as found loot is, laid at the angler's feet for want of room. A line is
  put away when its angler strays a metre, is struck, falls, mounts or opens the menu. An ended line stays told 1.5 s.
- **On the wire.** Every line out or just ended crosses whole in each snapshot on land (`Angler`): its act's
  numbers, where its angler stood, and once landed what came up, its size, a trophy, a record.
- **On the page.** E offers "Hold to cast" where the page's rules, on the ground they predict on, judge the look meets
  water (`fishing_spot`); a line out takes E before anything else. The page plays the line ahead of the room input
  by input through the same act in the room's WebAssembly module, and each snapshot sets it to the room's act and
  steps the inputs since again, as the body is predicted. The prompt says "Hold to cast" with the keycap's ring
  gathering as the rod draws back, nothing while the line flies and waits, "Strike" at the bite, and "Reel" with the
  ring filling as the fish tires. A fish landed comes as the obtained notice with its own picture, its size and a
  record said; "It got away", "The line snapped" and "A sword from the water" as toasts.
- **Sounds**, on the game's own synthesiser through the world's volume: the cast's swish, the float's plop, a
  nibble's tick, the bite's plunge, the reel's ratchet while Use reels, the line's creak once hard pressed, the snap,
  and the fish landed.
- **Pictures.** Each fish is a model of its own in `tools/item-pictures/fish_models.py`, baked side-on on the
  diagonal at 24 cells by `write.py --fish` into `client/src/combat/fishPictures.ts`.

## Limits

- Fishing has no ranks: the catch zone is DFO's novice's 5 degrees for everyone.
