---
type: decision
date: 2026-11-22
status: replaced
replaced_by: "[[DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close]]"
---
# Aiming a Ship Looks Square Off Its Side, Clear of Its Rig

> "Aiming with a ship doesnt properly center the aiming UI on the screen and your screen clips with ship geometry.
> This needs a nice detailed overhaul"

And again, once the eye stood aboard:

> "I need you to focus on improving the ship aim. Its been through many iterations and its still not where I want it
> to be. The aim UI needs to be center on the camera and its currently offset. Ship geometry in the aim jitters"

## What it settles

- While a broadside is aimed, the aim's marks stand at the middle of the screen, under the crosshair.
- No part of the player's ship comes into the camera while aiming, nor in the fight's own camera, in the game.
- The player's ship holds still in the aim's view: no jitter.

## Claude's calls

| Call | Chosen | Why |
|---|---|---|
| Where the view looks | Square off the side taken, at the water the guns are laid on, following the landing zone's drift along the keel (the ship's own way carried by the balls) | The guns fire square broadsides ([[Ship Guns Keep Square Broadsides]]): a look off the beam put the marks up to 54° off the middle, past the screen's edge |
| A drag while aiming | Left and right do nothing; up and down lay the range, read as DFO's look reads it, the view pitched to that point | The view's middle is always where the guns are laid |
| The range's ends | Held between the guns' nearest (their lowest elevation from their mouths) and their longest throw, the drag held with it | Past either end the marks would stop and the view go on |
| The side | The one looked toward as the aim is taken, the nearer even over the bow or stern, held until let go; taken again on the other, the view eases home first | Replaces the arc of [[A Held Aim Keeps the Camera on Its Side]]: with the look square, an arc has nothing to hold. Easing home never carries the eye through the ship |
| Where the eye stands | Abreast the side's upper guns' middle, 1.5 m past the widest of its hull and guns' mouths, 3.1 m over its gun line, and past where any of its own sails can swing in any wind; it rides the ship as drawn, the view kept level | DFO's eye stood 3 m aft, where the Sloop's boom swings: its sail came within 0.27 m of the eye, inside the camera's near plane. The Brig's courses and hull came as near in the story |
| The Sloop and the Brig | The Sloop's eye 4.9 m out, forward of its mast; the Brig's 6.7 m out, past its main course's yard | Each from its own model, so a new hull needs nothing more |
| A ship alongside | The eye stops 1.2 m short of it, measured to the widest of its hull, its guns' mouths and its low yards, but never in past half a metre clear of its own hull and sails' swing; hulls too close for both keep their own clear | Its yards over its side reached past the waterline box the eye kept clear of |
| The fight's camera | Never nearer the ship's middle than clears its hull and every sail as far as it swings, and 2 m more, from any side, a metre of it held however fast the look swings; the zoom goes no nearer | Zoomed in, the camera stood inside the Sloop's jib from ahead and inside the Brig's hull in the story |
| The way out and round | One distance clear of the hull and every sail's swing, and 0.6 m over and under each, kept all the way round, felt every 5° and at each part's corners | A distance felt at each bearing stepped in and out as the eye passed a sail's edge, metres in a frame |
| The World Editor | Keeps its own camera: no clearance for its fight's orbit, its drag unheld past the range's ends | It is the owner's tool, not the game |
| The story's fight | Shows the crosshair and the aim line, as the sea's fights do | It showed only the marks on the water, with nothing at the middle to read them by |
| Where the guns lay | Where the look's ray meets the water under the crosshair, the swell felt as a ball would come down on it; a look on a ship still lays on its point | Laid for a sea at rest at the ship's own heave, the balls came down on the swell up to 9 m past the crosshair, some 100 px on a 1080-line screen |
| The guns' nearest | Where their balls fall at their lowest elevation as the ship lies now, while the rules answer that they stand there | A crest under the ship carries its lowest lay past its nearest at rest, and the ring stood past the crosshair |
| The eye's ship | The answer the frame draws the ship from | Placed from the answer before, the eye stood up to 30 cm off its place on the ship when answers came unevenly, and the ship jittered in the view |

Links: [[Naval Combat]], [[The Sea Fight Looks and Aims as DFO's Does]].

Replaced in part by [[Aiming a Ship Follows Black Flag, From Its Deck]]: the eye stands aboard, over its deck, comes
in to it square over its rail, and keeps no distance from a ship alongside.

Replaced by
[[DFO's Ship Aim and Guns in All Four Directions Come Over, the Helm Lesson Is Overhauled, and Fights Begin Close]]: the
aim handles as DFO's, and its UI is DFO's.
