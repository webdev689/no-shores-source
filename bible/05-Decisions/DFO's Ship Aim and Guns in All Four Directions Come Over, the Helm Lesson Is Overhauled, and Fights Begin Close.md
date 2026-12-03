---
type: decision
date: 2026-12-03
status: in force
---
# DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close

> "1. The ship combat is in a really poor state and needs to really import byte exact from our dfo source."

> "2. The ship tutorial needs a proper overhaul as its buggy and the ship starts way too far away. Ensure other combat
> engagememts dont suffer the same issue"

> "Dont come back until my asks are 100%. No questions"

And, on what the first ask meant:

> "So when I meant porting DFO ship stuff.
>
> I mean the following
>
> 1. The way the aim handles, the aim UI.
> 2. The ship cannons in all 4 directions + the barrel dropping
>
> Basically everything that made the combat with ships feel more fluid than our current ass system"

## What it settles

- **The aim comes over from DFO's source**: the way it handles and its UI ([[Naval Combat]]).
- **A ship's guns fire in all four directions, as DFO's do**: both broadsides, the bow's guns, and the barrels dropped
  over the stern.
- Whatever else made DFO's ship combat feel more fluid than ours comes over with them.
- The sailing lesson, **Learn the helm** ([[Quests]], "The lessons"), is overhauled: its hulk no longer starts far off.
- No other sea fight starts with its ships far apart either.

It replaces [[Ship Guns Keep Square Broadsides]], [[Aiming a Ship Follows Black Flag, From Its Deck]],
[[Aiming a Ship Looks Square Off Its Side, Clear of Its Rig]] and [[A Held Aim Keeps the Camera on Its Side]]. It
keeps [[A Held Aim Swings Between the Sides, the Oversea View Keeps Its Height, and No Ship Is Sailed Through]]: a look
turned while aiming carries the aim round to the next battery, as DFO's does.

## Claude's calls

| Choice | Why |
|---|---|
| A ship coming into a sea fight (met, joining, or taking up a clash) farther than 250 m from the nearest ship of another flag is brought in along its bearing to 250 m, where the water floats it | A Sloop's guns throw 149 m: closing at a fight's pace, the guns bear some ten seconds in |
| The prologue's three Tithe Sloops are first seen 290 to 315 m off, so the fight takes them up within 250 m | The same: they came 720 to 820 m off |
| The hulk comes once the gunnery is the lesson's last step, 3 s later, laid 100 m off the captain's beam on their heading (to starboard, else port, else off the bow or quarter), in clear water | It stood moored 1,200 m out and was met from 900 m, from the lesson's start, before the helm was learnt |
| A ball of the captain's in the hulk ends the step and sinks it, ending its fight; sailed 600 m off before that, it leaves and is laid again 3 s later | Its fight lasted until the captain sailed 900 m away |
| At sea every step of the lesson reads "Anywhere"; the compass no longer points at a mooring | The hulk comes to the ship |
| The Harbourmaster's line ("There's a Tithe hulk moored offshore") is kept | It is the owner's text; the hulk still lies offshore |
| Every hull carries a bow battery and one barrel mouth on its centreline past its stern: the Sloop and the Schooner one bow gun 0.35 m to port of the stem, the Brig and the Frigate two chasers 1.15 m either side of it | The guns in all four directions and the barrels are asked for every ship. DFO's pirate sloop has a bow swivel and its galleon and Carrack two chasers; its sloop and its galley roll no barrels |
| Every gun is still DFO's swivel, firing the one load the ship has; a bow gun throws a whole ball and loads at the swivel's own pace whatever the hull (a broadside's class weight and reload are not on it) | DFO's chasers and barrels weigh 1 always, and each battery reloads by its own gun. DFO's galleon and Carrack chasers fire chain, and its broadsides, bow and stern each take a load of their own; here the bar's one load steps every battery |
| The look picks the battery by its bearing off the bow: the bow within 35 degrees, the stern from 140, else the beam it lies on, with no hold between them | DFO's `sideForBearing` |
| A volley fired the moment the lay is taken scatters as its guns' own: no held lay narrows | DFO's aim has no narrowing |
| A ship carries 4 fire barrels, rolled 1.2 s apart. One lands 1.5 m astern of its mouth, drifts with the wind at a tenth of its speed, arms after 1.6 s, and bursts within 7 m of the first ship of another flag (never on the ship that rolled it); one that meets no ship sinks after 90 s | DFO's barrel numbers; a ball, too, strikes only another flag |
| A barrel's blast is a hull hit of 45 (half again in a sea fight, as every ball's is, and through both ships' gear as a ball is), and it always sets a fire burning 2.5 hull a second for 12 s | DFO's blast and burn |
| A captain runs out its bow battery when the ship it fights is within 24 degrees of its bow and fires it within 11; it rolls a barrel, without a tell, when that ship lies within 20 degrees of dead astern and under 45 m | DFO's captain gunnery |
| A captain running a ship down with its bow guns loaded steers for where their ball would meet it, while that lies within their reach and past their dead zone, and else for its own intercept | DFO's `chaserLead`: a runner a few degrees off the intercept never came under them |
| Only a broadside fired keeps a captain's chase on; its bow guns, fired as it runs a ship down, do not | Counted, they kept an Elite's chase on for good, so a Sloop keeping its stern to it never got clear |
| Every ship comes into each fight with 4 fire barrels, a captain's too | DFO keeps a ship's barrels from fight to fight and its salvage refills them; here no stock is kept between fights |
| A captain's barrel bursts with its rank's might, as its balls strike, set when it is rolled | Our ranks set how hard a captain's guns hit; DFO's captain perks pass over its barrels |
| The look's own boxes, which the bow and stern eyes stand clear of, are the hull and the canvas as set, as DFO's are; the World Editor's Sloop and the game's ship pass their canvas | The full swing of the yards stood the eye off further than DFO's does |
| Let go below the orbit's lowest, the view eases up into it over the aim camera's 0.22 s, not at once | It jumped the frame the aim was let go |
| The barrels are drawn as dark drums, each bobbing at a phase from its number | DFO draws a flat card of the same size and colour, at a chance phase |
| The prologue's Brig still fights with the Sloop's guns, drawn on the Brig: its bow guns fire from 4 m inside its stem and its barrels drop 5.6 m inside its stern | The rules have sailed the Sloop under the Brig since before this; giving it the Brig's arms would make the prologue's fight a Brig's, which is the owner's to say |
