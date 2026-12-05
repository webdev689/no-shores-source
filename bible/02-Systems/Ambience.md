---
type: system
status: live
code:
  - client/src/game/audio/ambience/ambience.ts#Ambience
  - client/src/game/audio/ambience/dungeonHeard.ts#dungeonHeardAt
  - client/src/game/audio/ambience/dungeonScapes.ts#DUNGEON_SCAPES
  - client/src/game/audio/ambience/weatherLaw.ts#phasesOfSun
  - client/src/game/audio/ambience/weatherLaw.ts#weatherOf
  - client/src/game/audio/ambience/weatherLaw.ts#thunderOf
  - client/src/game/audio/ambience/player.ts#ScapePlayer
  - client/src/game/audio/ambience/graph.ts#callChain
  - client/src/game/audio/ambience/scapes.ts#SCAPES
  - client/src/game/audio/ambience/breachScapes.ts#BREACH_SCAPES
  - client/src/game/audio/ambience/breachScapes.ts#GATE_SCAPE
  - client/src/game/audio/ambience/breachHeard.ts#BREACH_HEARD
  - client/src/game/audio/ambience/law.ts#ambienceOf
  - client/src/game/audio/ambience/law.ts#gapAfter
  - client/src/game/audio/ambience/law.ts#gustOf
  - client/src/game/audio/ambience/places.ts#placeCall
  - client/src/game/audio/ambience/recordings.ts#BED_RECORDINGS
  - client/src/game/audio/ambience/recordings.ts#CALL_RECORDINGS
  - client/src/game/audio/place.ts#placeOf
  - client/src/game/reels/reelScapes.ts#REEL_SCAPES
  - client/src/game/reels/reelSoundPlan.ts#plateLevelAt
---
# Ambience

What the world sounds like where the player is: the open sea, Saltmere's social space and its port, an explore hub's
town ([[Explore Hubs]]), each of the nine islands by its climate, and a Breach ([[Breaches]],
[[The Drowned Vale Has Its Own Music and Ambience From Freesound]]): each space of its run, and its gate's hollow in
Underbough. Each is its own: beds of wind, water and leaves under it, and the calls of birds, beasts, insects, timbers
and a city's work over it, placed round the listener. It is DFO's soundscape ([[Pick - Soundscape]]), grown to twelve
places ([[Music and Ambience Come From DFO's Synthesiser]]), its every sound a Freesound recording the owner picked
([[Every Sound Comes From Freesound, and the Music Rests Between Pieces]]).

## How it works

- **Where the player is.** Each frame the game tells the ambience where the camera is: on foot in a node, or at sea
  aboard the ship. `placeOf` names the place; each place is one ambience. On foot the listener stands at the
  player's head in either view, or at a tour's or a way's own eye while one holds the view
  ([[Both Views Hear Alike, the Fights Are Louder and the Rain Repeats Less]]); at sea it stands on its deck (on a
  captain's deck the player boarded, at their head there, facing as they look) and everything placed rides with that
  ship. It stands there every frame even with the ambience's volume down, for the fight's and the world's sounds are
  heard from it too. In a dungeon ([[Dungeons]]) none of the open air is heard, not its wind, birds, rain or thunder:
  the island's ambience fades out as behind a veil, and the dungeon's comes in.
- **An explore hub's town** (`hub`) sounds as a bustling villa in woods, not as the port city: the town's hum and
  its crowd by day over leaves and a breeze, thrushes, finches, wrens, sparrows, a woodpecker and doves in the trees
  round it, branches creaking and leaves gusting, a hammer and a cart somewhere along its lanes by day, crickets in
  the evening and a tawny owl at night; no sea is heard from its dell. `placeOf` marks a social space an explore hub
  (`isExploreHub`) and its ambience is the hub's; its music is the social space's. Every bed and call is one the
  owner picked for another place.
- **A dungeon** ([[Dungeons Sound Like Skyrim's Ruins, and the Fight Music Repeats Less]], `dungeonScapes.ts`) sounds
  as Skyrim's ruins do, in place of music out of a fight: each style its own air (the crypt's still stone, the halls'
  great hall with a cold draught through it, the cells' damp gaol, the sanctum's empty temple, the caverns' cave air
  with water running out of sight, the mines' close rock and settling timbers), the passages' chalk as the caverns
  and their barrow as the crypt; under it the drone and the wind from below; and its own room, the temple's tail the
  longest. Its voices are placed round the listener: drops falling, stones trickling, dust sifting down, rubble far
  off, the rock groaning, chains, timbers, metal and a heavy door far down the halls, rats, steps of no one seen and
  a moan far off. Where the listener stands drives it (`dungeonHeardAt`): the deeper the storey (`deep`, 0.2 at the
  top to 1 five down) the louder the drone and the wind from below and the more often the rubble, the groaning, the
  steps and the moans; in a room of dread (`dread`) whispers, bones stirring and a moan near; a torch burning near
  (`lit`, but in a cold room) its fire. No hour and no weather reach it. The Breach's beds and calls serve where they
  fit; the other thirteen are Freesound's, each the owner's pick on the sound sheet. In the caverns and the mines a
  great space's waterfall ([[Dungeons]], "A great space's sights") is heard by it: the running water's bed standing
  where its water falls nearest the listener, heard whole within 8 m and rising from 45 m out (`falls`).
- **A story mission's dig** ([[Dungeons]], "A story mission's dig"; [[Mission 1 as Claude Builds It]], "The dig") sounds
  as its caverns and its mines do, with the dig's own beds and voices over them, each driven by where the listener
  stands (`dungeonHeardAt`), as ambiences of its own (`dungeon.caverns.dig`, `dungeon.mines.dig`) so no other dungeon
  lays, fetches or loops their recordings: the wind round the mouth's split stone (`mouth`, from the
  way in to nothing 45 m in); the run of water deeper down (`tithe` by `deep`); the props' timbers creaking; the picks
  of the next post's diggers, iron on rock (the smith's anvil heard low, and metal far off), called at its room's middle
  a step or two about (the `picks` spot), heard within 55 m until the listener comes into that room or a fight is on
  (`picks`), so they are heard ahead before the diggers are seen and stop as the fight begins; a post its company has
  cleared, as the player's story keeps the fights cleared (`clearedFights`; in a house's mission, the house's quest,
  `laneOfRun`), is heard no more that trip, though the
  listener never came into it; and, near the dig, the hum from the pit standing at it through its panner (the Spire's
  crystal hum, heard whole within 6 m) with the low drone under it, rising from 40 m out to its whole at the pit
  (`hum`), ice ringing and cracking in the cold there, and all of it quiet once the boss has fallen (the portal home
  open). Its level stays its style's: none of its beds is steady. Every sound is one the owner picked already: new
  recordings of picks on rock or of the dig's hum would want the owner's picks on the sound sheet.
- **A Breach's run.** Underground too, but heard as its own: the space under the listener (its plan's `spaceAt`) is
  the place, so walking from one into the next crossfades as places do; between spaces the last stays. Every space
  has the cave's air and a low drone under its own bed, voices of the rock and the water placed round the listener
  by their height (the run has no land to read), and its own room. No hour and no weather reach it: every rate is the
  same at every hour, and no rain, wind, thunder or birds. The Breach's view tells the ambience its plan each frame
  (`BREACH_HEARD`).
- **A Breach's gate.** Within 60 m of the Sunken Gate (as near as its banner stands first) the hollow's air stands at
  the gate over the zone's own, fading in and out as a place does; while the listener's company holds the Waking the
  Spire's hum stands at the Spire, its gain the Spire's fill, so it rises as the Spire fills.
- **The story.** While the [[Prologue]] plays, its beats at sea and on the wreck are heard as the open sea round the
  Brig or the wreck, and its shore at dawn as Saltmere's coast, under the sky the story tells ([[Sky]]): its rain,
  its wind and the thunder of its strikes. The story's own beds keep only the fire, the deep and its moments.
- **A reel's plates** ([[Cinema]], "Story pictures"; `reelScapes.ts`). Each picture has a soundscape of its own under
  its music, beds held under the plate and calls over them, each placed left or right (a call drawn anew within its
  span each time): the chart a still room's air, the town's murmur through a window, a halyard knocking out there and
  old timbers settling; the harbour water at the
  quay, the rigging and its blocks, a halyard, ropes, gulls, a bell, the crowd far off; the burning port its roar,
  timbers giving way, stones falling, a far bell, the swell below; the changed ruin a cold wind down the street falling
  to a hush, a low drone and the crystal's hum growing under it, the crystal ringing faintly, a crow before the hush;
  Saltmere's chart, no one at it, the room's air, a breeze outside, a gull far off and timbers settling; the Grey Tithe
  the fog's wind, the swell, hulls creaking all round, a slap, one bell and no voice; the ledger, its pen laid down,
  the room's air, the wind outside, timbers settling and dust sifting down; the two ports the desert's sand on the
  left, snow, ice cracking and singing and a cold sea on the right; Overlook the surf and the swell at night, the
  beacon's fire high and far, a ship's bell twice as it comes in; Thule's orders the mine's air and the pit's low hum
  growing, water dripping, dust falling now and then. Every sound is a recording the owner picked for the world, the
  sea, the story or a Breach (the room's air the drowned chapel's, the hum the Spire's), never one synthesised
  ([[Every Sound Comes From Freesound, and the Music Rests Between Pieces]]); a sound with no pick (a candle, paper,
  dividers, coins, oars, a far call) is left out until the owner picks one. A bed is levelled to 0.1 over its
  whole and a call to 0.063 over its loudest 0.4 s, then set by its gain at 0.2 (a bed) or 0.25 (a call) of that,
  all under a soft ceiling at -18 dBFS (`SCAPE_LIMIT_DB`), so a pop a bed's recording holds (the burning wreck's
  crackle, turned up with the bed) stands no louder than a call:
  a bed of steady noise (wind, a room's air, a town's murmur, the swell, blown sand) set 10 dB further down
  (`HISS`), the owner having heard it as a constant hiss over the music: each plate's beds sum to -33 dBFS at most at
  the full world volume, a plate of steady noise alone some -45. Every bed, and every call of noise (a gust of sand,
  timbers crashing, rubble or dust falling), is cut above 3.5 kHz by a gentle lowpass (`BED_TOP_HZ`), so its body
  stays and its hiss is gone; the other calls (a bell, a gull, ice, the crystal) keep their whole range. Measured as the
  player hears it, the sounds above 6 kHz fell 15 to 40 dB with it, and none of what is left there is noise-like. Each
  plate's sounds come in at equal power as it bleeds in and go as it bleeds away, the first rising out of the black
  before its plate does, the last falling with the music into the black; they fall 8 dB under each of the teller's
  lines. While a reel plays the world's own ambience is drawn back to 0.15, and comes back as the view does.
- **Beds.** A recording played over and over, 14 to 30 s at a time from a point drawn anew, each play fading into
  the next over 4 s at equal power, begun half a second before its fade so a late tick never cuts the last mid-fade;
  a short one (the rain's patter, Saltmere's gutters) is never heard coming round from the same start, and one its
  stretch would hear whole begins at a point drawn anew and plays to its end. One shorter than 8 s loops on itself
  instead, so no copies of it overlap. A long recording comes a megabyte at a time, its last part the file's last
  whole megabyte, so no short tail is ever a bed's play on its own, looped. The prologue's recorded beds begin each
  play anew too. A bed is wide
  about the ear or stands at a point through a panner: the nearest shore, the harbour, the nearest river within 400 m,
  or a city's streets; where there is no such place near, it is silent. Each breathes on slow waves that never come
  round within an hour. Wind, grass and leaves gust: a gust swells them, wandering without a beat.
- **Calls.** Each voice has a rate a minute by the time of day, a wandering mood (0.4 to 1.6 times its rate, over
  minutes), and gaps drawn at random, never under a quarter of the mean. Its recording sounds once a bout, and the
  bout's length passes before the next: a cuckoo's run, an anvil's blows.
- **Where calls sound.** Each call is placed at a spot of its kind: in the trees, on the ground, high overhead, on the
  highest ground near, at the shore, over the water, at the harbour, in the city, on the plaza's ledges, at the smith,
  in the hull or the rigging, or at the ear. Where there is no such spot near, it is not called. A call is heard
  through its own panner (by the ear's shape, HRTF, within 60 m; panned beyond), darkened by the air with distance,
  and sent to the place's room, more of it the farther it is. At most 20 sound at once; thunder is counted apart
  (below). A thunder coming while another still rolls begins 1 to 5 s into its recording, so copies of the one roll
  never line up and phase; one alone is heard whole. A bed's play strays 4% in speed either way, as well as beginning
  anew, so one recording's rain is never the same take come round.
- **Rooms.** Each place answers in its own way: a forest's long, soft tail; a valley's echoes; the plaza's walls; the
  open steppe's short, dry air. Each room's reverberation is made once a sample rate and kept, so a place coming
  back (a doorway in a Breach's run) costs nothing.
- **The sea.** The swell rises and falls on three long waves. The wash past its hull grows with its way: none hove
  to, more at each step of its pace. Its timbers, ropes, canvas and blocks are heard fully on its deck and at
  its helm, and a little off from the raised view. Gulls call only within 3 km of a coast.
- **Saltmere.** From the plaza: the townsfolk's steps where they walk, pigeons and sparrows, the Smith's anvil in
  the arcade, a market crowd and carts and hammers in the city below, and the harbour: water lapping, moored ships
  creaking, halyards, a bell, gulls, the surf along the coast.
- **The islands.** Each climate has its own beds and voices (the table below). Surf and gulls come only near a
  coast, a river's water only near a river.
- **Time of day.** Every rate and bed is set for dawn, day, dusk and night, and the sky's sun says which it is
  ([[Sky]]): dawn while it stands within a few degrees of the horizon rising in the east, dusk as it sets in the west,
  day above, night below. The phases turn smoothly with the sun, so the dawn chorus, the crickets at dusk and every
  night voice come and go in cross-fades. On foot in Saltmere by night the crowd and the work fall quiet; the harbour
  keeps on.
- **Wind.** The weather's wind ([[Weather]]) scales every gusty bed (wind, grass, leaves, rigging) and every gust's
  call: near silent in a calm, whole at the usual 6 m/s, up to 2.5 times in a gale, its gusts deeper the wilder they
  blow.
- **Rain, snow and sand.** Rain is beds of its own: a hiss of many drops all round and a patter near, both louder the
  harder it falls; in Saltmere its gutters drip, and at sea it drums on its canvas and planks. Snow makes
  no sound of its own but softens every other bed. A sandstorm hisses over the desert and the steppe. Rain or snow
  sends the day's birds and insects to shelter, the recorded parrots and heron with them: in a downpour by day most
  fall silent, while by night the rain silences none.
- **Thunder.** Each strike the sky reports within 25 km thunders once, arriving after its distance at 343 m/s, from
  the way it lies. A ground strike near (under 3 km at full power) cracks and rips; any other rolls, long and low. Its
  level and its top fall with distance. Thunder is the same in every place, its near crack well over the beds (about
  -15 LUFS at its loudest) and never past 0.6 of full scale. At most six rolls sound at once, apart from the calls, so
  a storm never crowds out the birds, the hull and the steps; a near crack always comes through.
- **Steps on its deck.** Walking the Sloop's deck, each stride is a step on wooden planks.
- **Crossfades.** A new place fades in over 4 s as the last fades out, at equal power. Behind a loading veil the
  game shows no place, so the ambience fades to nothing and comes back with the next place. A hidden page fades out.
- **Recordings.** Every bed and every call of every place is the owner's pick on the sound sheet
  ([[Sounds Come From Freesound, Judged on a Test Sheet]]), named by `BED_RECORDINGS` and `CALL_RECORDINGS`
  (`recordings.ts`), a place naming its own where it differs (the sea's wind and rain, the swamp's still water); the
  sea's ([[The Sea's Sounds Come From Freesound]]), Saltmere's gutters and both thunders
  ([[The Weather's Gutters and Thunder Come From Freesound]]) among them; a Breach's are its own `amb.breach.*` (and
  the Spire's hum, `breach.spire.fill`), kept apart in `breachScapes.ts`. Each is silent until its recording has come.
- **Searching again.** The `freesound` workflow's `only` input searches only the cues whose names begin with the
  words given, and reads only their picks; `tools/freesound/publish.py` keeps every other cue's sound as published
  while its picks in the list stand unchanged. A search asked again starts from the owner's own words (the cue's first
  query, or the words they gave), with several phrasings run side by side.
- **The sea fight** plays no sounds of the open sea's room: it is heard in its ships' own ([[Naval Combat]], "How it
  looks"; [[The Sea Fight Is Heard Once, in Its Ships' Sounds]]).
- **Levels.** A bed is levelled to 0.1 RMS over its whole length (the deck's timbers, the canopy's drips, the patter,
  the gutters and the rain on the deck a little softer); a thunder to a set loudness over its loudest 0.4 s, its peaks
  never past 0.6 of full scale; a call by the recordings' own levelling ([[Interface]]).
- **Volume.** Everything plays through the Ambience volume in Settings, under the music's duck ([[Interface]]).
  Each place is levelled to about -30 LUFS at the first volume. A Breach's spaces are set by their beds' gains to
  stand as loud as Saltmere's downs (`bedLoudness`), every bed being levelled alike; they are measured once their
  recordings come.

| Place | Beds | Voices by day | Voices by night |
|---|---|---|---|
| Sea | Swell, wash, wind, rigging, timbers | Hull creaks and slaps, ropes, canvas, blocks, bow seas, gulls near a coast | The same, no gulls |
| Saltmere | City hum, wind, harbour lapping, surf, market crowd, rigging | Steps, pigeons, sparrows, anvil, carts, hammers, ships, halyards, bell, gulls | Crickets, an owl, the harbour |
| Temperate coast | Wind, grass, crickets at dusk | Lark, warblers, finches, thrush, curlew, buzzard, cuckoo | Tawny and deep owls, nightjar |
| Highland | Moaning wind, whistling gusts, grass | Gusts and whistles on the ridges, stone falls, ravens, buzzard, curlew, lark | Wolves on the ridges, an owl |
| Woodland | Leaves, wind, crickets at dusk | Warbler, thrush, finch, wren, chiffchaff, woodpecker, cuckoo, dove, crow, boughs, twigs | Tawny owls, deep owl, a far wolf |
| Desert | Blown sand, dry wind, rock whistles | Sand gusts, rock whistles, stone falls, hawk, raven, flies | Jackals, crickets, an owl |
| Savanna | Grass, wind, cicadas, crickets | Weavers, doves, fluting birds, hawk, cicadas, flies | Jackals, nightjar, owl, a lion |
| Rainforest | Canopy drips, cicadas, crickets, frogs, leaves | Fluting birds, warblers, drips, cicadas, mosquitoes, woodpecker, parrots | Tree frogs, frogs, owl |
| Steppe | Wide wind, grass, crickets at dusk | Larks, marmots, buzzard, gusts, raven | Wolves, crickets |
| Swamp | Marsh drone, frog chorus, still water | Gas bubbles, frogs, bullfrogs, mosquitoes, flies, a fish, reed warbler, raven, a heron | The full frog chorus, peepers, owl |
| Tundra | Gale, whistling gusts, blown snow | Gusts, rock whistles, ice groaning, cracking and singing, ravens, a far wolf | Wolves, an owl |
| A Breach's gate | The hollow's air at the gate; the Spire's hum as it fills, for its company | None of its own: the zone's | The same |
| The Descent | The mill race, the cave's air, the drone; a stone channel's echoes | Drips, stones, creaks, far whispers, the rock's groan | The same at every hour |
| The Mending | The drowned green's still water, the cave, the drone; a cavern | Bubbles, drips, the crystal's ring, whispers, the rock's groan | The same |
| The Choir | The drowned chapel's air, the drone, the cave; a long stone tail | A far bell, whispers, the crystal, drips, creaks | The same |
| The Unlit Ways | A cold wind down the streets, the drone, the cave; the streets' echoes | A far bell, chains, creaks, stones, whispers | The same |
| The Broken Stair | The dark's wind from below, the drone, the cave | Stones falling, the rock's groan, chains, the crystal, whispers | The same |
| The Steward's court | The dark's wind from below, a deeper drone, the cave; its open dark | Chains, the rock's groan, whispers, a far bell, the crystal, stones | The same |
| The Two Shores' hall | A great hall's air, the rifts' roar, the drone, the cave | The crystal, chains, drips, whispers, creaks | The same |
| A shore through a rift | Its roar, the cave, the drone | Drips, bubbles, stones, whispers, the crystal, the rock's groan | The same |

## Limits

- Ridges, trees and hollows are read off the land's 1 km cells, so on flat ground a wolf's ridge is any far point.
- Thunder rolls from one point on its bearing; a long bolt's parts do not each come from their own place.
- Townsfolk step only through Saltmere's plaza.
- A Breach's spaces and gate are levelled by their beds' gains, not yet by measuring their recordings: none is picked.
- A reel's sounds are heard only on films of the reel (`tools/reelFilm.mjs`), never yet in a running game; their
  levels are measured as they play together on those films. A candle, paper, coins, dividers, oars and a far call over
  the dunes have no pick yet, so the plates that would have them are without them.
