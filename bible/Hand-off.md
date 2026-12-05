---
type: handoff
---
# Hand-off

Where the work stands now, for the next session. Each session rewrites this note at its end: a merged pull request
leaves it, its questions for the owner going to [[Open Questions]] and its work left to Next. How each part works is
in its system note ([[Systems]]); history stays in git and the pull requests.

## Open pull requests

- #159 The rooms' worker tests wait for what they check, not for the clock
- #253 Record No Shores (Mobile): rebuilt in Rust, beside the browser game
- #277 The game's copy on GitHub Pages starts again at webdev689.github.io: the bucket answers it and a sign-in comes
  back to it
- #292 Hand-off: #285 merged and deployed
- Draft #93 The toolkit's first review: workers start on a free disk and a tested claude-mem; pictures never share a
  port or a dev server
- Draft #114 The gear message carries the pledge once
- Draft #345 Reddit setup: AutoModerator's rules are written one at a time when Reddit refuses the page
- #352 The sea, the islands and fishing (paused): the owner's listings of 1 December
- #355 Hand-off: #353 merged and deployed; the nightly's Rust sweep fails on main since #351
- #358 Mission 1 goes deeper, and mission 2 takes the player to Tollhaven
- #367 Hand-off: #335 merged
- #368 Every dungeon gains vast climbs and crossings, hand-built rooms, sights and collapses
- #369 Underbough and Explore's forest: the first explore hub with its houses and the Breach's gate, life skills,
  fishing and blocks without end
- #373 Hand-off: #370 merged and deployed
- #376 Hand-off: the open hand-offs folded in and the line cap's list as it stands
- #390 Hand-off: #389 merged and deployed

## Built

All on `main` and deployed: a merge deploys the page, the site, the rooms and the bot, updates the Reddit app, and
releases the desktop app when its code changed ([[The Rooms Deploy When Their Code Changes]],
[[The Discord Bot Deploys on Each Merge]], [[The Reddit App Updates on Each Merge]],
[[The Desktop App Releases With Each Merge That Changes It]]).

- **The scaffold**: the client on WebGPU, the Rust repo checks, CI, this vault, the [[Pick List]] and [[Decisions]],
  the [[Toolkit]]; the [[World Map]] with the owner's nine continents, and the [[World Editor]].
- **The land and sky**: [[Land]], [[Water]], [[Nature]], [[Flora]], [[Meadow]], [[Procedural Textures]], [[Weather]]
  and the [[Sky]].
- **The player**: the [[Sprite Forge]]'s figures, [[Movement]] in the `movement` crate, [[First Person]], every
  control rebound and the pad played as Destiny's ([[Player]]), the [[Test Ground]].
- **The server**: rooms on Cloudflare Durable Objects, messages in FlatBuffers, prediction in the browser, the server
  the authority over arrivals, sailing and rooms ([[Server]], [[Servers on Cloudflare]]); [[Accounts]] on D1 with four
  characters each.
- **The world**: three living port cities and six ruins overtaken by the Lattice, Overlook's hub, nodes walked a
  section at a time, the [[Overworld]] ([[Cities]], [[Reach]], [[Layouts]], [[Modules]], [[Islands]], [[Held Map]]).
- **The fight**: [[Combat]] with Grace ([[Stamina and Poise Become Grace, After Sekiro's Posture]]), [[Foes]],
  [[Enemies]] (the Grey Tithe and the [[Lattice]], territories and arrivals by airship and crown), [[Navmesh]],
  [[Arts]], [[Factions]], [[Revives]].
- **Gear**: [[Gear]], Vestiges and [[Item Pictures]], house pieces dropping in the world and its dungeons, the
  keepers' screens after Destiny 2's, the [[Shipyard]], [[Guilds]] and [[Outposts]]; the dyes gone through one by one,
  four of them moving (#317).
- **The sea**: [[Sailing]], [[Naval Combat]], [[Hulls]], [[Ship Power]], [[Crew]].
- **Story and activities**: the [[Prologue]], [[Quests]] with the houses' roads, the welcome's gifts, the hordes,
  the riding escort and the riding and sailing lessons, [[Dungeons]], [[Breaches]] (the
  Drowned Vale), the [[Passages]], [[Activities]], [[Public Events]], [[Lore]]; the story's first mission, Under the
  Downs, held for the Test Room until the owner ships it live (#316).
- **Sound**: [[Music]] and [[Ambience]], every recording the owner's Freesound pick but four synthesised ones; the
  Breach's music on the game's own instruments.
- **The interface**: [[Interface]], drawn without HTML; the game in a worker of its own ([[Game]]); the Compendium
  after Destiny 2's Collections and Triumphs, [[Titles]] and the emblems redrawn (#300); each island tile its kind's
  emblem on engraved rings, and leaving a place on an island back to its tiles (#304).
- **Outside the game**: the [[Website]] at noshores.online, the [[Discord Bot]] and the server it lays out, the
  [[Desktop App]].


## Not yet seen, heard or played

Sessions test offline and picture headless. Headless Chromium can lose the game's WebGPU device when other jobs share
the cores, and SwiftShader is too slow to show the world, so these wait on a real GPU, an ear or a hand. Nothing is
yet played by hand or with other players in a deployed room.

- **The vast dungeons (#368)**: tested offline and pictured headless only (about 170 pictures of seven dungeons' great
  spaces, chambers, collapses, rubble, murals, relics and seal arenas). Unplayed: the leaps, climbs and moving slab by
  hand, a Crossing opened by a company in a live room, a collapse's crush and sound, a waterfall heard, and the CC0
  pack's look on a real GPU.
- **The Tenets revisited (#389)**: merged and deployed; tested offline. Unplayed: Arc Lash held on `G` and on a phone's
  button, its cone turning with the look; a Hasted swing, draw and reload felt in play; the reworked looks of Arc Lash,
  the Dawnflare and Dusk Daggers on a real GPU (seen only in headless pictures on the Test Ground); the owner's two Dusk
  Daggers picks, published to R2, not yet heard in play (the sound host refused this machine).

- **Crouch removed (#374)**: deployed, tested offline only. Unplayed: C and the pad's B held letting go of a ledge and a
  wall in a real browser, the phone's Let go, and a key once rebound to the crouch letting go after a reload. A page
  loaded before the merge reads the old numbers until it reloads (unchecked how it shows).
- **The life skills' sounds (#380, in #369)**: tested offline only; no pick yet heard in play, their levels against the
  fight's and the ambience's, the reel's three seconds over a short haul, nor another player's work heard in a room.
- **The grown towns (#335)**: pictured headless at noon only (Overlook from the sea, from above, a street, a market,
  its inland gate near and far). Left for a real GPU and a hand: walking in through a gate, a hamlet's stepped streets,
  the dense middle's frontage from the street, a snowed roof. Unchecked: whether a deep footing reads darker near than
  its far mass between 208 and 260 m, where the near tier's footing grime meets the masses.
- **The roaming Animas** (#348): pictured headless on the Test Ground with the forge's published moves, in third and
  first person (91 pictures over the AAA pass; eight pairs on its before-and-after page). Left for a real GPU, an ear
  and a hand: the five sounds the owner picked heard in play, the player's own orbs and crack on a 100 to 150 ms link,
  the hover over stairs and slopes, and the glows' light.
- **The mouse after a screen (#357)**: played by hand in a real browser and the desktop app, each screen left (a window
  or the chat shut, the held map and the dungeon's lowered, a respawn, an arrival) with the mouse looking round at once;
  a lock the browser refuses (a window shut with Escape a while after a press, a first arrival) hiding the pointer,
  the mouse still turning the view, until the next key or press of a mouse button (the right among them); that hidden
  pointer reaching the screen's edge or leaving a windowed page; Firefox. Pictured headless only, with Chrome's refusal
  stubbed in.
- **The patrol zone's drawing (#353)**: pictured headless, old build beside new: the signposts' boards wear their
  picture once, the well house's roof and the gate's bar show their undersides from below, the cliff at the landing
  keeps level strata. The Downs drawn whole as the veil lifts on a first visit is timed offline only (the old build's
  veil lifted with "city not ready", its 773 meshes taking 65 s here); the land holding still while walking, and the
  layouts' pieces standing whole to 1.4 km, wait on a real GPU. The clouds' shadows still drift over the mountainsides,
  as they are meant to.
- **The Downs' design pass toward Destiny 2's EDZ (#353)**: pictured headless under a clear sky, old build beside new,
  at noon at sixteen of its places and from above at three, and at nightfall at six; the grade's first colours took the
  grass lime (its saturation 0.45 to 0.6 and over), so it was muted and pictured again at six (0.45 to 0.57). In the old
  build Grey Point's tower and poles cast toward the eye while lit from the front (unchecked). Not seen on a real GPU:
  the haze and the grade over a whole view, the strata fading out with distance as the eye walks (no crawl), the
  buildings' weathering and the far props' shadows at 1.4 km, and the leaves lit through toward the sun.
- **The intro (#347)**: the sea of cloud under first light and the black held over Saltmere until its town stands,
  the logo over it, on a real GPU and a first load (pictured headless only: the skip's title over the built town, the
  cloud at 3.2 s); the white held a second more and the glide lifting from black where a slow load reaches the cloud's
  end first, never pictured.
- **Grace** (#332): low health's grey at the view's edges and the death screen's drain in a real frame, in a dungeon
  and a run as on the land (the scene's own pass: uiShot does not draw it, and no QA hook sets the player's health for
  webgpu-shot); Grace Felled's words striking in on a phone, which may run past a view under about 480 px for 0.12 s;
  the heartbeat, the toll, and Grace Felled's crack and blow by ear; Grace played by hand, its balance above all: foes
  now swing whatever their Grace, so a player who turtles is felled, while the dev page's bots and the door test's
  scripted pair, their swords' Craft reaching further, win Marrow's heroic raid.
- **The helm's half sail** (#314): the sails standing half raised, and the step's line on the ship's plate, in a sea
  fight and the World Editor.
- **Timed on a real GPU**: the game in and out of its worker; the hub with some 125 figures; the wreck with every
  fire; the light layer of the attack visuals; ships and marks under the lamps; the meadow (some 180,000 tufts on open
  grass); the curved wake; the loading screen; everything the performance pass changed ([[Game]], "Limits").
- **Seen on a real GPU**: Overlook's walks where they meet and the paving's seams beside the plaza, and a ship's
  stern on the water, the Frigate's under way (pictured headless only, #227).
- **The windows' unfold and fold** ([[Windows Unfold and Fold as DFO's Do]]): seen on a real GPU, each window opened
  and shut, the brightness at the seam and the afterimage over what opens under it; pictured headless only (the menu).
- **#232's**: the held map at sea on a real GPU (its frame time with a voyage inked, the route's tiles, the arrow's
  repaint leaving no trace); a ship's flag flying on a settled rig and coming down its mast when struck; the far
  shadow map with traffic offshore; the bot panel's sign-in in a real browser with its new cookie.
- **Heard**: the music, the ambience, the world's, sea's and menu's sounds and their levels; the prologue's music and
  voices; the seams between a long recording's chunks; whether a browser drops an MP3's 25 to 40 ms of padding, as
  ffmpeg does, so each hoofbeat plays to its cut.
- **#279's**: heard, a dungeon of each style at each depth, in a room of dread and by a torch, with the owner's
  thirteen Freesound picks; each family's second fight tune; the fight music's rests and its fade-in on arriving among
  foes; the fights' new level under the World bus's limiter, and the steps at their third-person level in first person;
  the rain's patter and Saltmere's gutters in their stretches.
- **#302's**: heard in the Downs, away from a public event, no fight-music ending, pickup sound or ticking rustle; on
  its ground the countdown's tick and its stings; a Breach's own instruments, now made on the page (traced, not heard).
- **Played by hand**: the prologue in one run; an hour's day; a ranged weapon's fight on foot; the travel's fade
  from the helm; a hostile ship coming out 1 km off at the helm (#235); a clash of a Tithe ship and a merchant, joined;
  the welcome's tour with its 400 Aurem and a starter piece bought; the key strip, the leave held and a real pad's View
  held; the hit fixes; the Passages (every deal, a dive's way across zones, a public round, the held map's public way,
  the sea's new ranks and salvage, the week's Abyss Dungeon run again); the escort on its horse and the hulk at sea.
- **Live, once deployed**: a dungeon of each style; the Journal and the board (a bounty taken, counted and turned in,
  a sea bounty at sea); an arrival of each kind; a Vestige left lying and taken from the Postmaster; the accounts'
  migration of each character's room; a lore chapter found; two players reviving; the heroic raid with players; the live
  flow into a Test Room and its Discord role check; a sea fight in the deployed rooms.
- **Seen**: two players seeing each other's dyes, horses, faction gear and Veiled figure; the held map's dots for
  other players, the held map on an island, or a fall while it is up; the sun through a building's panes; a blow on a
  shield; a faction set worn; the crown's crack and break; the forge's figures on the character screen; a ruin up
  close and its wrecks from the sea; the sea fight's burst ring; healing charges in a company; the crosshair in a fight
  and the weapon rows; the walking blows frame by frame; the display beside the owner's two pictures (#68); a ware
  bought at the Quartermaster's and a Vestige opened at the Reader's; the water's order at a coast; the travel's hover
  and prompt on the pad; a road walked end to end; the plants' sway in a high wind; the Drowned Vale's light, tuned on
  SwiftShader pictures; a keeper's lit mark beating.
- **Not yet tried live**: the chat; the Reddit app on the subreddit (main's CI uploads and installs it; whether Reddit
  fetches the welcome post's picture is unchecked); the accounts' password hashing on Cloudflare's Free plan; the
  Lattice's figures' night shading and glow and the seal's wave, never looked at in the game.
- **The desktop app**: a Windows or Mac installer run, an update installed, a Discord sign-in in its window, the
  AppImage on Ubuntu 23.10 or later.
- **The sea fight's DFO aim and four batteries (#361)**, tested offline and never played: the eye easing out over
  each battery and the ribbons, rings and posts on a real GPU; the bow guns, a broadside and a fire barrel fired by
  hand, a barrel drifting onto a ship and its fire; captains firing their bow guns and rolling barrels; the bar's
  bow and stern cells and the wheel's load; the helm lesson's hulk laid alongside at the gunnery step, sunk, and laid
  again after sailing off; the prologue's ambush and every other fight beginning within 250 m.
- **Each load's look and the sea fight's sounds (#370)**, tested offline and never pictured or heard: grapeshot's ring
  opening, chain shot tumbling and heated shot's glow and trail at a fight's distances on a real GPU, and each load's
  muzzle, splash and hit; heard by ear, each fight sound once, the far roll of two ships firing together, a boarded
  deck's fight on foot placed where it happens and the sea heard from the boarder's head there, the fight heard from
  the ship in the raised view, and the prologue's sea fight three times as loud in the ships' sounds.
- **From the merged pull requests**, each tested offline only (its pull request says what was built and checked):
  - #318, wildlife: a pack crossing a player's path on patrol, a pack replaced unseen, a dungeon's pack room, a Major
    scorpion's sting knocking a player down, the animals' sounds in the game.
  - #301: a city's stall, banner and lamp, a dungeon's pots and a mission's cracked wall, never pictured (Overlook's
    hub never draws whole headless).
  - #311: the unique furniture on a real GPU and in a deployed room.
  - #321 and #333, the Atherics: the worm in its den; Widow's Walk's fires, the Reeve and the lamp since it was raised;
    Saltfang's bore since its last change (a darker far end, a rounder outline).
  - #316, Mission 1: Kerra's call, the introduction's ink and wash and its choir, the way down and its guards, the
    Tithe's dig, Hask's phases, Thule's orders, the Test Room's three walks.
  - #358, Mission 1 deeper: the five storeys' way walked end to end, each post's later stages coming up the way and
    their barks, the Tithe's talk overheard before each post, the Reeve last at the fourth, the new dig's look round
    its pit (a dead end, its portal on the west wall); tested offline only.
  - #358, Mission 2: Tollhaven's harbour on a real GPU (its mole and fort, the dredged water, its decks over the
    ground), Kerra's word on the next visit to Overlook, the way over the Downs, the four fights at the harbour's
    places, the porter followed with his crate (and seen, his alarm), Calder's duel on the quay and his run for the
    ship, the Tithe's ships and the frigate's turn out to sea, Kerra at the helm, the way out back aboard, the Test
    Room's two Tollhaven entries; tested offline only, and the land run's test copy on the server unchecked.
  - #319: the dialogue, lore and flavour read in the game, the Compendium and on a hover card.
  - #306: a pickup refused through a wall, the Tithe Barns' points in the gatehouse, the ride finished on foot, the
    wreck's notices, the shot step, the knots, smoke rising up the hub's walls, the wall lights' drawn flames, a
    Frigate's dark lower ports beside gilt guns, the beasts' shades and the new hair colours in the storm.
  - #308: the glass over every unmarked use, a horse standing and galloping in, the whistle's two notes, E from the
    saddle, the forge's `whistle`.
  - #304, the island's emblem tiles; #282, the maps' legends; #221, the sea map, travel and locked seas; #254 and
    #267, the sea's polish; #251, the drops on the ground; #281, the dungeon's map raised on the held parchment (its
    art is on R2, so no picture yet).
  - #300: the Compendium's weapon and armour tiles with the forge's renders (headless shows the kinds' drawn glyphs),
    Forged in the Vale's embers, the scenes on the darkest banners, a title over another player's head and at character
    select, an island's or a playlist's emblem dropping in play, and the triumphs counting from real fights.
  - #297: the rank-up notices and the XP bar on a real GPU and by ear.
  - #278: the Breach's sky on a real GPU, and its frame cost (the probe cannot reach a run); the Breach's music by ear.
  - #295: the flag flying on a struck ship and coming down when cut (for a page that joins later too), the hold at the
    mast, the captain climbing up at each hull's companionway, the crew who give up, the deck's goal line. No headless
    plan reaches a struck ship at sea.
  - #268 and #280: the cloaks and the guns at a sprint in the game (seen only in offline renders and the Test Ground
    headless).
  - #234: all of it, the sign-in limit's Cloudflare binding and a run's storage alarm among it.
  - #256: the outline's fix and other players' glow; the Holdfast, the waves' caps, the trimmed navmesh and foes placed
    clear of solids, played.
  - #265, the Saltgrass Downs in a running game: the great wall's canyon between the Old Beacon and the Saltbreaker
    Hulks; the ways up to Moorhold climbing their last stretch at 0.25; the Tithe Barns' corner turret; the landing
    zones' fires and fade, and a fast travel in a deployed room; the patrols on the roads, the six entrances beside the
    ways (#285), a camp standing again round a player; a patrol task, keyboard fast travel and a fire's new place.
  - #272: the boss ring played by hand, on a real GPU and in a deployed room.
  - #236: the interface at 2x and above.
  - #274: the bounty's poster at 24 px, the lamp and the banner at 16 by 24 in the feed's 44 px well; thirty places on
    the Materials shelf at small views.
  - #229 and #266, the dungeons on a real GPU and by hand: storeys, flights, galleries and light by storey, the
    third-person camera on a flight, the 3D map's ink and its frame cost, the published stair and balustrade pieces, a
    walk through a three-storey dungeon and its vault; five storeys, warrens, the ring, T, round and diamond rooms, the
    dread, the gilt rite in each seal's room, the entrance facades, the region dungeons' tiles and cards with their
    skulls.
  - #216: docking and undocking, parked ships ashore and at sea, the tiles and their icons, the console, the
    Playlist's crests.
  - #228, #233 and #241, the lights on a real GPU: at sea, in the city, under ground and on land. Never pictured: a
    dungeon with many torches, a ship's lantern. Unmeasured: a night sea fight's frame (the probe dies on the battle
    beat) and the fires' GPU cost.
  - #283: the game in a big fight on a real GPU, the rooms as WebAssembly and deployed, and the second commit's own
    timing.
  - #317: the four moving dyes on a figure in the world, another player, first person and the faction capes; the
    Lamplighters' cloth in the cities; a dye dropping in play; the rank 2 Vestige arriving and opening Legendary.
  - #325 and #328: the braids, the standing cloaks and the Lattice's suit in every move, in the game.
- **Unchecked**: whether the Escape that frees a locked mouse also reaches the game; whether the faction blades'
  first-person frames pair with the published hands; the pistolet's and the thunderlock's first-person pictures (a
  404 at the Test Ground: missing on R2, or slow); whether #70's dead code is cleared; a public event's chest
  (`public/chest.rs`) and a grant (`grants.rs`) still go through `pick_up`, which hauls a Vestige where the player
  stands in a passage zone; a Vein's nodes under ground, never pictured; whether the wreck scene's sunk Sloop still
  wears the pirates' colours; rock between the Maw ring test's sample points; how many territories the Saltgrass
  Downs holds over its 14 areas; whether a real tab's close always stores the closing save (a closing test page did);
  whether a Downs public event's ground overlaps the garrison's mesh; a public event's props in a server's room
  (pictured only on a page playing alone). Unmeasured: the woods' cost on a real GPU (measured on SwiftShader alone),
  the navmesh's bake on demand as WebAssembly, and the foot camera's reach into a passage module's mesh.

## Waiting on the owner

The owner's decisions are in [[Open Questions]]. These are the owner's to do:

- **Underbough (#365, closed into #369 at the owner's word)**: judge the town, its open Pathway Gate, the forest ride
  and a villa home's open stair with a rail from their pictures (the pull request links the gallery), then say yes or no
  to the merge. Four audits are done; the pull request lists each finding, its test and what it leaves, and when to
  merge (no one in a home or buying one, no company in a Breach run). It carries #372's houses' quests, merged in at the
  owner's word, and all of it merges with #369, the one pull request the owner wants, whose description carries the
  steps before merging. Four questions on Underbough wait in [[Open Questions]] under Explore, and two on the houses'
  quests. One thing in it needs the owner's named yes, as deploys
  do: the rooms deploy even when the accounts' deploy fails after their migration (`rooms.yml`).
- **Life skills and Explore's forest (#369)**: try the four skills and the forest on the Test Ground (its course's
  tree, rock, patch and pond; its panel's levels and its Explore button); read Claude's calls
  ([[Life Skills and Explore as Claude Builds Them]], [[Fishing as Claude Builds It]]); say whether a clean act should
  be judged blow by blow in the room, which today takes the page's word for it (the pull request says what that would
  take); then say yes or no to the merge. It holds all of #365 and merges into main.
- **The vast dungeons (#368)**: the merge waits on the owner's yes. Asked with it: a standing colossus worn as the CC0
  giant, which needs wider parts in the rules; brighter chambers and arenas; and a push to a branch running the
  publishing workflows with the bucket's token (a rule for keys and deploys). Not yet asked: the CC0 authors in the
  credits.
- **The vast dungeons' audit** (branch `ccr-c395a90a-rpg9tc`, #368's head and the audit's commits: its fixes, the
  notes made exact, a flood's shaft of light and waterfall ending on its water), merged into #369 at the owner's word,
  so #369 carries #368. Its questions for the owner: the toppled CC0 giant reads as banded stone barrels,
  squeezed narrow into the stone it lies as; 18 of the 47 model picks and the 3 textures are worn nowhere; a story
  mission's way down and the passages under the ground get no great space; the mirror publishes before the build is
  checked.
- **Making the repository private**, asked and not decided: the repository is public. GitHub Actions is free only for
  public repositories, and a private one's monthly allowance ($12 of compute on Free, $18 on Pro, about 2,000 to 3,000
  minutes) is some half a day of this repository's runs (1,511 runs in the week to 30 November); the GitHub Pages copy
  needs a paid plan once private. Before flipping it: a budget for Actions, or the heavy workflows moved to public
  mirrors as the forge's renders are, and the Pages copy moved or dropped.
- **The life skills' sounds (#380, merged into #369's branch at the owner's word, "Put this in #369")**: every moment
  of the four skills plays the owner's Freesound pick
  ([[The Life Skills Sound Heavy at the Tree, Crisp at the Rock, Soft in the Plants and Quiet at the Water]]); hear
  them on the Test Ground's course. Other players' work is heard, distance based: a blow at a time as their figure
  swings, and their tree's creak and fall and rock breaking as the room tells them (a new ask and two event kinds:
  the room and the page deploy together). It also carries the review's five kit fixes (the rewrap command named,
  `CLAUDE.local.md` ignored, the music measure formatted, the patch notes' title line, the observer hook naming an
  unfinished review).
- **The houses' quests (#372, merged into #369's branch and into #365's)**: read the Claude's calls
  ([[The Houses' Quests as Claude Shapes Them]]: the ten steps, the three stories retold, the nine missions' bosses,
  Elite Dungeons' wardens whose titles fit, the faction leader read as the keeper, the things found on the dead in a
  Tithe-patrolled ruin, the horde a barren block's airship waves) and change any. Its missions' mouth waits on where a
  player chooses at the pathway to embark or to begin the mission ([[Open Questions]], "Explore").
- **No Shores on a phone (#349), live in beta**
  ([[On a Phone the Game Wears a Beta Mark and Says Once That It Is in Its First Stages]]): play it on a real phone,
  upright and sideways, in the browser and added to the home screen (`&phone=1` on a computer shows it;
  `&insets=47,0,34,0` stands in for an iPhone's notch). Never played by hand before its merge: every part is tested
  offline and pictured headless on SwiftShader. Unchecked on a real
  device: the feel of the stick, tap, hold and swipe; the buzz (an iPhone's Safari has no vibration); the safe area's
  insets a real Safari and Chrome report; Battery saver's GPU saving; the full screen and wake lock; Back and the edge
  swipe; a lost GPU's restart; a screen reader hearing a button's name at a touch. The owner's first play, on a Galaxy
  Z Fold 7 unfolded, brought the quest list's fold, the computer's camera and the sea's view following the ship
  ([[On a Phone the Camera Stands as the Computer's, Follows the Ship at Sea, and the Quest List Folds at a Tap]]):
  the camera not yet pictured on the GPU, and a phone's plants' 512 px pictures, chosen for the high camera, unchecked
  under the nearer one.
- **Missions 1 and 2 live**: walk them in the Test Room (mission 1's three entries: the whole mission, the
  introduction alone, the caves; mission 2's two: the whole mission, the harbour), then say whether they ship live;
  the owner chose that mission 2 ships with mission 1. Shipping is `"live": true` in `content/quests/missions.json`
  ([[Mission 1 Plays in the Test Room Before It Ships Live]]). Mission 2's calls are Claude's, each the owner's to
  change ([[Mission 2 as Claude Builds It]]). The Test Room's tester hits far harder than a player
  and never falls, so the mission plays much shorter there; whether its walk should play at a new player's strength
  is asked in [[Open Questions]] (#358).
- **Keys**: rotate the Cloudflare token given in a chat (the Actions secret `CLOUDFLARE_TOKEN`) and the Porkbun key
  posted in an earlier chat (never stored or used).
- **The Discord**: set the application's interactions endpoint to the bot's `/v1/discord/interactions` and its two
  redirects (unchecked whether done); press Build in the panel's Server layout and follow its checklist in #staff,
  first a fuller invite (the bot's first lacks Manage Threads, Mute Members and the two thread permissions). The
  Developer role appears once the layout is built again.
- **The subreddit** ([[Reddit App]]): the owner says the subreddit, the app `noshores-bot`, the secret
  `DEVVIT_AUTH_TOKEN` and the variable `REDDIT_SUBREDDIT` are set up (unchecked: a session cannot read them). #323 has
  merged and the app updates on each merge: pick No Shores in the subreddit's moderator menu and follow the checklist
  it opens.
- **#253** (No Shores Mobile rebuilt in Rust): the owner said "Drop it" for the separate game; closing the pull
  request is the owner's yes to give.
- **Branches**: delete `ccr-9e470c58-pm6nyz` (#211, merged), `ccr-c7c30290-wwnvc5` (#221, merged), `textures` and
  `breakables-out` (both whole in #301, merged); a session cannot.
- **The repository's settings**: a ruleset on `main` (a pull request and the `check` status, no force-push or
  deletion); secret scanning with push protection, private vulnerability reporting and Dependabot alerts; Actions
  asking approval for outside contributors, with a read-only default token; interaction limits to collaborators. A
  `main` has no protection: the API reads it `protected: false`, and the repository has no ruleset. A pattern scan of
  every branch's history found no key (tested offline, not exhaustive).
- **Security and deploys found by the tooling audit** (each needs the owner's named approval, as a rule on keys,
  security or deploys does): a branch can still run the asset workflows by hand, and `lattice` runs on a push to
  any branch but main, each with `CLOUDFLARE_TOKEN`, which writes the bucket the desktop app's update feed
  (`desktop/latest*.yml`) is read from, so a branch could replace the feed: the feed
  wants a bucket of its own whose token is a `desktop` environment's secret, main only. `lattice.yml`'s publish job
  runs pip-installed code holding the token, and `server/r2Token.test.ts` checks only workflows naming
  `tools/r2.py upload`. The hash-named builds install unpinned Pillow and NumPy and keep checkout credentials. Workflow
  paths missing inputs: `forge.yml` (most of `tools/forge/tools/sprite-forge/`, `forge_publish.py`, `r2.py`) and
  `desktop.yml` (root `package.json`, `package-lock.json`, `.github/deploy-ready.sh`); `server:bundle` dry-runs
  neither the bot's nor the site's Worker before a merge. Eight workflows' header comments still say "the
  repository's R2 token".
- **Limits that are the owner's trade-off** (the server audit): any 64-hex string counts as a signed socket before the
  keeper answers, so the per-address cap on unsigned sockets stops applying, and each check is a D1 write (`liveAccount`
  is an `UPDATE`), unthrottled, in the rooms, the chat and Find a Company; guests are capped at 500 an hour game-wide
  (50 addresses use it up) and a username's password sign-in at 100 tries in 10 minutes from all addresses, so both
  can be locked out on purpose. The sea room takes any number of players (`Sea::join`), where a node's takes
  `PLAYERS_MOST`: a cap is a number for the owner.
- **Reports**: a screenshot of the thin black vertical line across the world (the canvas fills the page); the
  browser's console (F12) the next time a frame throws (`FrameGuard` logs each error once) or a public event is not
  drawn (it names the meshes that failed); when walking or sprinting fails to happen on demand.
- **The DFO Pick rows** for heraldry and for halls, works and decor: `proposed` until the owner approves them.
- **The R2 bucket's own domain**: `noshores.online` is on Cloudflare, and the forge's renders are to use a name under
  `daggerfalljs.dev` ([[The Forge's Renders Will Use daggerfalljs.dev]]); which the bucket takes is the owner's to say
  ([[The Network Is Made Smaller and Readied for WebTransport]]).
- **The keepers' two devices** (#282's audit): on the map each keeper wears their stall sign's device (a star, an
  anvil, a helm, shears, a ship's wheel, a key), over them in the world another (an eye, a sword, a shield, a needle,
  an anchor, a locked chest); which set both should wear is the owner's
  ([[The Map Legends as Claude Builds Them]]).
- **A write to R2 that needs the owner's named yes**: a test upload for R2's own `Cache-Control`.
- **The codebase audit's three calls** (asked in its session, none decided): signing out everywhere ends a player's
  chat within a minute but leaves them playing in a room or at sea until they leave; in a public Gauntlet the first
  runner at the far end ends the round, so one who came later and is still within their own 90 s is paid no cache;
  Find a Company lets its oldest silent socket go for each new one past 64, from any address, where the rooms and the
  chat hold one address to a few (a number for the owner).
- **DFO's repository**: [[Porting from DFO]] names `Lattymoy/dfo-online-source`, which this account cannot reach; the
  window motion was read from `webdev689/dfo-online-reference` (`f0a0d06d`). Which one the procedure should name is the
  owner's.
- **Old pull requests**: #93, #114 and #159 share no history with `main`, which was rewritten since, so none can merge
  as it stands. The hand-offs #292, #355 and #373 hold nothing this note lacks; #367 holds only its edits of the three
  Next items that waited on #335 and #348. Closing them is the owner's.
- **The assets check and its rule**: [[Generated Files Stay Out of Git]] lets only the [[Sprite Forge]] hold a file over
  1 MB, but the check also passes `tools/claude-toolkit/` (`checks/mod.rs`): the rule's words or the check, the owner's
  to say.
- **Node meshes baked ahead**: a node's room opens in 0.7 to 0.9 s natively on the roads' nodes, about 95% of it
  navmesh bakes. Baking a node's meshes with `npm run bake` would open a room at once but ship larger node files: the
  owner's call, not asked yet.
- **Two tests kept on lucky seeds** (#387): over seeds 1 to 10, the crowds' turning rate is 0.4 a second against its
  bound of 0.2 (`crates/foes/tests/crowds.rs`), and townLife's walkers come 0.41 m and 0.59 m apart on seeds 2 and 7
  ("never walk in each other, whatever the seed"). Each stays on its passing seeds with a `shortcut:`; mending the
  walkers is the owner's call.
- **The forge mirror's `redraw.yml`** (observations 0427, 0449): it needs `webdev689/no-shores-forge` attached to a
  session, which this account's session could not do; the owner attaches it.
- **Merged branches**: a session's branch delete is refused (the REST delete by the proxy, `git push origin --delete` by
  the auto mode classifier), so the merged `claude/*` branches and `claude/owner-questions-179639209213810` stay until
  the owner deletes them or allows the delete.

## Next

- **Left by Underbough (#365)**: no tree blocks a body anywhere in the game, so a body walks through the town's trees
  as through the world's; the removal of every patrol zone with all it holds and of the passages, the next step the
  owner named ([[Every Patrol Zone Goes With All It Holds, and the Passages With It]]; missions 1 and 2 are taken up
  after it), the Downs' Sunken Gate module left as scenery until then; Explore's wilderness down the ride; past the
  ride's section a body is warned back, as at any section's edge, and a rider on the horse's boost can still come in
  over the dell's banks from the ride before the warning runs out (on foot none can). Untested glue, each over a tested
  function: the hub's arrival not looking over a parapet, its plants reaching the city's plantings. Pictured headless
  only (SwiftShader), never on a real GPU or a phone. The houses are tested offline only: a furnished upstairs is
  unseen, and two owners behind one door are unplayed in a deployed room. The migration that gives each home owned its
  id runs on the live accounts with the merge. Found by its fourth audit and left (the pull request holds each): the
  land's own trees keep their feet off planted trees in their own tile alone, so one may stand in a planted tree just
  across a tile's edge; the oak's great crown widens every nature tile's cull and shadow margin while its tile is kept,
  and the held map arcs the hub's every planting, most of them off its sheet, at each pan (both unmeasured); the woods
  test each candidate tree against every footprint in the land's worker (unmeasured); whether fog hides the ride's end,
  300 m past the section's, is unchecked; the walk tests copy five of the city crate's constants by hand; a crafted room
  name of another house's home refuses a buy with "You own a home already"; the movement's headroom checks (no top
  without room to stand, no mantle without room for the head) hold for every body, not only in homes, tested in walled
  rooms alone. An explore hub's code also says "town" (`TOWN_CROWN_M`) and names it twice (`ExploreHub`, `Hub`).
- **Left by life skills and Explore's forest (#369)**, tested offline only, pictured headless (SwiftShader): no
  block is played in a deployed room, nor a gather or a cast; a company rides the public copies, its own copy not built;
  fishing's keeper in Overlook, fishing off a deck and weapons caught from the water are not built; the cave has no
  underground stream, and its tunnel shows from above as a ridge of rock; the free models for its rocks, cliffs, floor
  pieces and set pieces wait on the owner's picks; a horse is not yet ridden on a trail; nothing is drawn past a
  block's edge. The page draws a kit's tree as a grown one whose trunk (an oak's 0.6 m round at size 1) is wider than
  the kit's solid (0.3 to 0.45 m), so a body may stand a little inside a great tree's drawn trunk, as on the islands.
  The tools' moves (felling, quarrying, reaping, angling) are drawn and published for both bodies and every layer, and
  named in `content/forge/renders.json`. A figures runner can draw a strip solid black and the workflow publishes it
  (observation 0498 proposes a check, which needs the owner's agreement).
- **Left by the vast dungeons' audit (#368)**, found and not fixed, each in the pull request's "Left open": the
  levers and wheel not solid, a still foe holding a collapse, the page's aim passing what the room's shots meet, the
  pit as a tall guard, Zelda's moved blocks and lowered water, and weak collapse tests. The reach door's `setSection`
  (a section's ring, spawns and fall zones) has no caller on the page.
- **The cities' look** ([[The Cities Look Detailed and Like an Actual City, as Claude Builds Them]]), as the last
  pictures of #335 show it: no road runs on outside a gate, so the wild grows to its arch; most roofs read grey; past
  the dense middle the houses stand on bare grass with few trees; the foreshore by Overlook's harbour holds no houses
  and no street reaches it.
- **Left by the load-time pass (#371)**, tested offline only (headless, SwiftShader): the gain on a real GPU and on
  a phone is unmeasured. Most of the wait left before the character screen is the building of the landmass itself (a
  question in [[Open Questions]]); once the four figures arrive, the headless page waits on drawing, not on the game's
  thread. Seen in the probe's requests and unchecked: the boot asks the accounts who the player is (`/v1/me`) three
  times. knip now lists 438 TypeScript exports read only in their own file. The probe (a page that marks when the
  slots and their figures first draw) was scratch and is not kept: keeping it is a toolkit change to agree.
- **Left by mission 2's audit (#358)**: the frigate's turn out to sea clears the quay's stone by its computed
  clearance only, unseen. The way over lies at the Downs' edge toward the Weirlands' centre, south-west, where the
  harbour lies south; Claude's call, the owner's to change.
- **Left by the passages' audit (#360)**, found and unchecked: a room that takes over 10 s to judge a way on sends
  the player to the ship; an answer after "No answer" is dropped; the pointer lock after the mouths' card. The way
  between zones and the panels were seen offline only (`tools/uiShot.mjs`, 1280×720 and 844×390): on a real GPU and
  a phone, and the arrival's grace in a live room, unseen.
- **Left by the houses' quests (#372)**: the three quests and their scenes are not written; the rules' two new steps
  (a foe felled by the player's own Art, a dungeon from the region panel finished) and the nine missions under
  Underbough are built and tested offline, the missions opened by name in a test room alone, which only a room
  server makes (`npm run server` beside `npm run dev`, the page at
  `?room=ws://127.0.0.1:8787&run=node-underbough--stormcallers-1--test-…`; it reads the name, tested offline).
  The house's colours on a mission's dressing are not built. Before the quests are written, two things in the rules
  stand in their way (traced): a house quest that gives the Art beside its road is refused by the quest file's check,
  which allows each house's Art and Tenets to be given once; and the roads' lane has no live gate, so once that check
  allows it every road finisher would be put on the new quest at once. The nine missions' mouth, "Pathway Gate", is also
  the town's own area there, so a story goal at the pathway would read as the Stormcallers' first mission's mouth
  (reproduced in a scratch test), and entering any house's run tells the player's quests they went down there, which
  would meet a goal to reach the town's Pathway Gate at once (traced); the mouths are not laid yet. A goal felling foes
  with the Art and naming no place shows no "Anywhere" on the compass (none is written yet). Old saves need no change: a
  quest's Art and Tenets are earned once and a spare fragment is paid in Aurem. The six varied kinds leave the game when
  the new quests replace the roads. Not walked in a browser.
- **Left by the dungeon map's fix (#360)**: pictured headless only (SwiftShader, the Coldmouth Cloisters, at a
  device scale of 1 and 1.25, the arrival room alone): a walk across several rooms, the company's marks under the
  light, and a real GPU are unseen. `webgpu-shot.cjs` pictures at a device scale of 1 alone; a scale in the plan
  would let a picture check a screen at 125 %, a toolkit change to agree.
- **Left by #348**: the Test Ground works out every player's drawn hands each frame (`figureShown`), where the game
  does only for a player an Anima holds; a Dusk Daggers hit and a crack on the same foe in the same tick cannot be told
  apart on the page (the room's hit event marks no crack); `client/src/combat/fighting.ts` is at 586 lines, to split
  before it grows.
- **Left by the phone build (#349)**, each in its workers' reports and the pull request: upright the held map's
  gauntlets are narrowed and cut by the view's edges (the sheet's torn sides now whole), and sideways the stick's
  waiting ring stands over the left gauntlet's arm; a lesson tracker cut short sideways has no bottom edge; a story
  prompt keeps clear of buttons in a 60 px band measured the frame before, so a three-line prompt could rise past it;
  three foes behind in one direction show one edge mark; a pinch whose second finger lands in the stick's zone walks
  (the zone's rule); a foreseen blow the room then refuses still buzzes, with its hit-stop; a ship's world plates cut at
  the view's edges and overlap in a row (as on the PC). Decorate and setting the borne Lodestone down are used by their
  prompt alone.
- **Left by #361**, in its description: a fight's land is the coasts' outlines without the rolled islands, so a ship
  can be brought in where a rolled island stands, as if it were open water; in the World Editor's fleet room a ship put
  to sea after a captain is called stays where it was put; a lesson hulk with no clear water round the captain is tried
  again each tick without a word; the lessons' gunnery records are never pruned. The owner's calls it leaves are in
  [[Open Questions]] ("The sea fight").
- **Left by the phone's design pass (#349)**, in its workers' reports: exports used only in their own file and the
  test-only `clearOfStick` and `floraBytes` (the system audit's list); the held map's 6 px tap slop against the
  windows' 10, the dialogue box's scroll and the keepers' Close over the home bar at 640x360 (touch audit P3s); the
  sea legend press's width unchecked; a gate's offer over the use prompt takes the prompt's height a frame late; the
  chat's channel named twice; no GPU picture of the design pass (the weapon cards' pictures and the forge's art stand
  empty headless); whether the phone's camera turns more gently under reduced motion is the owner's.
- **Left by the Downs' design pass (#353)**, found by its audits and not yet done, each the owner's to order: the
  meadow is as light under the groves as in the open, and its tufts grow through boulders and trunks (its growth
  checks the ground, never the tall plants); past the near shadow map's 225 m a tree lays no shade but its contact
  disc, gone by 225 m too; a boulder seen from low on a slope can show its open underside; the land casts no shadow
  (a hill never shades the valley under it at evening); chalk is painted within 2.5 km only, its edge cut hard
  (`PAINT_REACH_M`); the city's depth pull (1.2% of the distance, some 17 m at the layouts' 1.4 km) may show a far
  piece through a crest just before it (unchecked). The owner's: whether the hamlet's windows light at night, and a
  downland tree for the chalk (a flora bake).

- **Left by the intro and the audits (#347)**, each traced in #347's description: measured at the hub on foot (20 s),
  the fires' part generation (`fireParts`, some 220 MB, now the largest site), the drawn interface's layout each frame
  (`drawLaid` and its kin, about 150 MB), figure and terrain `prepare` (43 MB), fighter views, townsfolk cards, the
  city's near draws and the lamps (about 20 to 27 MB each); at sea unmeasured: the far shadow's recording proxy, a ship
  prepared once a pass, room messages copied and sorted, the dress stringified each frame, the sky's three WebAssembly
  round trips. A first load's town waits some 17 s on R2's rate (`FETCHES_AT_ONCE`); the intro hides it. Found and
  unchecked: `shutOut` looks for Overlook only on the open landmass (a shipless passenger let off on another
  continent); charting may swap the landmass after leaving the sea; `onOtherLand` opens the other land before its
  `try`; a wreck run's rim not undone when its room fails; `loadFlora` failing partway leaves its pictures open; the
  Appearance display's scale is kept by dress alone across a resize; rain's shelter and lying blood keep a smashed
  crate's box. Latent: `ShipStock::pay` with a material named twice, a Breach past 16 finds. Dead code, the owner's
  call: the navmesh's obstacles and `NavMesh::bake`, `bake_colliders` and the `Ramp` collider (tests only).
- **After Grace (#332)**: the waiting foes' line wanders round its target over a minute (on main too), so
  `crates/foes/tests/groups.rs` checks the first half minute: anchoring it is foe AI work; a rank's yellow health and
  Grace's pale gold sit close on a foe's plate.
- **Near the 600-line cap** (590 or more, under `client/src/`): `heldmap/heldMap.ts`, `game/game.ts` and
  `editor/landEditor.ts` at 600; `game/sea.ts` at 599; `game/seaCombat.ts` at 596; `editor/landScene.ts` at 592.
  Split one before growing it.
- **The forge's records** (#328): the fitted lists file only the cloaks and the Lattice's suit under the roll, though
  every set's roll is published. A cloak in a moving move still meets the legs where the rig's leg shapes are thinner
  than the calves (#325).
- **Props and breakables (#301)**, to judge as a player sees them: the break's dust reads as a large opaque cloud from
  close by; the outpost hall's shields are flat discs; a Breach gate's side walls are near black; a candle's wax sinks
  into its table. Frame cost on a real GPU: the props' surfaces; falling pieces rebuild the smashed mesh each frame. The
  ships run builds the Sloop as mesh `49355ee0…`, which ships.json does not name (`b68a71f6…`); R2 serves both.
- **Unique furniture (#311)**, to judge: the Thunderhead Basin's cloud reads as lumps of stone; the counter has no shop
  sign; the keeper stands in the West Court, not an alcove (a call); the Compendium tab's source rows stand apart so a
  hover card clears the next headings, which puts the Cabinetmaker's section below the fold.
- **The Atherics (#321, #333)**, to judge: Widow's Walk's lamp reads as a glowing block, Saltfang's opened bore as a
  flat dark face; a page-drawn wall timber may still cross the bore. Gullwing's last step waits on a storm over the
  Downs, about one a day there (the owner: "Keep it rare").
- **A player's feedback (#306)**, left:
  - Candles, braziers in pairs, the outposts' fire pits and braziers, the stalls' candles and the keeper's statue at an
    outpost keep their glowing shapes: their flames want marking apart in their modules, a modules bake that publishes
    to R2 (the owner's yes). A flame modelled in Blender and baked to 2D, as the player put it, is a render on the
    owner's computer.
  - Reach: the line ends 0.3 m short of a thing, so one within that of a thinner wall is still reached; a knee-high
    block between refuses. The page judges a quest point at the ground's height and the room at its navmesh height:
    one on a block's top could hide its prompt (unchecked whether any stands so). An outpost's Take, Deliver and
    Deposit ask no place of the player at all (`outpost.rs`).
  - Bounds: a claim's edge across open ground is still out of bounds, as near as 14 m to a way; dry ground within some
    20 m of the sea stays outside; ground reached only by stepping down a drop stays outside; whether rock between two
    floors under about two cells apart beside a rampart run is closed in is unchecked. A layout's walked ground takes
    a field of some 1.9 million samples (about 30 MB) in the land's worker for the Saltgrass Downs, built again on each
    editor stroke; unmeasured.
  - A quest step's first ticks bake its place's ground: 160 to 570 ms natively on the first landmass's puzzles
    (Moorhold's the longest).
  - Looks: a page of an older build rejects a kept look holding a made hair colour and draws the first look until it
    reloads; the palette's snap of the made colours is untested (the palette is on R2). `foot.ts` and `footEntries.ts`
    import each other, used only inside functions.
  - The page's run headings and the bake's agree to a few units in the last place (one through degrees).
  - From the saddle E gets the rider down a step aside first (#308), and the room judges the reach from there: in a
    rare spot it may refuse what the saddle's prompt offered (unchecked whether any such spot exists).
  - Waiting on the player: where the invisible collision and the textures they meant are.
- **The horse and the glass (#308)**, left: in first person the whistle shows the weapon put away and no hand; a horse
  gallops straight, with no path round what stands, so where no straight way is clear it is called to the rider's side
  at once; the room does not put a rider's weapon away in the dress it relays (every page draws it away); a player
  always arrives on foot in a new room, so the room's "came riding" holds only for a socket rejoining the same room; a
  public event's chest keeps its gold pillar, no chest mark; a horse's card is not warmed ahead, so its first frame in
  a new view may be blank.
- **The island's emblem tiles (#304)**, unchecked: leaving a run gone into from the tiles (offline the dungeon of the
  day's Enter fails, "the dungeon is not one a room can stand in", from the room module; its cause unchecked); a fresh
  page whose server keeps the ship away from Overlook may stand the tiles before the room moves it; a trip from the
  tiles that fails still falls back to the sea, not the tiles.
- **The Compendium (#300)**, left: the four hulls share one sprite in the Ship tab and the bardings one plated head;
  Recently found lists only the record's keys (no emblems, cosmetics or titles); a short character-select banner has
  no room clear of its words, so its scene is a silhouette; the menu's words' clear room is set in cells from the
  banner's layout (`emblemScenes.ts`), not read from the words' boxes. The Founder emblem is given while `open` is
  true on its source in `content/gear/emblems.json`: turning it off is a one-word change when the owner says.
- **Rank-ups (#297)**: the character's diamond reads broken where the words' rows are cleared; Hard's Breach is never
  named at 29 (the page is not told Normal was won); at 360 px the place name at the top right runs off the view.
- **#278's leftovers**:
  - The foes: the Mending's Penitents answer no blow by its rules, and a foe under a ledge it cannot climb waits
    beneath a player on it: if the owner's report meant either, it is theirs. The gate's ground is baked as the zone
    room opens, one tick of 24 ms natively, unmeasured as WebAssembly.
  - The Breach's sky: embers show only behind the run's pieces; the court's throne crystals poke into the interface; a
    far piece over the horizon line still fades to the band in front of a black crag.
  - The Breach's music: the renders of each piece's first 30 s are not in the repo
    (`node tools/music/measure.mjs <figures.json> <mp3 folder>` makes them), and the measure moves about 0.1 dB run to
    run. The 21 music picks' files stay on R2, referenced by nothing. The songs' highpass (`songPlayer.ts` `makeFloor`)
    reads its Q as decibels as the lowpasses did, a small peak at its corner, left as fixing it moves every family's
    loudness.
  - Left for want of a statement to link: [[Attack Visuals Go Beyond the Limits]] from Arts and
    [[The Grey Tithe Take a Tenth, and Overlook Does Not Pay]] from Lore.
  - Dialogue's setting kept with the account: not run on D1 or in a deployed game; a pace kept only in a browser
    reaches the account at the player's next change. Unmeasured since the bake grew: Server's median room opening and
    its patrol file's 1.6 MB.
- **The codebase audit (#288)**, each found and not changed: a draw trimmed slower than a bow's own (`trim.draw` above
  1) never reaches full power, its ticks stopping at 60 before they are shared (no perk sets one yet); a status given
  again keeps the longer time but names the latest giver (`combat::status::give`, whose `giver` only tests read); a
  captain never checks the lead's bearing against its fire window before it presents; the wash-up's wait while another
  landmass opens has no test; the feed's ring, grown in 4 px steps, is not pictured; Python imports left unused under
  the publishing workflows' paths (ruff's F401 and F841 in flora, the forge, modules and the wreck), for the next
  change there; 366 TypeScript exports read only in their own file (knip). Its answers' numbers (116 to 118) reach no
  tab open across its deploy until it reloads, as the protocol hashes no answer; `RoomHost`'s and `CompanyFinder`'s
  wiring of its fixes has no test, as neither object has one.
- **The windows' motion (#293)**: the Journal's timers dim the Journal at once as they unfold and lift the dimming at
  once as they fold, as that dimming stands beside their wrapper, not beside them (`journalPage.ts`); laid beside the
  timers it would fade with them.
- **A big fight's cost (#283)**: the server's room still runs every missed tick before it sends snapshots
  (`server/worker.ts`), so a room that falls behind holds every player's snapshots back.
- **Boarding (#295)**: the owner chose "Deck fight" for the day; the ship-to-ship fight was not discussed.
- **The maps' legends (#282)**: the dungeon's map has no legend yet; its audit's findings (no legend, L showing every
  storey, the company blue where the held map's is green, the way in saying nothing of leaving, stairs up and down
  alike) are for the map as #281 rebuilt it on the held map's parchment. The passages' E words say "Light" at a Kindle
  and "Kindle" at a cold lamp, the other way round from the deals' names.
- **Cloaks and guns at a sprint (#268, #280)**, unchecked: the children's cloaks (the boy's and the girl's, 19 moves),
  which the figures workflow does not draw, keep the dark lining; hair's cloaked styles against the narrower cloak; the
  gear screens' large cloaks, drawn again by the merge's `forge` run (`armourart.py` changed), whose manifest a commit
  takes into `content/forge/renders.json`; some 56,000 strips the forge's plan counts stale, their keys from before
  #224, left as published.
- **After #234** ([[The Open Questions' Answers as Claude Builds Them]]): a friendly ship in a fight still flies
  Overlook's blue; travelling aboard another's ship has no getting off at will, no fight of the captain's shown, the
  helm's controls still offered, no going ashore together, and no way back for one keeping no ship let off far from
  Overlook; a Breach checkpoint moved less than a second before its last player leaves may not be stored.
- **#256's leftovers**: a navmesh region kept from meeting itself costs `partition` some 2 ms more on a 70 m square
  (release, a noisy machine), and two floors of one region touching only diagonally can still weld one corner at the
  wrong height. The audit's low findings: a Court in a 2 by 2 end room stands its anchors inside the slam (an anchor
  keeps what it holds, so stepping out costs nothing); a passage Hold's ring can stand a mouth 5.5 m off under ground;
  a lamp's zone whose 64 seeds all miss lays its lamp unchecked; a vein's gathers each call a wave, never waiting.
- **The Saltgrass fold-in (#265)**
  ([[Saltmere Keeps Only the Saltgrass Downs, and Everything Folds Into It]],
  [[The Saltgrass Fold-In as Claude Builds It]]):
  - The zone's map (#285) is read off the exact ground as it opens, and each opening asks the land's worker for the
    zone's whole ground again. Unchecked: how #282's dungeon marks on the held map sit with the entrances' new places.
  - Its two dungeon navmesh fixes sit below #256's trim. Lion-grasslands' dungeon 3 reaches 0.981 of the floor
    beside its solids, just over the 0.98 bar: a prop-to-wall gap of 0.7 to 0.95 m stays shut.
  - The passage zone's fingerprint (`passage_room_door_tests.rs`) reads as pinned (ba8305a8) both in the whole
    workspace's tests and in `room-wasm`'s alone, seen in #360; the split once seen between them is not seen now.
  - A reconnect's join reuses its `?landing=`, so a socket blip stands the player at the zone they first landed at.
  - `tools/modules/breach_gate.py` and `catalogue.py` still say the gate is the Vale's: their next edit sets off the
    modules workflow's bake, so it waits for a modules change.
  - Gates still stand where no way may reach them (`areas::needs_a_way` leaves them out, as they sit at the claim's
    edge); `reached_from` is filled again for each area placed, where once a node would do.
  - A day's clear that rolls Normal pays the item a Normal Vestige opens to, not a Vestige (`Character::unsealed`):
    so a test can see none laid or kept, its record marked. The tests of where the day's Vestige goes roll on a seed
    of their own (`run_room_tests.rs`'s `DAYS_SEED`), as the room's default rolled Normal once #266 merged in.
  - The garrison pace figures in `gear::band` were measured on the three zones before the cut.
- **Boss rings (#272)**: the other islands' world bosses have no ring, and whether each stands far from its arena is
  unchecked.
- **The players' first asks (#236)**: the sea map still lays its names out
  each frame a drag or the wheel moves its view (about 13 ms at 1920 x 1080, measured natively), and its picture's
  repaint and upload (4 to 18 MB) are unmeasured; lighting the water under the pointer takes some 14 ms each time it
  crosses into another (`litCells`); the sea map's own marks (islands, hostile ships) say nothing under the pointer,
  the landings' tiles alone do; the Legend has no pad button until one is bound. Its audit's leftovers: the sea's
  summed tables (`CellSums`) take some 2.6 MB each, the land and each continent asked, kept for the page's life;
  Firefox's keeping of a side button from going back is unchecked.
- **The active quest (#274)**: the compass and the held map still follow the quest walked, not the active quest; the
  active quest is kept for the page's life only.
- **The dungeons (#229, #266)**: headless pictures of three (`dungeon-plan.ts`) were taken before #229's audit's
  fixes; seen from its head in a dim flight the treads' edges merge. [[Dungeons]]' Limits name what is left (sight
  under a flight's slope, a landmark's storey by its first solid). Facade pictures: a plan standing 11 m before
  Saltgrass's first entrance showed no mound, on a build with and without the facade wiring (observation 0350); whether
  the entrances draw on an offline page is unchecked. The server accepts any harder tier a page asks for (within the
  level gates), not the day's draw; a patrol dungeon's room name loses the patrol's own seas, so leaving one can go to
  any easier patrol tier: closing both needs the draw's inputs (the character's level, the day) on the server's
  arrival judge. A region dungeon's run does not stand its players' ship at sea while they are inside (`shore.stand`
  runs for node and passage rooms alone). A five-storey dungeon's forge and opening time is unmeasured. The eyes in the
  dark fade by the camera's distance, not the character's, so zoomed out they glow beside the character; a Holdfast's
  ring is cut by walls in a small room; the island's hover card was not caught in a picture (the shot's pointer never
  lights it).
- **The toolkit's barriers** (observations 0040, 0116, 0117, each seen a third time): a worker's run ending before the
  2-hour kill with its edits committed, its target/ deleted once merged, and no picture run driving another
  checkout's server.
- **The sea map (#221)**: the chart's marks' bytes are not measured against [[Server]]'s load figures.
- **The ships' footprints** (#227's audit): a friendly ship's footprint is laid a moment before its model has come,
  on a hull's first load, as an empty cut in the water (`friendlyShips.ts`; the sea draws such a ship as the Sloop
  stands in, `ShipModels.shown`); a footprint sits up to 0.37 m inside its hull near the ends, hidden by its sides.
- **Docking (#216)** ([[A Ship Docks in Sight, Undocks as Its Player Leaves, and Lies Parked Where Others See It]]):
  ships ashore drawn in friendly colours, not their dress; going back aboard after a page reload ashore does not sail
  out from the berth; parked ships kept in the sea rooms' memory alone, so a deploy loses them; a ship ashore vanishes
  up to 15 s after it sails; the island's Elite Dungeon scene and the website's gate alike but not shared; the port's
  tile paints Overlook wherever it is docked.
- **The lights at sea and in the city** (#228): the hub's city does not draw in the headless QA page, so Overlook's
  lights after the fold are unpictured; each lit ship lights up to four lamps, which may crowd the nearest sixteen in a
  big night fight; the pad's Continue is untested; a keeper's screen says its lines on its own 1.6 s.
- **The lights under ground and on land, the islands' textures, the passages' polish** (#233, #241): the passages'
  lamp glass shows two dark marks like a face; a hollow's sky is pale at 1 a.m.; map labels can sit over route lines;
  a strand's hull stands tilted; an open mouth's daylight is a flat pale sheet; islands' modules sample the rock
  texture on every fragment; f32 time in the shaders drifts from the CPU's flicker after hours.
- **The armour shaders (#317)**: every figure wearing one moving dye moves in step (no stable figure id in the card's
  uniform); Veiled Dusk's shadows barely show on its own near-black legs; the Appearance screen clips the highest
  embers; the figure looks' readers of the embers pad (arrival, death, the Veiled shimmer, the contact shade) have no
  behaviour test; the motion's hash has a TypeScript and a WGSL body.
- **The longest system notes**: Interface (1,485 lines, some 150 of them its `code:`), Dungeons (1,181), Gear (1,143),
  Server (1,079) and Game (1,042) want splitting or tightening; Interface, Dungeons, Server and Game once #335 and #348,
  which edit them, have merged.
- **Decisions.md's lists are gone** (#350): Decisions.base's three views list the decisions. #335 and #348 each add a
  line to the old lists, so merging `main` into either meets a conflict there: drop the list line, keep the rest.
- **Status lines left in notes an open pull request edits** ("unchecked", "tested offline"): five in [[Layouts]] and
  one in [[Server]] (the Saltgrass Downs' size); move them here once #335 and #348 merge.
- **Gaps against DFO**, cut from the system notes' limits: Enhanced Plus's other themes (Stone, Iron, Ember, Forest,
  Night) and a settings screen to choose them; DFO's setting to keep the vitals shown when whole; the compass's places
  on a narrow screen; compass marks for the player's own boats, a party, the way out, a profession's nodes and Detect
  spells; the helm bar under the compass with the target card under it; the battery rose (bow and stern, the side
  struck outlined red); passkeys; a pad button for the land's held map; DFO's crown waters and notoriety at sea, and its
  captains wandering between waypoints.
- **DFO's newest site.** `MckaySea/website.df.source`, a fork pushed after `Lattymoy/website.df.source`, stays unread:
  attaching it was refused as another account's. The second pass followed `Lattymoy/website.df.source` at 375ba209.
- **The cloud environment.** The Default environment's network is limited (package registries and MCP hosts only):
  R2's public bucket does not answer there (tested live, 2026-12-04). The `no-shores-source` environment, saved for this
  repository, allows the bucket and some of GitHub's artifact hosts and has a setup script; a session moves onto it with
  `switch_environment`. The Default has no setup script: run `npm ci` once there. Run the check as
  `NODE_USE_ENV_PROXY=1 cargo xtask check`: Node's `fetch` ignores `HTTPS_PROXY` without it. The Context7 and SkillsMP
  keys are on no environment.
- **Workflows**: `tools/install-flatc.sh` joins `CODE` in `.github/workflows/rooms.yml` (a deploy change, the owner's
  yes); the `modules` workflow bakes with the four Blender chests taken out of the manifest by hand; the forge's
  renders leave `r2.dev`, which limits its rate, once `daggerfalljs.dev`'s DNS moves to Cloudflare
  ([[The Forge's Renders Will Use daggerfalljs.dev]]); whether Cloudflare takes the accounts' binding to the bot's
  `Members` before the bot deploys it (if not, the accounts' deploy is tried again after the bot's).
- **Ships called "her" outside the bible** ([[Ships Are It, Not Her]]): the prologue's crew barks
  (`content/story/prologue.json`: "Drive them off her!", "Took one! She holds!") and comments in
  `tools/modules/airship.py`, `tools/ships/ship_details.py`, `tools/ships/ship_rig.py` and `tools/wreck/`. The tools'
  next edit sets off a publishing workflow, so each waits for a change there; the barks are lines of dialogue to reword.
- **The forge**: the Drowned horse renders only by a hand forge run (`figures` =
  `horseidle,horsewalk,horsegallop|horse_drowned`, a write to R2), its first-person frames in no workflow; the
  Scrivener and the Steward wear the Idol's and the Heart's bodies until their own are drawn; the Wraith Mist barding's
  blank ride strips on R2; a hide and mane mask for coats.
- **The Lattice's armour and weapons** (#299, #315,
  [[The Lattice Keeps Its Crystal Plate, and Daedric Goes to the Abyss Dungeons]]), each falling back in the game:
  - First person: the Lattice's gauntlets on the hands (the plain glove shows), a pair's left-hand frames (the right
    hand's, mirrored), and the crossbow's firing strip (`heldPictures.ts` `CROSSBOW_METALS`, steel shows): none drawn.
  - The short sword is drawn but not published: no item wears it.
  - The paper-doll and item pictures of the Lattice's armour pieces are not drawn; what the gear screens show for
    them is unchecked.
  - The sheathed swords and the great axe on the back are the forge's generic ones, not the Lattice's.
  - The Lattice's weapons are not drawn in a gun's stance, a shield's guard, a pair's moves, the roll or the
    crossbow's run: held, one falls back to its own moves; worn at the hip or on the back, it is not drawn.
  - The mirror keeps the run's tars on its releases and the stage on its branch `stage-057759626c5e`.
- **Foe arrivals' leftovers**: tests that tell a smaller group by its make-up, a test of the airship's roll's sign,
  the quest guide pointing at a foe still arriving; the scripted pair in the door test wins the heroic raid at its last
  wave, pinned as it is.
- **The welcome's live pictures**: the header's 400 Aurem after the stranger's gift, the tracker's first task, a
  starter piece bought at the Weaponsmith and the Character page with it worn. A local room runs (`npm run server`),
  but under `tools/claude-toolkit/webgpu-shot.cjs` the game's worker opens no socket to it (the driver rewrites the
  worker's script); the `/editor/` page, which has no game worker, reaches it. Fix the driver, then picture them
  (`?arrival=1` begins at the arrival under `npm run dev`; `__qaGame` is lent in a live room too). Also unpictured:
  the wreck's ability bar just after the engulfing, the shore and the deep in plain clothes (the shore's taking of her
  hand does not advance headless), and the Mount flyout at 960x540.
- **Pictures**: a picture plan cannot set the weather (observation 201): a dev hook lending the sky would fix it. The
  hub's buildings never draw headless (no picture of the Harbourmaster's stall or the gate). The encounters' dungeon
  driver (`tools/claude-toolkit/dungeon-plan.ts`) waits on the game's own drawn "Enter" through `__ui()`; a dungeon has
  not been pictured with it since, nor the entrances' two WebGPU fixes on a node.
- **The public events' last pictures**, left for later by the owner: the raid's waves marching, a store plundered,
  the tithe-taker counting and leaving, Marrow, the Tithe giving up and a failed raid; the Fissure's growth sinking, the
  scar risen, the Warden, the last minute, the seal and a failed Fissure; the chest, the result and the reward feed;
  night; the banner at 1280x720, 1000x600, 390x844 and 844x390. Pictured and still wrong: a store's bar shows through a
  house's wall (the bars are interface marks with no depth). Headless frames took 11 to
  30 s, so a pass needs several runs under the 2-hour limit (observation 0095). Dev play: `&public=`, `&speed=`,
  `&bots=`. #97's one clock can replace the events' own schedule.
- **The boxing's cost**: a leaning spire of the cities keeps within 13 m only, as boxes square to the world stack up a
  lean; boxing a city takes 0.03 to 0.5 s natively where it took a millisecond, and WebAssembly's cost (the land
  worker boxes a node's city on entry) is unmeasured.
- **The patrol audit's risks left** (#170's description, each with its file in the audit): run lines against the
  section's ring (the ways measured: 4 of some 14,800 samples outside, by 1.8 m at most) and rock beside a run inside
  it, against [[A Run on the Rock's Top Is Held by Out of Bounds]]; `runs_everywhere` checks the wing from the ring,
  not the claim; the map draws a run's connections straight; caverns' chambers turned by quarters, building runs off a
  raised area, a rampart draw at a slope of 0.602, cave roofs over low rock; a kill goal's road group never sent away;
  a rejected post dropping the points near it; a leashed foe off the navmesh walking straight home; a far-off shot
  still filling an empty threat; the page's per-player and per-foe maps over a long stay; a trip that throws after
  its room joined leaving the socket open; one throw every foot frame keeping the veil up; a site's first stand
  baking its navmesh a slice a tick; room memory with every site stood; a cavern over 4 m below the surface unchecked
  for followers' places; the page's bots failing about 10 of 12 heroic raids.
- **Hitching in the prologue**: the shore's return to Saltmere rebuilds its city, unmeasured. A fleet room's lagging
  player has their held lay begun again by the room's standing orders while their page keeps counting.
- **Hitching, after DFO's performance work** ([[DFO's Performance Work Comes Over, Measured First]]): a landmass
  cannot be prepared before it opens, as the land's worker holds one; the main city and the layouts' city may build at
  once, up to 48 ms a frame behind the veil; a layouts rebuild re-scatters every tile. Every deploy waits on R2
  answering, as `client/src/ships/shipTags.test.ts` fetches ship meshes from `r2.dev`. Memory to measure: the figure
  cards' 4000-texture budget (`player/cards.ts`).
- **After the performance pass**: the node's own square bakes its navmesh in 370 to 510 ms (whether to bake them
  ahead is under Waiting on the owner). The bake's whole-field slices (some 15 ms each
  natively) could be cut finer; their cost in WebAssembly is unmeasured. The GPU audit's other ideas wait on a real
  GPU's timing. A 10 s window at the hub 30 s after loading still allocated some 400 MB while the hub streamed in:
  measure later after loading before taking it on.
- **Browser QA** ([[Toolkit]]): run `tools/claude-toolkit/webgpu-shot.cjs` and `webgpu-perf.cjs` on an idle machine,
  as beside a cargo build the world may not draw for minutes and R2's meshes fail to come (observation 312);
  `tools/uiShot.mjs` draws the menu whole through the real renderer.
- **A raised shield's walk**, which the owner asked for and chose to defer: walking with the guard up shows the still
  `block` frame. It needs a `blockwalk` from the forge (the block's arms and shield over the shield march's legs, as
  `onthemove.py` lays an action over a walk, held for the stride's four frames) for every body and gear layer that
  draws the block, published to R2, then the figure's guard on the move playing it (`playerMoves.ts` `fightMove`).
- **The Thunderlock's hold**: the forge holds it trigger to the front (`gunplay.PORT`); its sprint is drawn again
  (#280), but its rest and walk are not ("Blades only for now"), so the game holds it there as before.
- **The garrison agreement run kills no foe** (`crates/room-wasm/src/garrison_door_tests.rs`,
  `server/garrison.test.ts`): its 13 foes stand all 1500 ticks, so nothing after a fall is checked natively against
  WebAssembly. Next: a scripted player that turns to its nearest foe and lands its blows, and a guard that needs a foe
  to fall.
- **The hub** ([[Overlook's Hub as Claude Shapes It]]): its audit's open risks (a walker's side step or sharp turn not
  walked against the hub's boxes, kept posts' people not booked against walkers, routines' maths rounding by engine,
  puddles on lawn as on flat stone); pictures of the Harbour Stair, the road, the fall and the townsfolk at work. The
  tour's keepers read small behind their counters.
- **The islands** ([[Islands]]): coming out of a door's dungeon back onto its island, before the door, rather than at
  the ship (the trip takes the door's point already, `SeaBack`); pictures of the landfall offer, E's prompts and
  washing up, in the game itself.
- **The sea**: the fleet room has no burst (`crates/protocol/src/fleet.rs` sends `boost: false`); no ship opens its
  cabin yet, and the Tithe Ram and the Fluyt wait on the owner's "Not yet" ([[Hulls]]); quays, and the land a fight is
  fought over; merchantmen, bounties, public events and fleets at sea
  ([[The Sea Is a Patrol Zone, and the Ship Is Gear]]). Before any gear has come a tier's seas show open, the server
  still refusing them. Unexplained: one voyage in contested water held a ship in sight 89 s; under a player's fire a
  Frigate lasts about 5% longer than a Sloop of its rank. Ships start and stop at 60 m/s at once; a ship behind an
  island still wears its mark; a ship's aim moves with the eye in uneven steps when the room's answers come unevenly.
- **The ships' manifest** (660 KB) is imported by the client and embedded whole by the room: load each deck on its own
  before more ships join. A change to the shared builder is checked by rebuilding each published ship and comparing
  its dry-run mesh hash with the manifest's.
- **The wreck**: the step up to where the player wakes is too high for foes, so a player who stays there is not
  reached until they come down.
- **The houses and looks**: reputation from bounties and activities once they exist; Shape at Sunspire and Rimeholt
  when their social spaces open.
- **The gear loop**: a signed ticket from the sea room naming the node and the seas a player may join at; Breaches,
  Elite Dungeons and Missions as loot sources; the wardrobe ([[Clothing Is Armour, With a Wardrobe Later]]).
  Characters past the prologue before its plain clothes came have none; playing alone walks no road, as it keeps no
  gear; a rollback past the welcome loses a new character's welcome ([[Gear]]).
- **Known and left**: at a steep downward look the aiming camera can show the figure's diagonal back view; a crowd's
  dresses are composed ahead only as room comes, small objects are made each frame, and the Test Ground's panels run
  the room while the pointer is free; `server/outpostReload.test.ts`'s three tests misreported once in a full parallel
  run and passed alone and on the next run.
- **Zones**: the other islands' eight patrol zones' runs once the owner has looked at Saltmere's; a swamp's massif is
  12 m high, low enough to climb in places, so its runs' end arenas need cutting deeper or walling. The layouts' open
  ends ([[Layouts]], "Limits"): replanning only the layouts a change touches, and the activities on the sites; moving
  each patrol's dungeon entrances onto the layouts' places (#82's plan). Some
  retaining walls near Overlook's plaza may be dropped whole (low confidence).
- **Latent layout flaws a re-roll exposes** (#207's description): five re-rolls of the Saltgrass Downs' brief, the same
  failures on main's code and #207's. The Tithe Barns, a keep run beyond the claim, gets a beat inside the section in
  four of five, failing four of `runs_planned`'s checks; a track grazes a building's lining corner
  (`clearing::round_rooms` samples in tenths and bends at most three times); a gate's palisade stops 11.3 m short of
  the rock; and with the Barrow Field removed, loose rock lies in the Beacon Stair's stone and a run raises the Broken
  Causeway's claim 2 mm. Each wants its cause found before an area is added or moved there. The 7 x 4 x 11 m block once
  seen on a Chalk Adit beat has not shown since; its source is unfound.
- **Attack visuals**: one particle system for `Sparks`, `Bits` and the shots' bits; the marks copied into new arrays
  each frame (about 0.4 MB in a busy fight); emitters under the sea still lighting. A Grey Tithe figure's telegraphed
  blow snaps to idle after its tell.
- **The client audit's finding**: trees and water past 1 km stand on the uncarved 1 km ground, the middle ground being
  the terrain's only. A city built before its module meshes come draws none of them.
- **Fight-life's voice blurb system**, which the owner named for [[Speech]], could not be read, so the likeness is
  unchecked.
- **The rules on foot**: swimming, which the water has in TypeScript, moves into the `movement` crate; the walker gets
  a body in the water ([[Water]]); casting's harm ([[Combat]]).
- **The enemies** ([[Enemies]], [[Server]]): a garrison stands within its room's 70 m navmesh, not its whole section;
  a player waiting near a fallen group in a dungeon, a run or a mission keeps it from standing again; a rejoin loses the
  player's place, any fight and its foes; the boarding fight on a deck that the deck crews are for. None is tested in a
  deployed room.
- **The Test Ground**: the shield, torch and lantern in first person, weapon wear, riding speeds of Overlook's own.
- **The world** ([[Game]], [[Cities]]): colliders for the city's blocks before any node walks among them (none comes
  within 2 km of a city's wall yet); the World Editor's 3D view without the city, woods and shadows (its worker opens a
  landmass without the RMB index); flats and lit windows in the cities (the RMB table keeps no places for flats, and
  their archives are not paintable).
- **The held map** ([[Held Map]]): a quest's goals beyond the keepers it names tracked on it; on land, the relief past
  the camera's 2 km read off the worker's exact ground, and lakes, which only the 1 km grid holds.
- **Touch**: no touch layer yet, so the sea fight and the wreck's fights need keys or a pad, and no card shows by touch
  ([[Menu]], "Limits").
- **The Lattice's other props**: its sixteen props are pictures only; four of the events' modules are built from
  their parts, and the rest wait on where its corrupted areas lie.
- **The audit's findings left** (the audit's pull request lists each with its evidence), each needing the owner's word
  or more than a fix:
  - A player who opens sockets and never sends fills a room's 16 places (the sea's 64); #122 dismisses unsigned ones,
    but a signed idle player is never let go: whether an idle player is sent away is the owner's call. The roster's
    and a player's reads have no rate limit.
  - A Guns module's Prestige climbs past Ship Power's caps (the weapon grid's five upgrades), and a ship four levels
    under still burns a captain with heated shot though its balls do nothing: the owner's to say which way each goes.
  - Binds: Use rebound to R is never heard walking the deck, where Repair keeps R; F held to dismantle can be taken by
    a rebound Details or Character. The clash finder sees neither.
  - A coward's flight is cancelled for good by a stagger (`foes/tactics.rs`).
  - The terrain's painted paths are sampled at window coordinates in f32 (3 to 6 cm steps far out), and `RoomHost`
    (`server/worker.ts`) has no test.
  - Workflows: the wreck's and the ships' workflows miss inputs they import (`tools/ships`, `shipPictures.ts`); a
    failed accounts deploy still lets the rooms record a deploy and the page publish.
  - Repo checks that still let things through: the html check misses `.after(` and `.before(` (the game has methods
    of those names, so they need types to tell apart) and an element's style held under another name
    (`const look = canvas.style;`, where `.style` before `;`, `,` or `)` stands in game code: `hair.style`).
- **#232's audits' findings left** (its description holds each with its evidence):
  - Per frame (the client perf audit): every water pixel loops over up to 48 hulls twice (`water/hullMask.ts`
    `hull_cover`, `water/wakes.ts` `wake_at`), the ships within the far plane, not the view: culling them on the CPU
    must keep each one's wake trail; line-of-sight scans walk the node's whole box list several times a frame
    (`playerCamera.ts` `rayHit`, `boom.ts`, `hudPlace.ts`, `tracers.ts`) and `plazaLife.ts` `floorOver` filters it
    each call: one grid of boxes would serve all; new Dress objects each frame defeat `Cards`' caches (Lattice foes'
    `withoutLayers`, `walker.ts`'s fight dress, `otherHand`, `spare`, quest looks); the city's lamps weighed every
    frame at night; the rain shelter's grid rebuilt over every box each 16 m; passage pieces stringified twice a frame.
  - The held map: a name the ship's arrow pushed off stays off after it sails on, until the view changes (the
    owner's call whether it should come back).
  - The rooms: the host should send an older socket of the same unkept session away before `Sea::own`, which now
    refuses a second owner of one account, so a fast reload at sea while the accounts are down keeps its flotsam;
    `power::aimed` tells an aimed shot from a quick one by comparing damage, so a bow loosed on the draw's first tick
    counts as quick (carry the flag from `combat::step::draw`). Test-only public items
    (`Room::set_lore`, `place_grounds`, `Sea::fight_mut`, `Brain::fights_for`, `seen_coming`, `Board::tokens_out`,
    `Web::ways_in`, the navmesh's `find_path_ignoring` and `reachable_from`) and most of `gear::band`, used by its tests
    alone: kept or cut is the owner's call.
  - The client: the console names a heading on sixteen winds and the ship's panel on eight, so 22 degrees reads NNE
    on one and NE on the other.
  - Repo checks: the html script check reads `.append(`'s receiver by its last name only, and a bare package import
    that resolves to CSS (`@fontsource-variable/pixelify-sans`) passes as a script.
- **Gear's dice share rolls** (traced, unchecked whether it matters): `roll(purpose, nth)` is
  `roll_numbered(purpose + nth)` (`crates/gear/src/dice.rs:94-95`), so Name's second roll (6 + 1) is Essence's first
  (7), and Emblem's (10 + n) run over AmmoBox's 11 and Cosmetic's 12, against the file's "no two questions share a
  roll". Whether one room's loot asks both of the same dice is unchecked.
- **One room-side helper for where the sky is drawn** (observation 497, point 2): structural room code, a pull request
  of its own; the forest pond rule it names is not on `main`.
- **The worker audit's NEVER FAILS** keeps the code of a file named `*_tests.rs` (xtask's `client_tests.rs` check), so
  its new tests read as never failing (observation 0577).
