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

## Limits

- Fishing has no ranks: the catch zone is DFO's novice's 5 degrees for everyone.
