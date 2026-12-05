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
  - client/src/game/phoneBeta.ts#betaNoteNode
  - client/src/ui/fingers.ts#Fingers
  - client/src/game/gearShell.ts#PHONE_VIEW
  - client/src/game/phoneSea.ts#FingerPresses
  - client/src/game/phoneControls.ts#PhoneControls
  - client/src/game/phoneNow.ts#startPhone
  - client/src/ui/page.ts#playsAsPhone
  - client/src/network/roomConnection.ts#RoomConnection
  - client/src/combat/buzzes.ts#Buzzes
  - client/src/combat/phoneThreats.ts#phoneThreatsOf
  - client/src/game/phoneGestures.ts#GestureMarks
  - client/src/game/phoneChoices.ts#phoneChosen
  - client/src/game/prologue/seaLesson.ts#SeaLesson
  - client/src/game/autoScale.ts#autoStart
  - site/src/art/webApp.ts#webAppFiles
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
  that way (standing in for the stick's way 0.12 s on foot, so the tick that takes its dodge reads it; at the helm and
  in a sea fight only the thumb leans the stick). Any more fingers, and
  a finger the interface or a window takes, are not the game's.
- **The controls** (`touchControls.ts`), fed into the frame the keys and the pad feed (`Input.frame`), each marked as
  a touch's (`touched`), a tap's place with it (`tapAt`). On foot the stick walks and runs; a tap swings, with a bow or
  gun drawn fires, uses a thing it lands on (`usableAt`), and moves a waiting line of the dialogue on (and then does
  nothing else, as a click taken is no guard); a hold guards, the guard pressed as the hold begins (once a tap is ruled
  out, 0.18 s after the finger lands, which times the parry), and draws a bow; a
  swipe dodges. At the helm the stick steers and sails; in a sea fight it steers and sets the sails, and the gesture
  finger held aims, dragged turns the aim, lifted fires. The phone's drawn buttons hold their controls through
  `buttonsHeld`. Under a window the touches press nothing of the game's, its drawn buttons at sea among them, and the
  pointer is never locked.
- **The camera and the look** (`phoneLook.ts`, `player.ts`). The phone's camera (`player.camera`) stands as the
  computer's does
  ([[On a Phone the Camera Stands as the Computer's, Follows the Ship at Sea, and the Quest List Folds at a Tap]]): 2 m
  behind the head, looking 0.1 rad down as the computer's look starts, upright and sideways alike; it swings behind the
  walk as far as the walk goes ahead of it (a walk across the view or back toward it turns it none, so it never circles
  a sideways walk), and turns to a foe fought. The look the fight follows is the phone's own, apart from the camera: a
  tap's swing or shot turns it to the spot tapped, or a foe within 2.5 m of it, held 0.45 s through the wind-up; a bow
  or gun held aims itself at the foe nearest that way or the look within 45° and 40 m, else the foe fought, its pitch at
  the foe's chest; otherwise the look is the foe fought, the walk, or the way the figure faces. The stick's walk is told
  the movement rules ahead and to the right of the look, so a fighter backs off a foe it faces. A ring is laid on the
  foe fought, else 6 m ahead.
- **The HUD on foot** (`phoneControls.ts`, `phoneNow.ts`). The stick is drawn where it acts (on foot, at the helm,
  in a sea fight), under the thumb while held and faint where it waits. By the right thumb an arc of round buttons:
  the Anima at the corner (76 px), the First Tenet beside it, the Second above-left and the drink above (54 px), each
  wearing the Arts bar's face or the drink's charges and dimmed while it cannot act; riding, a boost takes the Anima's
  place, and on a ledge or a wall its own Let go and Kick off. A tap on a weapon's card (its picture and whole name on
  up to two lines) takes up that loadout, and on the drawn one puts it away. At the top, discs drawn with pictures 8 px
  apart: Menu, Map (lit while the map is up), Chat, Horse (a whistle, or getting down in the saddle) and Ship (the
  leave, held, its progress traced round its rim); fallen, Follow next under Respawn and as wide; a failed trip, Try
  again. Fallen, no toast said before the fall stands over death's words; their ornaments keep 12 px inside the safe
  area (dropped where the word leaves them no length), and the word and Grace Felled's letters stand in the view's
  middle. A tap on the use prompt (its cap "Tap", or "Hold" for a deed done by holding, as the use itself says,
  `Use.holds`: a gather, a chest or a search, a revive, cutting the flag, taking up a piece) or within 70 px of what it
  offers uses it, and a hold there gathers or opens. The use prompt, a gate's or the deck's offer (standing where the
  use prompt stands, over it while both show) and every worded action are plates of the discs' family, 44 px tall. Every
  use names where its thing stands (`Use.at`): a keeper, a door, a horse, a chest, a Breach's gate or way out, the
  Lodestone, an outpost's structure or piece, a held piece's ghost, a mast. Only what stands nowhere (Decorate, setting
  the borne Lodestone down) is used by its prompt alone, never by the player's figure. No key strip, crosshair or melee
  reticle stands, and no word names a key: the lessons, hints, footers and prompts name the touch or the deed. Upright
  the vitals stand top left and the buttons top right, the right column (place, status, notices, the tracker, giving way
  from its top; a tap on the tracker while it shows and no Acquired card stands over it folds it to its quest's name,
  44 px tall, and another opens it, kept by the page) under the compass and toasts in the left half above the stick;
  sideways the place name under the vitals and toasts between the stick and the column. The place's name keeps to its
  column's edge however its words wrap, on a soft backing, and gives way while a target is up. Toasts, gains, the
  Acquired feed and finds share one notice card, the kind told by a pip or a picture at its left, and let a tap through.
  The company stands as compact plates under the vitals, as many as fit, taking no fingers (none sideways). The chat is
  a band at the safe area's foot, over the game's keys while typing, with its channel and Close by a thumb; shut, its
  lines are not drawn and Chat wears a pip for others' unread lines. The game's keys fit the safe area's width, never
  shorter than 44 px. At sea the compass stands under the top's buttons upright, and sideways narrows so its knots end
  short of them; in a sea fight the right column stands under the hostile ship's card and the guns' row, and sideways,
  where the card stands over it, gives way. The XP bar runs along the top. The controls step aside under a window, the
  chat, the veil, a cutscene, and while a line of the dialogue box waits.
- **The helm and the sea fight** (`phoneSea.ts`, `seaPointer.ts`, `seaScreen.ts`). At the helm and in a sea fight a
  stick's way presses only leant past the pad's half lean, heard as an amount below it, so steering a little off level
  never sets sail. A tap on the sea sails there in either view, as the PC's click plans its voyage; a brass ring and
  dot marks the point until it is reached or another control takes over, held at the view's edge under the compass
  when off it. The view over the ship swings round behind it by itself as it turns (`SeaView.turn`), at the walk's
  rate. On a phone the console gives way to a card over buttons by the right thumb (one column upright; sideways
  as many abreast as stand clear of the stick's zone, three on a wide phone, two on a small one; on a view too short
  for the whole card over them it drops where the ship is bound, and Large gives way first): the view, the map,
  sail on, stop or resume, dock or go ashore when offered, manage (repair in it), leave the helm, and the legend and
  back to the sea while the map is up. In a sea fight the gesture finger held aims, its drag turns the aim (about
  120 px within 0.3 s swings it to the other side, as the PC's), and its lift fires, the aim held through
  the lift's frame; buttons hold fire while aiming, board when offered, brace while held, burst, and cycle the shot. The
  fight's ship bar stands under the target card, clear of the stick. A button held while the other thumb steers is
  pressed by the finger that lands on it (`FingerPresses`), each finger its own. One reader presses every drawn button
  of the game's, on foot and at sea, before the input reads the frame, so a quick tap lifted between two frames presses
  any of them, and a browser giving a second tap the same finger's id presses again; off a phone it lets go of any
  still held. The story's sea fight plays alike, and a boarded deck's tap aims through the deck's own shot. A sea
  fight's ship abilities are its two broadsides, fired by the gesture finger's hold, drag and lift, and the burst, the
  brace and the shot's load, each a button.
- **The feel** (`buzzes.ts`, `phoneThreats.ts`, `phoneGestures.ts`). Where the browser can, the phone buzzes under the
  thumbs, the page asked from the game's worker as for its wake lock: 16 ms as the player's blow lands for harm (the
  page's own foreseen hit, on the frame its hit-stop is struck; the room's word on it, a round trip later, buzzes no
  more), 14-22-14 ms for a parry, five 8 ms beats for a perfect dodge, 40 ms struck for harm, 22-14-24 ms as Grace is
  felled, 8 ms as a finger lands on a drawn button, and 90-60-180 ms as the player falls; one a frame, the strongest.
  Each foe outside the view within 15 m has a red chevron at the view's edge pointing to it, from faint at 15 m to whole
  at 3 m; one winding up a blow or drawing a shot on the player is larger, gold in a red ring. None stands on the stick
  where it waits (or as far again over it), the arc or the top's buttons, nor under the vitals and the place's name: one
  is moved up the side clear of them; the red fades with distance down to 65%, its dark outline never, so a mark keeps
  3:1 on any ground. A tap leaves a thin pale ring that widens from 26 to 46 px and fades in a quarter second; a swipe a
  bright streak on a dark edge, 64 px along its way, that fades in 0.22 s; and on foot a hold a heavier 64 px brass
  ring whose fill rises from its middle with the guard and stands while held; each is one picture drawn once and
  scaled, and a foe under one shows through. Under reduced motion each stands at its full size and only fades.
- **A pinch.** A second finger landing on the world while the gesture finger is down pinches with it (but in a sea
  fight, where it leaves the aim be, so the lift still fires): drawn apart the
  foot's camera comes nearer, pinched together it stands farther, between 0.8 and 10 m as the computer's wheel, kept in
  the browser once the fingers part; the gesture finger then taps, holds and
  swipes nothing until it lifts.
- **Settings** (Gameplay's Phone heading, on a phone only: [[Menu]]). Vibration; Left-handed, which mirrors all
  below the top's buttons: the stick's zone and its waiting ring at the right, the arc, the weapons, the use prompt, the
  Acquired feed and the column of notices and tracker at the left, the toasts and the notice of what is obtained to the
  right half upright, the place's name in the left column upright and under the top's buttons sideways, and the helm's
  and sea fight's buttons at the foot left, the notices and the feed sliding in from the left; Camera, Near (1.5 m),
  Middle (2 m, the computer's) or Far (4 m), the pinch's choice the same; Buttons, Large growing every thumb control
  where it fits (the arc a gap apart and clear of the stick's zone, the top's buttons to 52 px where the vitals or the
  compass keep their room, the weapon cards to 168 px, the sea's plates taller, but not where the helm's card over
  them would then meet the top's buttons); Interface size, Auto alone on a phone, rounded up so no word is under 11
  CSS px; and Battery saver, off
  unless chosen, which draws at most 30 frames a second (`framePace.ts`: every second frame of a 60 Hz screen, every
  fourth of 120 Hz), the rules stepping by the time that passed, the fingers heard at the next frame drawn, and the
  room's link as ever; under it Auto never raises the resolution above where it started. A hidden page draws
  nothing at all: the game's frames come from the browser's animation frames, which a hidden page is given none of.
- **A press's looks** (`paint.ts` `lookOf`, `phoneDiscs.ts`). On a phone every drawn press shows four states: at rest;
  pressed while a finger is on it, its ground or glass darker, its edge lit brass and its content sunk a pixel; held, a
  hold button a finger keeps down (an Art, the drink, the Ship, Brace, Burst), lit brass with a lit inner edge, apart
  from a primary press at rest (Board); and unable, its ground and edge kept and only its words or picture dimmed. A
  finger has no hover: a tapped press keeps its card, never a lit look. The round buttons wear a dark keyline outside a
  light brass rim, so their edge reads at 3:1 on bright and mid-tone ground alike; the stick's ring and a lesson's ring
  keep a dark keyline under their line. Each button's label names its act ("Hold to sail back to your ship"), and a
  finger landing on a press says its label where the page can announce, as a key's focus does. A computer's looks are
  as they were.
- **The windows** (`fingers.ts`, the menu's shell). The interface follows one finger at a time, the first to land on
  it, so a thumb on the stick never lets a held button go. A finger moved 10 px within 0.35 s scrolls what scrolls
  under it (across, a row that scrolls across: `scroll: 'across'`), pressing nothing, and a flick carries on and slows;
  a finger held still 0.5 s is a right-click (an item's details), its lift pressing nothing; a tapped thing keeps its
  card shown, and a lifted finger keeps it for nothing else, so a window a tap opens shows no card under where the
  finger was. On a phone the menu's frame stands 8 CSS px in from the safe area (`PHONE_INSET`, the held map's too),
  its header, tabs, banner and page on one edge 12 px in (`PHONE_SIDE`); its tabs are one strip a finger scrolls
  across, every tab one width, ending on a whole tab in the room the top line leaves it, so no name is cut under the
  BETA mark, the tab chosen turned into view (`turnStrip`); the banner stands over the Character tab
  alone, without the plaques' numbers (none held sideways); held sideways a footer holding Close alone gives it to the
  top line. Where a page or a strip runs on, a fade at that edge says so (`scrollFades.ts`). Settings' own tabs are one
  strip the same way, its panel the rest, its lists one width with a drawn caret, and Exit to Menu and the other exits
  at the foot of Account. Grids fill their width (the Inventory's as many across as fit, the Compendium's books at the
  least that keeps each name 8 px in); the Character page's columns stand under the figure at the room's width, two
  abreast where each keeps 300 px; a keeper is named once, on the top line, centred on the window, the hero a fifth of
  the room; the Journal's hourglass stands in the account mark's round well. The Guild page is one column. A phone's
  windows are opaque: nothing of the HUD reads through them; the menu's scrim is whole, and once the menu has come in
  (0.45 s) the world behind it is not drawn.
- **A thumb's presses** (`LayoutContext.thumbs`, `Interface.thumbs`). On a phone every press and field is laid at
  least 44 px across and down (`THUMB`), its content in its middle on a side that grew; the PC lays them as sized.
  Each window is laid so nothing stands past a phone's view upright, small or sideways: a list scrolls up and down,
  never across, so a page too wide for a phone stacks or wraps (the Inventory's cells, Settings' rows, the Art's
  screen, a keeper's offer, the Guild's founding, details and banner editor, the Vault's sides, the dialogue box held
  sideways at the view's foot).
- **The controls sheet and Settings' Controls** show the phone's touches in their groups, binding nothing, laid for
  the hand chosen (Left-handed puts the stick on the right). A line of dialogue waits for a tap ("Tap to continue"),
  and its replies carry no numbers.
- **The lessons** (`tutorial.ts`, `lessons.ts`, `seaLesson.ts`). On a phone each lesson names the touch: the stick,
  a tap, a hold, a swipe. A step done by a drawn button (drinking, the Menu for the Character page, the Storm's
  abilities, the horse, the Ship held) rings that button in breathing brass until the step is met (`Step.asks`,
  `TaskTracker.taught`), held still and lit under reduced motion; the hulk's gunnery names Hold, Drag and Lift ("Let
  go" is a ledge's button alone), and the way back to the ship says "Hold Ship". The story's sea fight, which shows a
  phone no key strip, says "Hold anywhere to aim the guns" until the guns are aimed, "Drag to turn them, lift to fire"
  until they fire, then "The
  stick steers and sets the sails" for 6 s. On a phone the story's prompts breathe no lower than 80%. The story's
  prompts wrap within a phone's view, centred, and held upright stand over the thumbs' controls and the weapons' rows;
  held sideways they keep between the stick's ring and a thumb button's column, where Hold fire rises.
- **The held maps** (`mapFingers.ts`). On a phone the land's map rises at once (the camera never reaches the eyes);
  held upright its parchment stands from under the top buttons to 58% of the view (`mapBand`, `stageOf`'s
  `uprightStage`), its painting narrowed so the torn sides stand on the view while the map's ink keeps its own scale.
  Either way up the HUD's right column, the place's name and the compass give way while it is up. On land every
  finger off the interface is the map's: one drags it and, lifted where it landed, picks as a click; two pinch it about
  their middle. At sea the sea's map stands across the view upright too, a finger in the stick's zone (which steers
  nothing under the map) is the map's as on land, and a second finger is taken for the pinch; a finger the map did not
  take lifts to the touch controls. The dungeon's map pinches the same way and leaves a finger on the drawn interface to
  it, so its Map button shuts it, and its long names wrap within the paper, a mark's name in the paper's right half at
  the mark's left. A phone's legend starts hidden (`LEGEND_PLAYED`); shown, the land's table stands at 11 px words,
  four rows a column and no bar, about a quarter of an upright parchment and clear of the gauntlets held sideways. Its
  press, one width saying "Show the legend" or "Hide the legend", stands on the side away from the stick, upright
  under the map's corner, sideways over the gauntlet's knuckles; at sea a button by the thumb shows or hides it, as on
  land, and "Put the map away" lowers the sea's map. The helm's chart is "Plan a voyage", as on the PC.
- **The notch and the home bar** (`ui/safeArea.ts`). The page is drawn edge to edge (`viewport-fit=cover`); the page
  reads the safe area's insets (`env(safe-area-inset-*)` as the root's padding, which every browser gives in pixels)
  and sends them with its view to the game's worker (`PHONE.safe`; `&insets=top,right,bottom,left` stands in for
  them). On a phone every drawn control, word, card, window and edge mark stands inside them, the sides by the wider
  of the two so either hand's layout clears a notch: the HUD, the menu, the dialogue, the story's cards and prompts,
  death's words, Grace Felled, the Breach cards, the chat and the sea's panels float against the safe area
  (`Float.to: 'safe'`, `Interface.safe`, set each frame by `phoneInterface`). The stick's zone ends above the home
  bar, so a swipe up from the foot stays the phone's. The world, a window's scrim and the dark behind death fill the
  whole screen.
- **On the go** (`ui/page.ts`, `thread/pageHost.ts`, `roomConnection.ts`). While the game plays as a phone the page
  keeps the screen awake while it shows, until three minutes pass with no touch and again from the next, and asks once,
  at a touch, for full screen where the browser grants it (an iPhone's way is the home screen: the page opens full
  screen from there, with no overscroll, tap flash, selection or held-finger menu). A page that will play as a phone
  holds its touches from its start, and until the first frame shows the game's name and "Loading" from its own
  background. From its first touch the page keeps a history entry of its own (pushed again at the next touch once Back
  has taken it, as a browser may skip one pushed without a touch): Back (the button or the edge's swipe) closes what is
  open as Escape does (a window, the chat, a held map, the dungeon's map, the sheet) and with nothing open does nothing;
  it never leaves the game. A link quiet past its mark (`quiet`) shows "Reconnecting…", and after 5 s quiet its socket
  is let go and the rejoin begins, as after a close (`QUIET_LINK`; a computer's link is as it was). A room waiting to
  rejoin tries at once when the page comes back to the front or the network comes back. A lost graphics device starts
  the game again by itself while the page shows (lost while put away, as it shows again), at most once a minute (kept in
  the page's session); otherwise the words say a tap starts it, and one does; the screen may sleep again. A phone starts
  with half the grass and no shadows until the player chooses in Settings, and Auto's resolution starts the scene at two
  device pixels a CSS pixel at most (`autoStart`: two thirds on a screen of three), raised from there as the GPU keeps
  up. The sun's shadow maps are made full only while shadows are cast (`ShadowMap.update`), so a phone's default spares
  their 33.6 MB. A biome's plants' pictures (`floraArray`: five 1024 px layers, albedo and normal, 55.9 MB) start on a
  phone at their sheet's second level, 512 px, 14.0 MB.
- **Put away and back.** As a phone's page hides, every finger, key and drawn button held is let go (`Input`), the
  interface's followed finger and its press too (`CanvasEvents`, `Fingers`), so nothing stays held or waits on a lift
  the page never heard; the sea fight's aim lets go without firing. As a touched page shows again the sound is woken
  at once where the browser lets it (`AudioHost.back`), and the sound starts at a finger's lift, the browser's
  gesture, as well as at a press; while it is away its sound rests (`AudioHost.rest`), and the room's link stays. A
  computer's page is as it was.
- **Installing** (`site/src/art/webApp.ts`). The page names a web app manifest and icon, made at build time: added to
  a phone's home screen the game opens full screen, either way up, on black, wearing the desktop app's own icon (the
  Discord server's, `serverIconSheet`, 1008 px), which a phone may cut round: its letter stands within the middle
  four fifths.
- **Beta** (`phoneBeta.ts`). A phone's game is in beta
  ([[On a Phone the Game Wears a Beta Mark and Says Once That It Is in Its First Stages]]): a brass BETA mark stands
  beside the game's name on the tap to start and in the menu's top line (not a keeper's), and the first time the game
  plays as a phone a note over everything says so, every finger its own until Got it is tapped; the page keeps it
  closed after.

## Limits

- Not yet played on a phone: everything here is tested offline and pictured headless.
