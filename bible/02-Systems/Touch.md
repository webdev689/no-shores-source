---
type: system
status: live
code:
  - client/src/player/phone.ts#phoneOf
  - client/src/player/phone.ts#PHONE
  - client/src/player/touch.ts#TouchPad
  - client/src/player/touchControls.ts#touchActs
  - client/src/player/phoneLook.ts#cameraYawEased
  - client/src/player/phoneLook.ts#aimOf
  - client/src/player/phoneLook.ts#tapGround
  - client/src/player/input.ts#Input
  - client/src/ui/fingers.ts#Fingers
  - client/src/game/gearShell.ts#PHONE_VIEW
---
# Touch

How the game plays on a phone: a thumb stick, a tap to swing, a hold to guard, a swipe to dodge, buttons by the
right thumb, and the windows built for a phone's narrow screen
([[On a Phone the Game Plays With a Thumb Stick, a Tap to Swing and a Swipe to Dodge]]; the calls the decision left
open in [[The Phone's Controls as Claude Builds Them]]). Only the controls and the interface differ: the rules, the
rooms and the numbers are the PC's, so a phone and a PC play in the same rooms.

## How it works

- **Which screens.** A phone is a finger for a pointer (`(pointer: coarse)`) on a view whose shorter side is under
  600 CSS px, held upright or sideways; a tablet and a computer keep the PC's controls and layout. `&phone=1` asks for
  the phone's on any screen, `&phone=0` never. The game's frame reads it each frame (`phoneFrame`), so turning the
  phone lays the view again, and while it is on the page's touches are the game's (no drag pans or reloads the page).
- **The fingers** (`touch.ts`). A thumb that lands low on the left (the left half under 42% of the height upright, the
  left 42% under 30% sideways) is the stick: its ring stands where the thumb lands, reaches 52 px, comes after a thumb
  drawn past its rim, ignores a lean under 12% and runs past 90%. The first other finger that lands off the interface
  is the gesture finger: lifted within 0.18 s it is a tap, held longer a hold, and moved 40 px within 0.35 s a swipe
  that way (standing in for the stick's way 0.12 s, so the tick that takes its dodge reads it). Any more fingers, and
  a finger the interface or a window takes, are not the game's.
- **The controls** (`touchControls.ts`), fed into the frame the keys and the pad feed (`Input.frame`), each marked as
  a touch's (`touched`), a tap's place with it (`tapAt`). On foot the stick walks and runs; a tap swings, with a bow or
  gun drawn fires, uses a thing it lands on (`usableAt`), and moves a waiting line of the dialogue on (and then does
  nothing else, as a click taken is no guard); a hold guards, the guard pressed as the hold begins, and draws a bow; a
  swipe dodges. At the helm the stick steers and sails; in a sea fight it steers and sets the sails, and the gesture
  finger held aims, dragged turns the aim, lifted fires. The phone's drawn buttons hold their controls through
  `buttonsHeld`. Under a window the touches press nothing of the game's, and the pointer is never locked.
- **The camera and the look** (`phoneLook.ts`, `player.ts`). The phone's camera (`player.camera`) stands 8.5 m behind
  the head upright, 7 m sideways, looking 0.7 rad down; it swings behind the walk as far as the walk goes ahead of it
  (a walk across the view or back toward it turns it none, so it never circles a sideways walk), and turns to a foe
  fought. The look the fight follows is the phone's own, apart from the camera: a tap's swing or shot turns it to the
  spot tapped, or a foe within 2.5 m of it, held 0.45 s through the wind-up; a bow or gun held aims itself at the foe
  nearest that way or the look within 45° and 40 m, else the foe fought, its pitch at the foe's chest; otherwise the
  look is the foe fought, the walk, or the way the figure faces. The stick's walk is told the movement rules ahead and
  to the right of the look, so a fighter backs off a foe it faces. A ring is laid on the foe fought, else 6 m ahead.
- **The windows** (`fingers.ts`, the menu's shell). The interface follows one finger at a time, the first to land on
  it, so a thumb on the stick never lets a held button go. A finger moved 10 px within 0.35 s scrolls what scrolls
  under it, pressing nothing, and a flick carries on and slows; a finger held still 0.5 s is a right-click (an item's
  details), its lift pressing nothing; a tapped thing keeps its card shown. On a phone's view (under 600 px wide or
  480 tall, `PHONE_VIEW`) the menu stands 8 px from the edges, its tabs in two rows of four, the banner's Aurem under
  its words (no banner held sideways), the Character page's columns one over another and the Guild page one column.
- **A thumb's presses** (`LayoutContext.thumbs`, `Interface.thumbs`). On a phone every press and field is laid at
  least 44 px across and down (`THUMB`), its content in its middle on a side that grew; the PC lays them as sized.
  Each window is laid so nothing stands past a phone's view upright, small or sideways: a list scrolls up and down,
  never across, so a page too wide for a phone stacks or wraps (the Inventory's cells, Settings' rows, the Art's
  screen, a keeper's offer, the Guild's founding, details and banner editor, the Vault's sides, the dialogue box held
  sideways at the view's foot).
- **The controls sheet and Settings' Controls** show the phone's touches in their groups, binding nothing.
- **The held maps** (`mapFingers.ts`). On a phone the land's map rises at once (the camera never reaches the eyes),
  upright across the view and over the stick's zone (`stageOf`'s `upright`). On land every finger off the interface
  is the map's: one drags it and, lifted where it landed, picks as a click; two pinch it about their middle. At sea
  only a second finger is taken, for the pinch. The dungeon's map pinches the same way. A press under the map shows or
  hides its legend.

## Limits

- Not yet played on a phone: everything here is tested offline and pictured headless.
