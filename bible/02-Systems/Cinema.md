---
type: system
status: live
code:
  - client/src/cinema/rail.ts#railShot
  - client/src/cinema/cues.ts#Cues
  - client/src/cinema/cues.ts#HoldToSkip
  - client/src/cinema/screen.ts#Screen
  - client/src/cinema/logo.ts#logoNode
  - client/src/cinema/logo.ts#loadingNode
  - client/src/game/blur.ts#BlurView
  - client/src/cinema/lightning.ts#Lightning
  - client/src/cinema/ambience.ts#Ambience
  - client/src/cinema/ambienceShapes.ts#thunderShape
  - client/src/cinema/weather.ts#Weather
  - client/src/cinema/weather.ts#mixWeather
  - client/src/cinema/weather.ts#swellGained
  - client/src/cinema/atmosphere.ts#Atmosphere
  - client/src/cinema/atmosphereShader.ts#ATMOSPHERE_WGSL
  - client/src/cinema/birds.ts#Birds
  - client/src/cinema/birds.ts#birdAt
  - client/src/cinema/flames.ts#Flames
  - client/src/cinema/flames.ts#packFires
  - client/src/cinema/flameParts.ts#fireParts
  - client/src/cinema/flameParts.ts#smokeClearM
  - client/src/cinema/inverted.ts#inverted
  - client/src/cinema/flamesShader.ts#FLAMES_WGSL
  - client/src/cinema/seeded.ts#hashUnit
  - client/src/game/scene.ts#GameScene
  - client/src/cinema/plates/reel.ts#timeReel
  - client/src/cinema/plates/reel.ts#reelAt
  - client/src/cinema/plates/reel.ts#viewRect
  - client/src/cinema/plates/inkKit.ts#dryBrush
  - client/src/cinema/plates/inkKit.ts#hatch
  - client/src/cinema/plates/inkKit.ts#wash
  - client/src/cinema/plates/inkPaper.ts#paper
  - client/src/cinema/plates/inkForm.ts#lay
  - client/src/cinema/plates/inkForm.ts#follow
  - client/src/cinema/plates/inkForm.ts#contour
  - client/src/cinema/plates/pictures/scenery.ts#nightOver
  - client/src/cinema/plates/pictures/ships.ts#drawShip
  - client/src/cinema/plates/pictures/town.ts#building
  - client/src/cinema/plates/pictures/figures.ts#person
  - client/src/cinema/plates/pictures/crystal.ts#row
  - client/src/cinema/plates/pictures/pictures.ts#PICTURES
  - client/src/cinema/plates/pictures/layers.ts#PlateLayers
  - client/src/cinema/plates/plateShader.ts#PLATE_WGSL
  - client/src/cinema/plates/plateView.ts#PlateView
  - client/src/game/reels/reelPlayer.ts#ReelPlayer
  - client/src/game/reels/reelSound.ts#ReelSound
  - client/src/game/reels/reelSoundPlan.ts#soundPlan
---
# Cinema

What the [[Prologue]]'s cutscenes are made with: the camera on rails, the screen's fades and bars, the weather
(clouds, rain, snow, mist, a storm and its lightning), birds, fire and smoke, and the sounds of the sea and the storm;
and the story's pictures, reels of ink-and-wash plates told over by one speaker.

## How it works

### The camera and the screen

- **Rails** (`railShot`). A cutscene's camera runs through keys, each a time, an eye, the point it looks at and,
  where it changes, the lens. Eye and look are each carried on a Catmull-Rom curve through the keys, so the camera
  sweeps through them without a corner; it eases out of rest at its first key and into rest at its last unless the
  rail keeps moving. A rail laid in a ship's own frame is carried into the world each frame as it sails.
- **Moments** (`Cues`). What happens once at given seconds into a cutscene (a line, a sound, a flash) runs in time
  order, exactly once, however long the frames are; a skipped cutscene runs every moment left at once, so the world
  is left as its end would leave it. Holding Space (or a touch anywhere on the view) for a second skips (`HoldToSkip`):
  the hint shows faintly at the bottom right while a cutscene can be skipped, and brightens with its share filled.
- **The screen** (`Screen`), drawn by the game as a layer of its interface over every other, the HUD's and the
  menu's: fades to black or white over any time, a white flash, the letterbox's bars, a darkening for waking, an
  insert held over the middle of the view as a film cuts to a chart (`showInsert`: a picture three wide to two tall,
  at most 640 pixels or 60% of the view's width, under the flash and the fades, eased in and out over 0.6 s, named
  to a screen reader, and gone as the screen is cleared), the
  title (the owner's logo over a brass rule, at a whole multiple of its cells within half the view's width), a
  prompt that breathes under it, and over the black the loading screen (`showLoading`: the logo and a breathing
  LOADING, said to a screen reader as it shows; `logo.ts` `loadingNode`, which every trip's veil draws too,
  [[One Loading Screen Covers Every Trip Until the Place Is Ready]]). Each layer eases over its own time on the
  interface's `ease` curve (`ui/ease.ts`), except the darkening, a black over the whole view, under the fades, that the
  story sets frame by frame (`darken`; [[The Prologue Wakes by Darkening and Pulsing, Not Eyelids]]). The blur over the
  whole view (`BlurView`) is drawn into the scene's own picture, under the interface, as death's grey is, so the words
  over it stay sharp: a Gaussian whose deviation is the blur's CSS pixels, set each frame, so it follows each frame and
  clears at once. While a screen holds them (`holdTouches`: the prologue's from its start to its end, a reel's while
  it plays) a touch on the canvas is the story's (`touchesHeld`), so no drag pans the page or pulls it to reload and a
  held touch is never cut short; the canvas has its own touches back once no screen on it holds them.
- **The logo** (`logo.ts`) is the owner's ([[The Game Is Named No Shores]]), as a pixel picture of 255 by 64 cells
  in 11 colours (`logoPicture.ts`), written from the owner's PNG by `python3 -I tools/logo/write.py <logo.png>`: each
  cell the mean of 8 by 8 of its pixels, kept where half covered, its colours cut by median cut. The PNG is not in
  git; its C2PA credentials say it was made with ChatGPT. The tap to start shows it too, within 45% of the view's
  width and at twice its cells at most; the title, within half and at three times.
- **Lightning** (`Lightning`). Strikes come by themselves at seeded moments, 4 to 11 s apart, 0.4 to 4.5 km round the
  eye, or where a story calls one. Each is two flashes and a fading glow over a second, brighter the nearer it falls,
  its bolt shown for 0.22 s, and its thunder heard as late as its distance makes it.

### Sound

`Ambience` plays the sea's and the storm's sounds, each the owner's Freesound pick
([[Every Sound Comes From Freesound, and the Music Rests Between Pieces]]), silent until its recording has come. It
plays through the world's output, so the world's volume governs it; nothing plays until that output answers, and while
it is gone the levels keep gliding, so the sound picks up where they stand.

- **Beds.** Seven: rain (the sea's rain), wind (a gale), waves (the storm's sea), fire (a wreck burning), the deep,
  gulls and creaking timbers. A scene sets each from 0 to 1 and it glides there, eased at both ends. Each play of a
  bed's recording fades into the next at equal power. A bed is built only once it is first heard.
- **Gulls.** The sea's gull cries at random gaps that shorten as the gulls' level grows and stop when it falls silent.
  The recording is a whole flock, so each gap begins only once the last flock has ended: never two over each other.
- **One-shots.** Thunder arrives a second for every 0.343 km, quieter the farther it is: within 2.5 km the weather's
  crack, past it its roll. Then the crash of two hulls, a splash from a plank to a body, a body hitting the deck, the
  ears ringing, a heartbeat, the deep's bright flash and the rush of a fast camera move. Each lets go of its nodes once
  played.
- **Levels.** Each recording is as loud as the sound it took the place of, measured offline: the storm's rain is the
  loudest bed and the crash the loudest sound; nothing reaches full scale.

### Weather

A `Weather` is a handful of numbers: how overcast the sky is, how hard it rains or snows, how thick the mist is, a
layer of cloud to fly through, the wind, lightning's flash and its bolt, how deep under the sea the eye is, fire's
glow from above, and how many times its height the swell is drawn. `CLEAR` is none of it. A director eases from one
weather to the next with `mixWeather`; a bolt belongs to whichever end is nearer, and clouds or a glow thin to nothing
rather than snap. A storm's flash and bolt come from `Lightning`, above.

A weather may carry an hour of a story's day. A weather with one is told to the game's sky ([[Sky]]): the sky draws
its light at that hour, its cloud, rain, snow, fog and lightning, and the atmosphere pass keeps only what the sky
cannot draw (the cloud flown through, the deep, fire's glow from below). The cloud flown through takes the sky's
light at the hour, gold at first light, as the sky's own clouds do. The sky's own cover is the layer's, unless the
layer names the cover of the sky over it (`sky`): a sea of cloud seen from above has a clear sky over it. The hour
eases with the rest of it.

The game's scene reads `scene.weather` every frame. The water is drawn on the swell with every wave's height and
sideways carry times the weather's `seaGain` (`swellGained`); the waves' speeds and lengths stay the rules', so a ship
still rides where the server puts it. It is drawing only.

### The atmosphere pass

After the water, whatever draws over it and the light layer, and before the first person's hands, one triangle covers
the picture. Each pixel works out how far its ray runs to what is drawn there: the scene's depth, else the sea at
height 0, else the sky. It then lays the weather over the picture in layers, each keeping a share of what is there
and adding its own colour, so the one draw both dims the fixed sun and adds the weather:

- the overcast dims and cools the light and turns the sky into a low, mottled ceiling drifting with the wind;
- mist, rain and snow thicken the air by distance (at a mist of 1 a ship 300 m off is a shadow and 600 m off is gone);
- a cloud layer is marched through in sixteen steps between its base and top, only while one is set, so flying
  through it whites out and opens again where the cloud is thin. From in or under it, 3 km of it from the eye; from
  over it, all of it from where the ray enters to where it leaves, so a sea of cloud runs to the horizon. Its billows
  thin toward its top, so the sea heaps and hollows, and from over it the tops catch the light while the hollows lie
  in a cool shade;
- under the sea the deep's dark blue closes in, motes drift, and fire's glow flickers through the surface above;
- rain and snow fall on four rings round the eye, each hidden behind what stands nearer, the rain's streaks slanted
  as the wind carries them across the view;
- a bolt forks twice down to its point, hidden behind what stands nearer, and the flash lights the whole scene.

A clear weather skips the pass, so the picture is exactly as without it. A player who asks for reduced motion never
sees a flash brighter than a third.

### Birds

`Birds.flock` adds gulls round a centre. Each bird wheels round in a loose circle of its own (its circle breathes in
and out and its centre wanders, so no two rounds are the same) and never strays past the flock's radius; it flaps for
a spell and then glides with its wings held a little up. A bird is a few flat triangles with dark wingtips, drawn in
the scene's pass with depth, and never smaller than a speck however far off.

### Fire

`Flames.light` lights a fire from 0.2 m (a candle's, drawn no smaller) to four metres tall and gives its id; `clear`
puts every fire out. It is the game's one fire: the prologue's, the game's scene's (`GameScene.fires`, [[Sky]]) and
every flame under ground ([[Dungeons]], "Its flames"; [[Lights as Claude Builds Them]]). Given `along`,
the run in metres of an edge burning from its base (a rail, a fallen spar, a sail's foot), the fire burns all along that
edge, its flames, smoke and embers spread over its length; without it a fire is round. Given `stops`, the solids of
the place it burns in, its smoke and embers drift downwind no farther than its column runs before it meets one
(`smokeClearM`), then rise straight ([[Sky]], "Fires"). A fire under one of them (a ceiling, a roof, a cave's) or in a
drawer of fires all indoors (`indoors`: a dungeon's, a Breach run's, a home's, the cabin's) draws no smoke and burns as
in a calm ([[Braziers, Fire Pits and Candles Burn the Game's Own Fire, Each Flame Its Own]]). A fire is drawn 0.2 m tall
at the least (`FIRE_LEAST_M`): a smaller one, its pixels fixed in metres, would show only its red rim.

A fire is drawn in the game's pixel look. Every part is laid out on a grid of 48 texels a metre, between the ships' 40
and the figures' 62, and coloured from a stepped palette: deep red at the rim, red, orange, yellow and a pale heart.
Nothing in it is a smooth gradient; smoke's cover comes in three steps. Only as the eye comes to a puff of smoke does
it fade softly to nothing, over the last 2.5 to 0.3 m to its near side (`nearFade.ts`), so a camera in or against a
column never sees it as a flat sheet over the whole view. Its flicker is held in frames, ten a second as a
sprite's are, and each fire turns its frames at a moment of its own, so a deck of fires never flickers in step: the
game's one flicker ([[Sky]], "Lights at night";
[[The Cinema May Import the Sky Layer]]), seeded by the fire's seed. Its core tongue stands as tall as that
flicker and its glow burns as strong, so a fire and the light it casts as a lamp move together.

Each frame of a fire comes from its seed and the clock. Its tongues of flame wander in height within a band, sway and
lean a little downwind; their edges lick and they tear near the tip, and each throws wisps from its tip that rise,
shrink and cool through the palette. A tongue is drawn as a solid of revolution round its leaning axis, the outline of
that solid as the eye sees it, so from beside it is a teardrop and from above or below a round blaze; it never turns to
a sliver. Seen end on it is drawn at its nearer end, so a fire sunk into a deck still shows from above. Smoke rolls up
in a column of puffs that rise, widen, thin and lean with `Flames.wind`; while low over the flames a puff is lit orange
from below, and it darkens from grey to black as it climbs. Embers are sparks one or two texels square, two dozen to a
small fire and more to a larger one, that swirl up in the heat, drift with the wind and burn out from a pale heart to
red. A fire under half a metre tall (a torch's, a candle's) takes fewer of each part, by its height, at least one of
each, and its embers climb slower by the same share, so they rise no further for its size than a half-metre
fire's. A fire's parts are worked out on the CPU once a frame of its flicker and kept; forty fires, a quarter of them
along edges, cost about 0.8 ms a frame on the test machine, and no frame draws more than 16,384 parts. Past where its
tongues read from the eye, 120 times its height and never nearer than 12 m (`farFire`), a fire is its glow alone,
worked out with no part; past 600 times its height, where its glow is under some two pixels, it is not drawn at all,
the glowing thing it burns in left to show it (`GLOW_READS_M`). `Flames.out` puts one fire out, and a fire lit without
casting is left out of `Flames.lamps`, its place lighting a lamp of its own.

`Flames.lamps` gives each fire's light as a lamp of the night's ([[Sky]]); whatever stands nearer than a flame hides
it.

Smoke and flame are laid over the picture after the water, tested against the scene's depth, so the water never covers a
fire burning above it. Each fire also throws its light round it, laid under its flames at the picture's own size: the
glow reads the scene's depth back into the point drawn at each pixel and lights it by how near it stands to the fire's
middle, out to three times the fire's height, so the deck round a fire and whoever stands there are lit and the sky
seen past it is not. A fire along an edge throws the same light from up to seven points spaced no further apart than
that reach, so the edge is lit end to end. Its light is red-orange, its green half its red, added at half its strength
at the middle and falling off softly as the square of the way out (`fireLit`), so it warms orange timber and never
turns it yellow-green, and shows no edge; it is not the stepped light layer's.

### Story pictures (reels)

A reel is content, in a story file's `reels`: who tells it, and its plates in order, each a picture's key, a seed, its
seconds, the framing it pans from and to (`[x, y, zoom]`: the view's middle as shares of the plate across and down,
zoom 1 the whole plate but its overscan) and the lines said over it ([[Mission 1 as Claude Builds It]], "The
introduction"). A talk plays one before its first line through its reel hook (`ReelPlayer.playReel`, [[Speech]]). A
reel may also name the scene it follows (`after`: played once that scene of the quests is said where the player stands,
as Thule's orders follow Bailiff Hask's fall) and the scene said over it (`over`: that scene's lines typed and heard
under its first plate in place of the plate's own, as Kerra reads the orders over their plate), so a reel of one plate
with no lines of its own is a picture held under someone's words.

- **Timing** (`timeReel`, `reelAt`), a pure function of the seconds since the reel began. The first plate rises from
  the black over 2 s; each next opens as the 2.6 s bleed into it begins; a plate's lines wait 0.7 s once it has come,
  each typed at the dialogue's pace with its stops held, then standing 1.3 s; a plate is held until its last line has
  stood and its own seconds are past, the last held 0.7 s more after its last line, and falls into the black over
  2 s. Each plate pans and zooms from its first framing to its last across all the time it shows, the last plate's
  hold among it so its drift never halts, eased at both ends (`viewRect` keeps the view inside it).
- **The plates** (`PICTURES`): one drawer a picture, each a pure function of a plate's three layers, its size and its
  seed: the far (the paper, the sky, what lies far off), the middle (what the plate is of) and the near (what stands
  nearest the eye, and the spatter). Each is drawn with the pen box (`inkKit.ts`, `inkPaper.ts`): parchment mottled,
  browned at its edges, foxed, ringed by a cup, its fibres and tooth; a dry brush that swells with its pressure and
  breaks into bristle marks as it dries; a trembling pen; hatching inside a shape, thicker where its shadow deepens;
  washes laid in layers that granulate and dry darker at their rims; blots, spatter and light scraped back out of the
  ink. Marks are laid with multiply, as ink darkens paper. The chart of the Pale Expanse inks the nine lands' own
  coasts from `content/world/layout.json`, and the two charts lay Saltmere's coast under the old chart's
  (`chartLines`, [[Prologue]]).
- **How a plate is lit.** Darkness first: each plate has one light (a fire, the beacon, a candle, a lamp, a break in
  the cloud), the night laid over all three layers deepening away from it (`nightOver`: multiplied into the far, laid
  only over what is drawn on the middle and the near) and its glow laid back over them (`lightOver`). The second
  drawer (`inkForm.ts`) gives the form: hatching laid fast in rows and crossed where the shadow deepens (`lay`),
  hatching run between two edges so it follows a hull's planks, a tower's round or a sail's cloths (`follow`,
  `rowsBetween`), a contour heavier on the side from the light and broken where it falls full (`contour`), the
  light's rim on what stands against it (`rim`), stipple, and the stuff surfaces are made of: stone in courses,
  planks, roof tiles. Light pools and fills are laid only within the canvas.
- **What the plates are drawn from.** Kits shared between them: a ship broadside on, planked, with wales, ports,
  channels and deadeyes, a beak and a quarter gallery, three-piece masts with their yards, shrouds and ratlines, and
  sails furled, set and shaded down their cloths, burned (lengths of canvas still bent to the yards, hanging in folds,
  their sides torn and sagging in toward the foot, burned through in holes that show the dark sky and smoke beyond and
  off at the foot, the charred edges glowing in places and some still alight) or black against a
  light (`ships.ts`, `sails.ts`);
  buildings gable on with their long sides running to the plate's vanishing point, in stone, timber framing or
  planks, with tiled or broken roofs, windows dark, shuttered, lit or burning, chimneys, signs and hoists, and round
  towers coursed round their curve (`town.ts`); fire never a filled shape but layered strokes up each tongue's flow,
  from the long dull reds of its edge to the short pale strokes of its heart, ink licking its shadowed edge, wisps torn
  off above, its glow round it and its own smoke rising from its tips in soft billows lit from below, and smoke rolling
  in great billows (`fire.ts`); people with heads (`heads.ts`), hands and clothes, turned any way, standing with their
  weight on one leg, the hips and shoulders tilted against each other, the head bowed as asked, hanging arms bent at
  the elbow, a raised arm bent hard there with its hand open and fingers spread, the sleeve gathered there and the cloth
  dragged from shoulder to hip, a face against the light in its own shadow (`figures.ts`), and near and from behind
  the ears, the hair in strands under a hat and a coat's collar turned up round the nape (`heads.ts`); the Lattice's
  crystal in many-faceted shards, each face inked in hatching from the lit red to the dark and the light caught broken
  along its ridge, in rows of shards side by side all grown the one way, never rosettes, that cast their red
  (`crystal.ts`), breaking out of the changed in clear rows through a
  torn wound in their clothes, red veins run out under the cloth round it and its torn edges laid back over the shards'
  roots; Overlook's town as rows of houses each its own (gable on or eaves on, a tall house under a pyramid roof, a
  lean-to, a flat roof), on their own retaining walls up the headland, each showing the side turned to the citadel,
  smaller up the slope, the stair up through them seen only as a climbing line of its lamps, each its own post, pane and
  pool of light (`headlandTown.ts`); Sunspire's caravan as camels in profile over one hump with their blankets and
  bundles, the neck dipping and rising, knobbed knees and padded feet, led by drivers in robes and head-wraps, the lead
  rope to each halter lit along its top (`caravan.ts`); the desk's table, candle, oil lamp, quill and inkpot
  (`desk.ts`); and a clerk's flowing hand, its letters humps and loops leaning forward, and figures (`writing.ts`). No
  plate draws a hand or an arm on a page: the ledger lies open with the pen laid down across it by the last entry, its
  ink still wet. Thule's orders are a plate of their own (`orders.ts`): the sheet alone, laid flat on a crate's lid by a
  lamp in the dig, folded in three and opened, the cord that tied it slipped off beside it, the Tithe's balance pressed
  in grey wax and cracked through, wholly between the bars at every framing of its pan, the writing faded past reading
  but for one line gone over darker and underlined twice, and the dig's dust on it. The two ports are one sheet torn
  down its middle by hand, Sunspire to the left of the tear and Rimeholt to the right, on one layer so the tear holds as
  the eye pans, its shadow laid in bands along the tear so it falls the same from the sheet's top to its foot.
- **Each plate's life** (`PlateLife`): what moves in it while it shows; what is heard under it is the reel's own
  soundscape ([[Ambience]], "A reel's plates"). Water's ripples
  crawl, fog drifts through a band, embers rise or snow falls through a part of it, a light breathes at a point, and
  the plate's reds flicker as fire or pulse slowly as the Lattice's crystal.
- **Drawing them** (`drawPlates`, `PlateView`). Each plate is drawn once, its layers at the view's shape held between
  16:9 and 21:9 (`PLATE_SHAPES`: the pictures are composed wide) and 1.2 times past it (4096 pixels on its longest
  side at most, so a view up to 1440p is never magnified, the far at half that), on a worker off the page's thread
  (`plateWorker.ts`) and only a little ahead: the first two behind the black and its loading screen, each later one as
  the plate two before it goes to the device, so no more than two plates' pictures are held. A reel ended or skipped
  stops the drawing. Two plates at a time are on the device: the one shown and the one bleeding into it, the one after
  sent ahead a layer a frame, so no frame stalls sending a whole plate; a plate's pictures are let go once sent, and
  the pass's bind group is made once for each pair.
- **The pass** (`PLATE_WGSL`), drawn over the finished picture through the scene's `after` hook: each layer of both
  plates through its own framing, the far panned and zoomed at 0.55 of the middle's way and the near at 1.45, so the
  picture has depth; each plate's life; the bleed, the next plate's own dark taking the paper first and a ragged front
  spreading through the rest, ringed darker; the paper's grain; the boil, the whole drawing shifting a fraction of a
  pixel eight times a second; a sepia vignette; the black. Under reduced motion neither the boil nor any life moves.
  Between bleeds the next plate is not drawn; where each speck stands is worked out once a frame (`speckPlaces`), and
  only a pixel within reach of their part measures them. A view narrower than the plate (a phone held upright) shows
  it whole in a band across its middle, black round it; a wider one crops it.
- **The player** (`ReelPlayer`): the black and its loading while the first plates are drawn, then the bars; a plate
  not drawn yet as the reel comes to it holds the reel's time, and its sound, until it is; the lines typed
  as captions in the middle of the bottom bar in the dialogue's type, their lines evened, kept clear of the skip hint
  at every size (between it and its mirror, or on a view too narrow for that, across the view above it) and lifted so
  a caption of more lines than a short bar holds stays whole in the view, voiced in the teller's voice and told to a
  screen reader once typed whole; the reel's own score and each plate's soundscape under it (`ReelSound`: [[Music]],
  "The introduction's score", and [[Ambience]], "A reel's plates"), timed by `soundPlan` from the reel's own timing, the
  music director hearing a silence meanwhile (`hearing()`); the score and the beds heard only while the reel's time
  moves (a menu over it, a hidden tab), and the score begun again where the reel stands once it moves on out of step
  with it; a second's hold of Continue (the hint names its key as bound, or the pad's button) or a touch anywhere on
  the view skips, a hold carried in from before the reel only once let go. At its end the black holds, the bars go and
  the game's view comes back over 1.5 s. While a reel holds the view, from the fade into it until the view is back, no
  menu opens (`reelHoldsView`): Escape, the menu's keys and the pad's Start do nothing under its black.
- **Pictures of it.** `plateShot` draws one plate whole and `reelShot` the whole player over a texture at a moment of
  a reel (`client/src/game/reels/reelShots.ts`, through `tools/uiShot.mjs`).
- **A film of it.** `node tools/reelFilm.mjs <out.mp4>` films a reel with its sound for the owner to watch
  (`reelFilm.ts`): its pictures stepped a frame at a time through the real player, from two seconds of black before
  the plates rise to the black after; its sound played once in real time through the game's own audio into a
  recorder; ffmpeg joining them where the plates rise, turned up as a whole so the loudest moment is at -1 dBFS.
  `--only score` or `--only sounds` records one part alone, to find which a sound is; `--pass join` joins again from
  what the passes kept. A loaded machine stutters the recorded sound.

### Trying it

Under `npm run dev` (or a build made with `NODE_ENV=development npx vite build --mode development`), the story
starts at any beat with `?prologue=<beat>` ([[Prologue]]), each in its own weather.

## Limits

- The overcast's ceiling and the mist are laid over the water's own sky, not drawn into it: a storm's sun still sets
  the water's highlights, only dimmed.
- Rain and snow are drawn round the eye only; they do not wet or whiten the ground.
- A fire's light casts no shadow: what stands behind a mast is lit too.
- The water writes no depth, so a fire's light never falls on the sea's surface round it.
- A fire's parts are not sorted by distance: within a fire the brightest flame is drawn last, and two fires that
  overlap on the screen are drawn in the order they were lit.
- Flames and smoke are flat to the eye: they cast no light on their own smoke beyond its stepped orange underside,
  and nothing passes through a flame (a figure walking into one is drawn behind or before it whole).
- A line fire takes at most six round fires' worth of parts and seven points of light, so an edge much longer than
  six fires' height burns thinner and is lit only at those points.
- Fire does not spread, die down or burn anything: a fire burns as it was lit until it is put out.
- Ships are posed on the rules' swell, so in a storm's gained sea a hull may sit into a drawn crest.
- A reel's plates are drawn for the view's shape when it begins; a view reshaped while it plays crops them.
- The plates draw their ships and people with their own pen, not the ships' meshes or the sprite forge's frames: the
  cinema may not import the ships or the game, and a drawer stays a pure, synchronous function a test can run.
- The plates' handwriting and the chart's cartouche are a hand's shapes, not words: nothing on them can be read.
- Past the picture's edge the blur takes the edge's own pixels, so a blurred view keeps its brightness to the edge. The
  prompt's soft dark glow is not drawn, only its hard shadow under it.
