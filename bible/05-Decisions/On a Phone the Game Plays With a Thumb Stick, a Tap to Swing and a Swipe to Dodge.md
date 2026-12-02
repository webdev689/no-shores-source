---
type: decision
date: 2026-12-01
status: in force
---
# On a Phone the Game Plays With a Thumb Stick, a Tap to Swing and a Swipe to Dodge

> "So i want to talk about taking what we have and building a mobile friendly UI, touchscreen functionality, mobile
> only combat (tap to move), swipe combat, etc
>
> Basically I want to do a comprehensive mobile build for this with its own propritary formula"

Asked how it stands beside No Shores (Mobile), the separate game rebuilt in Rust recorded in #253 and never merged,
and what makes it the phone's own, the owner chose from Claude's options:

| Asked | The owner's pick | The option as offered |
|---|---|---|
| Which build | "The browser game on phones" | "Add a touch layer, phone-friendly windows and touch combat to the game we have now, in this repo." |
| Moving in a fight | "Thumb stick + swipe dodge" | "An on-screen stick moves you freely, and a swipe dodges." |
| Its own formula | "Just its own control scheme and ui design" | The owner's own words |
| The separate game rebuilt in Rust | "Drop it" | "The phone version of this game replaces it; the decision is withdrawn." |

Asked which game's phone controls are closest to what the owner pictures, the owner wrote: "Portrait mode. Joystick.
Ability buttons. Tap to attack, swipe to dodge". Then:

| Asked | The owner's pick | The option as offered |
|---|---|---|
| Walking outside a fight | "Thumb stick" | "The same on-screen stick as in a fight." |
| Swinging an attack | "Tap anywhere" | "Tap any open part of the screen to swing." |
| The camera, upright | "High and angled down" | "Further back and above, looking down at the character and the foes around them." |
| Block and parry | "Hold anywhere" | "Tap anywhere swings; holding a finger down anywhere guards, and the moment you press times the parry." |
| The buttons by the right thumb | "Tenets and Anima,Drink" | "The fighting abilities, cast as now on PC." and "Drink a healing charge." |
| A bow or gun's aim | "Aims itself" | "Tap to fire at the foe you are facing or fighting; no aiming by hand." |
| Turning the camera | "Follows by itself" | "The camera swings round behind the way you walk, on its own." |
| Talking, opening, picking up | "Tap the thing" | "Tapping a person, door or item uses it; tapping anywhere else swings." |
| Jumping | "No jump on phones" | "Walking steps up and drops down; no jump at all." |
| Steering at the helm | "Both" | "The stick, or tap where to sail." |
| Firing in a sea fight | "Hold, drag, let go" | "Hold to bring the guns to bear, drag to aim the arc, let go to fire." |
| The menus | "#3, but built for mobile" | "Same as PC, resized": "The PC windows as they are now, stacked to fit a tall screen." |
| Who gets it | "Phones only" | "Phones get it; tablets keep the PC layout." |
| The phone turned sideways | "Plays sideways too" | "The same phone controls, laid out for a wide screen." |

## What it settles

- The browser game itself is made playable on phones, in this repository. On a phone only the controls and the
  [[Interface]] differ; the game is the same game.
- No Shores (Mobile), the separate game rebuilt in Rust, is dropped.
- Phones alone get the phone's controls and interface; tablets and computers keep the PC's. A phone plays upright,
  and turned sideways with the same controls laid out for the wide screen.
- The camera sits high and angled down, and swings round behind the way the player walks by itself. Replaced in part
  by [[On a Phone the Camera Stands as the Computer's, Follows the Ship at Sea, and the Quest List Folds at a Tap]]: the
  camera stands as the computer's does.
- A thumb stick moves the player, in a fight and out of one. There is no jump on a phone.
- In a fight a tap anywhere swings, a finger held anywhere guards, its press timing the parry as [[Combat]]'s guard
  does, and a swipe dodges. With a bow or gun drawn a tap fires, aimed for the player at the foe faced or fought.
- Buttons by the right thumb cast the Tenets and the Anima and drink a healing charge.
- Tapping a person, a door or an item uses it.
- At the helm the stick steers and sails, or a tap says where to sail. In a sea fight the player holds to bring the
  guns to bear, drags to aim, and lets go to fire.
- The menus are the PC's windows, built for a phone's tall screen.
