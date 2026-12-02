---
type: claude-calls
date: 2026-12-01
status: in force
---
# The Sea, Islands and Fishing as Claude Builds Them

The owner decided [[Fishing Comes From DFO's Rod, Off the Deck Too, and a Keeper in Overlook Trades Fish]],
[[The Tithe Takes Its Tenth, Derelicts Are Boarded, Storms Are Seen Coming, and Strikes and Events Come to Sea]] and
[[Islands Show What Is on Them, the Tithe Keeps Storehouses, and Charts Lead to Buried Caches]], and handed them over:
"This is your baby, take autonomy and dwvelop this." Everything below is Claude's, and the owner may change any of it.
How each part works is in its system note.

## Fishing

| Call | Choice |
|---|---|
| The act | DFO's rod, as on its last branch: hold Use to draw back, let go to cast along the look, 3 to 12 m; a wait of 5 to 30 s, quicker in the first and last hours of daylight, slower in a storm; nibbles dip the float, and a strike at one scares the fish and the wait runs on; at the bite a moment to strike; a small fish comes straight in, a fighter darts and rests by its kind, tiring while reeled with the look on it, the line straining off it, the hook slipping at full strain |
| Who decides | The act is written once, in Rust: the room runs it from the player's own inputs and rolls the catch, and the page plays the same act ahead of it ([[Agree to the Bit]]) |
| Where | From any shore or standing in water, ashore anywhere but a port city's streets, and off the deck of the player's ship at sea while it lies at rest; never in a fight |
| The rod | Given by the Angler at the first meeting, carried as a tool, never a weapon; it comes out when Use is held at the water's edge |
| The fish | Nineteen kinds of the game's own, each with its waters, hours and weather (the table below); each kind is kept as a count, up to 999 |
| Schools | Off the deck: a school shows as broken water and diving birds, within 3 km of the ship; a cast into one bites sooner and its fish fight harder, and the Gilded Albacore bites only there |
| Trophies | One catch in 50 is a trophy of its kind, its size kept in the Compendium |
| A weapon from the water | One catch in 40 brings up a weapon in place of a fish, a Vestige rolled as the world's loot at the water's level |
| The catch zone | DFO's novice's 5 degrees either side of the look for everyone: the game has no fishing ranks |
| Each fish's ways | Every kind bites at any hour and in any weather but the Lantern Squid and the Moonscale Eel, at night, and the Storm Marlin, in a storm; each fights, rests between darts and grows by `content/fishing/fish.json` ([[Fishing]]) |
| Rarity | A kind bites by its rarity's weight among those that bite there: common 100, uncommon 35, rare 10, legendary 3 |
| A trophy | Bigger than any ordinary catch of its kind, up to three tenths over the biggest |
| A weapon on the line | Dead weight: it comes straight in; coloured as a Minor foe's world drop at the water's level, it looks as the world's and says it came from the water |
| Dawn and dusk | The wait is halved while the sun stands between the end of twilight and 10 degrees up, the sky's own daylight ramp |
| A storm over the water | Where the sky's storm stands over half its strength at the point the cast lands |
| Schools | In cells 1.5 km across, one cell in five holds a school each hour of world time (a real hour), in the open sea away from home waters; a cast landing within 25 m is in it, and waits half as long |
| Refused | Without the rod, in a dungeon, on a deck boarded, in a social space or a home, on horseback, fallen, struck in the last ten seconds, with the menu open, where the look meets no water, and off the player's deck while the ship is under way or in a fight; each with its words |
| Put away | A line is put away when its angler steps a metre from where they cast, is struck, falls, mounts or opens the menu |
| The Test Ground | No fishing: it draws no water, so its room takes no cast there, as anywhere not fished |

| Fish | Where | Rarity |
|---|---|---|
| Grey Char, Frostjaw Cod | Shore, cold waters (tundra, highland, steppe) | Common |
| Ice Pike | Shore, cold waters | Uncommon |
| Pale Sturgeon | Shore, cold waters | Rare |
| Saltmere Herring, Copper Bream | Shore, mild waters (woodland, temperate coast, swamp) | Common |
| Mud Eel | Shore, mild waters | Uncommon |
| Ghost Carp | Shore, mild waters | Rare |
| Sandfin Mullet, Reef Snapper | Shore, warm waters (desert, savanna, rainforest) | Common |
| Parrot Wrasse | Shore, warm waters | Uncommon |
| Sunscale Grouper | Shore, warm waters | Rare |
| Silver Mackerel, Bluefin Bonito | Off the deck | Common |
| Lantern Squid | Off the deck, at night | Uncommon |
| Pale Swordfish | Off the deck | Rare |
| Gilded Albacore | Off the deck, in a school | Rare |
| Moonscale Eel | Anywhere, at night | Rare |
| Storm Marlin | Off the deck, in a storm | Legendary |

## The Angler

| Call | Choice |
|---|---|
| Who | Wenna Brack, the Angler, at a counter on Overlook's quay |
| Her counter | The quay below the hub is seen and never walked, so her counter stands on the seaward walk at the parapet over it, between the benches |
| The rod | She gives it as the player first opens her counter, saying so |
| Her trade | Fish turned in, each ware priced in kinds of fish: the common in tens, the rare by the one |
| Her wares | Unique furniture for a home or the cabin (mounted fish, a net hung with floats, a tackle chest, a ship in a bottle, a jar of lantern squid); ship dress (a paint, a stripe, a canvas and a pennant); shaders; an emblem with its banner; rod skins; and a title for a catch of every kind |
| The uncommons and the legendary | The uncommons in fives; the Storm Marlin, the one legendary, by the one, as the rares |
| What each costs | Each ware takes two to four kinds, its fish from the waters its look belongs to: the Mounted Storm Marlin a Storm Marlin and a Pale Swordfish, the Jar of Lantern Squid ten Lantern Squid, the Moonscale dye and rod a Moonscale Eel ([[Fishing]], `content/fishing/angler.json`) |
| Held once | Every ware, the rod's skins too, is held once; one held shows "Held" and is asked for no more |
| Her refusals | Away from her counter as every counter's, a ware held already as a cosmetic kept, and one new: "Not enough fish." |
| The furniture | Each piece stands on the floor, as every unique piece does: the mounted fish on a plinth and on a board on a post, the net on a drying frame; the jar's brine lights the room as a lantern |
| The ship dress | Deepwater paint, the Scale Band stripe, Netmender's Canvas (sailcloth and net-green on alternate cloths) and the Leaping Fish flag (a white fish on deep blue), the pennant being the ship's one flag |
| The shaders | Herring Silver, Snapper Red, Kelp and Brine, and Moonscale, whose shimmer is a pale band sweeping across it on the slant, raising the steps it lies on |
| The emblem | The Angler's Mark: a fish leaping at the hook, its line straight down to it, on a quay at dawn behind its banner |
| Rod skins | Driftwood, Brass-Bound, Whalebone, Lacquered Red, Gilded and Moonscale, worn from the Appearance screen's Rod row as a dye is; the float is the skin's own too, and others see the skin worn |
| The title | Angler, its seal Every Water, one triumph: land one of each kind; fish kept before it count once their gear is next earned |
| A trade's sound | The counters have none beyond the hold's, so hers has none |

## The Tithe's tenth

| Call | Choice |
|---|---|
| Who hails | A Tithe ship of Minor or Major rank that comes for a player hails first; an Elite or greater comes on as before |
| No mercy | A ship whose voyage is set for Overlook is never hailed ([[The Grey Tithe Take a Tenth, and Overlook Does Not Pay]]) |
| The hail | The Tithe ship heaves to off the player's bow and names what it would take; the player has 30 s to pay or refuse |
| What it takes | A tenth, rounded down, of the Aurem and of every count carried: materials, ship materials and fish. Items and Vestiges are never taken |
| Paid | The ship sails off, and no Tithe ship hails that player again for ten minutes |
| Refused, or silence | The fight begins, as a ship that refuses is taken whole |
| Run | Sailing off is running: the ship gives chase and fights if it closes, and gives up once it loses sight of them |
| Hailing range | 1200 m off the player's bow: well within the ship's sight, outside its guns' 750 m; by night, when it sights them only within its night sight, it hails as it would have met them ([[The Tithe's Tenth]]) |
| Which ships | Only a ship the sea's rolls send levies the tenth; one stood by hand (the strike's, an event's, the lesson's hulk) comes on as before |
| Bound for Overlook | A voyage whose course ends in Overlook's home waters |
| The ten minutes | Kept by account on the sea's clock, so a rejoin keeps them; the ships that hail let the player be meanwhile: they come for others, and one that meets them sails off |
| Every count | Fragments, Essence, Fruit of Dagon, Shapes, each island's resource, each ship's material and each kind of fish; a count under ten gives nothing; a fish's record is kept |
| Running | Any course set while hailed, never a stop or a turn at rest; the ship gives chase bold and gives up past its sight (`sight_for`), telling the player |
| The card | "The Tithe hails you", the ship's signal ("heave to and pay a tenth") in place of a spoken line, each count, the seconds left, Refuse with Escape and Pay with Enter; its horn two long blasts on the game's own synthesiser |

## Derelicts

| Call | Choice |
|---|---|
| What | Barren shipwrecks adrift in hostile water, hulls of the game's own ships stripped, holed and listing, made in Blender |
| How many | Rolled as the islands are, rarer: at most one near a ship, fading once nothing holds it for ten minutes |
| Boarding | The ship at rest within 40 m asks "Board the derelict?"; yes goes below into its dungeon |
| Inside | A dungeon style of its own, the hold: decks, holds, a gun deck, the orlop, a flooded bilge and the captain's cabin, its pieces made in Blender as the dungeons' are |
| Who is aboard | A Tithe salvage crew and the wildlife that nests in a wreck; the salvage crew's master in the captain's cabin |
| What it holds | The dungeon's cache and hidden vault as every dungeon's, ship materials, and a chart one time in three |
| How rare | Every 10 s a ship with none within 8 km has one rolled at 0.04, 3 to 7 km off: about one every four minutes sailed in open hostile water; 48 at most at sea ([[Derelicts]]) |
| Where | Hostile water past home waters, 3 km clear of coasts and islands, 8 km of another derelict, 1.2 km of every ship, 340 m of every course and lane |
| Its looks | Each of the four hulls in two looks: masts snapped, holed, no canvas or flag, listing 8 to 15° and settled low; its seed's last bits draw its hull and look |
| Adrift | Drawn drifting up to 6 m round its place and swinging 10° either way, riding the swell; never under way |
| Boarding | A click within 120 m of it, or L within 40 m; yes sails the ship alongside, 18 m off, and goes below once it lies at rest within 40 m; leaving puts the player back aboard beside it, the ship parked there meanwhile |
| Its name | The hold's room is `sea-derelict-<continent>-<seed in 8 hex digits>`, its tier after it as a sea island's dungeon's; the place is named as dungeons are, a wreck, a hulk or a derelict ("The Drowned Hulk") |
| Its rooms | Decks 5 to 12 cells by 2 to 3, holds, square cabins, all straight-sided; the companionway, berth deck, cargo hold, ballast hold, orlop, sail locker and salvage camp, its rooms of dread the rats' nest and the drowned berths, its end the captain's cabin; its landmarks the Gun Deck, the Flooded Bilge and the Captain's Cabin's stern windows, the last in its end room |
| Its look and air | The game's own timber pictures, sea-stained oak and tarred grey; a dim sea-grey light; the ship's own sounds (its timbers, its hull creaking and slapping) and the Breach's pool and groan, no new recording |
| The master | The Salvage-Master, a Grey Tithe Boss fighting in Corvane's phases as the wardens do, with a steel sword and a dagger; a new type of the roster, as no Boss of it fits a salvage crew's master; no Elite Dungeon's seals or Court |
| Who is aboard | Deckhands, Hookmen, Pistoleers and Bosuns at the water's levels; one band room in four the wreck's rats or spiders |
| The pay | At the cache: three common ship materials of four to seven, Heartwood one time in five, a module one time in four coloured as an Elite's, and the chart one time in three |

## Storms

| Call | Choice |
|---|---|
| Where | Wherever the sky's storm runs high: the storm drawn overhead is the storm at sea |
| Seen coming | From 20 km, a dark tower of cloud with rain hanging under it and lightning inside; the held map shades the storms within 30 km |
| Inside | The swell rises, the wind and rain come up and lightning strikes near; the hull and canvas wear slowly, and a close strike hurts the ship |
| What it washes up | A find bobs up near a ship inside every 60 to 90 s: ship materials, Heartwood more often, now and then a module or a chart; the Storm Marlin bites only there |
| Home waters | A storm there is drawn and felt but hurts no ship |
| How high | The sky's storm past 0.5, the Storm Marlin's own: over a day about one part in eighty of the sea, and a storm within 20 km of a ship about one time in seven ([[Storms at Sea]]) |
| The swell | The sea state is the world's or the storm's, whichever is higher: none under 0.3, rough at 0.5, a storm's sea at 1, blended |
| Wear | 1% of the hull and 1.5% of the canvas a minute inside; a bolt of the sky's lightning to the sea within 1.2 km takes 6% and 10%; a storm leaves a quarter of each at least, so a minute's crossing costs a little and ten minutes sitting in one about a fifth of the hull and a third of the canvas |
| Finds | Each 60 to 90 s inside, past home waters and out of a fight, 40 to 120 m from the ship: a bundle of wrack holding two lots of 1 to 3 common ship materials, Heartwood one time in five, a module one time in twelve (a Major's colours), a chart one time in sixteen |
| Sighted | Looked for every 5 s round each ship, out to 20 km; told once which of the eight ways it lies, again only once none is in sight |
| Seen far off | The six nearest storms within 24 km, from a grid 64 km a side sampled every 3 s; a tower from a base 700 m up to an anvil 7.5 km tall at the threshold and 12 km at the strongest, rain shafts under it, lit from within by the strikes under it; it fades inside its own radius as the deck overhead takes over |
| The held map | Each storm within 30 km shaded in slate, hatched with rain and ringed by a broken line |
| Heard | The sea's own ambience: its wind, rain and thunder already follow the sky at the eye |

## Sea strikes and public events at sea

| Call | Choice |
|---|---|
| The strike | The Grey Tithe's flagship, Captain Brannoc Thule's Frigate, with a Brig and a Schooner at its side, at a place in the Tithe's waters that moves each day |
| For a fleet | Every player who sails in joins the fight, up to four ships |
| Its fight | The escorts first; at half its hull the flagship calls two more; sunk or struck, it leaves the strike's chest for each player who fought |
| Its pay | Vestiges, ship modules, ship materials, and a unique piece of furniture of its own, its first each week paying more |
| Events at sea | Scheduled as the land's, in each Tithe water by turns: a convoy to sink before it makes port, and a merchantman of the houses to save from Tithe guns |
| Taking part | Sailing within 2 km for 30 s, or firing on an event's ship; paid as the land's events are |
| The strike's waters | The Sunscorch Coves on even days, the Rimeholt Deep on odd; while that island waits for its name and its sea is locked, the Tithe's sea past Overlook's home waters. It stands 8 km clear of every coast and 6 km clear of every lane, its escorts 600 m off it ([[Sea Strikes]]) |
| Its ships | Bold, of the water's top level raised to the sea's tier, seen from 4 km; left afloat when their players all leave, they stand where they were left, keeping their hulls, those the flagship called with it |
| Joining together | Only those whose fight would be the strike's (a player joins the first fight near them) count to its four; players who come on in the same tick join together, or none of them does where they would pass four; one left out is told once while near "Four ships fight the flagship already. The fight is full." |
| The flagship comes in | Once both escorts are sunk or struck, 650 m from the nearest of its players; it calls a Brig and a Schooner, once |
| The strike's chest | Once a day per character: a Boss's kill's drop, three common ship materials of four to eight, Heartwood one time in two, a sure module coloured as a Boss's, and the Flagship's Stern Lantern the first time; the week's first pays the drop and the salvage twice. It lies 10 minutes and opens for its player as it goes |
| Its unique piece | The Flagship's Stern Lantern: the flagship's great lantern of amber glass in a gilt six-sided cage under a dome and finial, on a timber post |
| Its words | "Sea strike", "Captain Brannoc Thule's Frigate", "Sink the escorts. The flagship holds off", "Sink or take the flagship", "Sea strike won"; the toast "Thule's flagship is taken"; on the held map "Sea strike: the Tithe's flagship" and the time until it moves; the Journal's row under Today |
| Its music | The sea fight's own; no music of its own |
| The events' clock | One every 30 minutes in each water, the Rimeholt Deep 15 minutes after the Sunscorch Coves; 8 minutes each, heroic within 5; result 12 s |
| The convoy | A laden Tithe Brig (the Fluyt is not built), a Schooner ahead and two Sloops on its quarters, sailing the last 2.9 km of a lane to its water's port at 7 m/s; a port in a locked sea is made as the convoy passes out of the sea players sail. Its laden ship sunk or struck wins it |
| The merchantman | A Brig of the houses 4 km farther out along the same lane, under a Tithe Schooner and Sloop; their fight runs alone until a player comes within 750 m. Until a player is counted in, its own fire does its attackers no harm: it holds and is worn down, so with no help it sinks and the event fails. All its Tithe ships sunk or struck with it afloat and a player counted in wins it; saved, it sails for Overlook |
| An event's chest | Tier 1, or 3 heroic, as a land event's; lies 10 minutes where it ended, opened for its player as its time is up, dropped if they have left the sea |
| Seen at sea | The banner within 4 km of its middle, the status line's word within 8 km, its red ring on the held map; the strike's pennant and ring likewise |

## Islands

| Call | Choice |
|---|---|
| Signs | Smoke stands over a guards' camp, the Tithe's flag flies over an island they hold, a beacon burns over a storehouse, and a reef wreck lies off a cove whose wrecks hold a module; each is seen from 6 km and more |
| On the map | A found island's mark names its kind |
| The storehouse | An island kind of its own, one in sixteen: a walled yard of the Tithe's with a storehouse, its flag and beacon, guarded more heavily than an isle; its hoard opened once by each character, paying Aurem, ship materials, materials and now and then a module or a chart |
| Charts | Found in derelicts, sea dungeons, storehouse hoards and storms; up to three held; each marks one place at sea and what is buried there |
| The chart's island | Stands for its holder at the chart's place once they sail near, and is held while they are |
| Digging | E held at the chart's mark digs up the cache |
| Wrong charts | One chart in four is wrong: half mark an island that is not there, half mark a spot where nothing is buried |
| The storehouse's rate | Of the one seed in eight that is not a cove, the second draw's middle half makes a storehouse, so a ruin or a quarry drawn low or high keeps its kind; ruins and quarries are one seed in 32 each |
| The yard | A palisade 35 m a side on a pad at the hill's top, its gate facing the landing's strand; the storehouse at its back with the hoard inside, the beacon's tower and the flag in its front corners, the guards' fire with two tents, crates and barrels along its sides |
| The storehouse's guards | Five led by a Reeve at Elite before the gate, four in the yard, three at the beacon's foot |
| The hoard's pay | A vault's Aurem and four to six of the island's resource, three common ship materials of four to seven, Heartwood one time in two, a module three times in ten coloured as a Miniboss's, a chart one time in three; no Vestige |
| Signs' reach | The flag, the storehouse's pieces and a reef's wreck are drawn as far as an island (20 km); smoke climbs some 75 m over each camp fire and beacon, drawn as far; a beacon far off is a point of flame and its light over the tower |
| The isle's flag | On a pole at the end of its camp's palisade |
| The reef wreck | Off the beach to one side of the landing under waist-deep water, inside the shallows walked to; its salvage two common materials of one to three, Heartwood 5 in 100, always a module coloured as a Major's |
| A chart's place | Set by the sea once the chart reaches it, 12 to 30 km from the holder's ship, clear as a rolled island is; rolled islands keep 3 km off it |
| The wrong chart's word | Spent when its holder comes within 2 km of the empty sea: "Nothing here. The chart was wrong." |
| The cache's place | A place of every island on its own draw, inland, 15 m from every other place; the mound shows only to the chart's holder, and the chest comes up opened where it stood |
| The cache's pay | A dungeon chest's Aurem and more, two to four of the resource, a Vestige one time in three in an Elite's colours, two common ship materials of two to five, Heartwood one in four, a module one in five |
| A chart's seed | Never a storehouse's: a cove or an isle |
| A chart opened | Its card shows its island's coast on aged parchment, the X at its cache, a compass rose and "A buried cache"; a wrong chart looks true |
| The fourth chart | Posted as "A chart. You held three already." |
