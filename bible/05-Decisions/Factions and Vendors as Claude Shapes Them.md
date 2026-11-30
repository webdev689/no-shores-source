---
type: claude-calls
date: 2026-11-20
status: in force
---
# Factions and Vendors as Claude Shapes Them

The owner handed this round over: "Please take this on with autonomy, be as detailed as possible, and come back when
this is 100% finished". What the owner decided is in [[Three Factions Keep the Arts, After Destiny 1]],
[[Overlook's Keepers Are the Mage, the Smiths, the Tailor, the Tack and Shape]],
[[Elder Maren Hale Welcomes the Player to Overlook]], [[Only Overlook's Social Space Opens for Now]],
[[The Character Page Opens Appearance From an Icon Button]] and
[[Each Faction Sells Gear of Its Own, in Its Own Colour]]. Everything below is Claude's, made under that word and the
owner's later "Do a comprehensive audit and detailed pass", and the owner may change any of it. The numbers live in
`content/gear/factions.json`, `content/arts/arts.json` (`levels`) and `content/gear/cosmetics.json`, which the rules and
the page both read.

Replaces in part [[Arts and Loadouts as Claude Shapes Them]], [[Gear as Claude Shapes It]],
[[The Face Is Mended Whole, and the Gauge Counts Upgrades]] and [[The Roster and Emblems as Claude Shapes Them]]: who
sells the weapons, the armour and the Ammo crate, where a Vestige opens, the factions' capes, and where emblems are
had.

## Destiny 1's factions, and what came over

Destiny 1 had three factions in the Tower (Dead Orbit, Future War Cult, New Monarchy), each with a vendor. A Guardian
pledged to one at a time for 2,500 Glimmer, at most once a week; while pledged and wearing the faction's class item
(a cloak, mark or bond), the reputation they earned in activities went to the faction. Each rank of reputation unlocked
more of the vendor's wares (class items first, then legendary armour at rank 2 and weapons at rank 3), and from rank 3
each rank reached left a package of legendary gear and materials; rank 25 opened a quest for an exotic class item. In
The Taken King every rank took the same reputation and ranks went on without end, each leaving a package collected
from the vendor. Sources: Destinypedia's Faction, Reputation and Dead Orbit pages; Fextralife's faction pages.

| Destiny 1 | Overlook |
|---|---|
| Three factions, one vendor each in the Tower | Three factions, one for each Art, each a counter in Overlook's plaza |
| Pledge for 2,500 Glimmer, once a week | The first pledge free; a switch 2,500 Aurem, at any time (the owner's "at any time") |
| The class item worn sends reputation to the faction | The cape worn, while pledged to its faction, earns it reputation from every kill: as much as the kill's XP |
| Ranks of even reputation, without end (The Taken King) | A rank every 10,000 reputation, without end (the owner's "isnt capped") |
| Ranks unlock wares; packages from rank 3 | Rank 1 keeps the faction's emblem, rank 2 its dye, and from rank 3 each rank leaves a package at the counter |
| Packages hold legendary gear and materials | A package: a Vestige at the player's level for a random slot, Rare or one in four Legendary from level 18, and 1,000 Aurem; refused while ten Vestiges are carried |
| Faction gear for Marks | The faction's cape for 2,500 Aurem, pledged only, one kept at a time; Legendary, level 1, so any level wears it |

Reputation is kept for every faction across a switch, as Destiny's was. A cape of a faction not pledged earns nothing.

Replaced in part by [[The Balance and Economy Pass as Claude Shapes It]]: a rank every 100,000 reputation, earned from
every deed's XP (kills, clears, chests, bounties) while the cape is worn; a package 2,500 Aurem and a Vestige, Legendary
one time in two from level 18; the cape 500 Aurem.

## Faction gear

Destiny 1's faction vendors sold legendary armour from rank 2 and weapons from rank 3, for Glimmer and Legendary Marks
(Destinypedia's faction gear list; the Destiny wiki's Dead Orbit page), and the armour was drawn in the faction's
look. The owner said yes to gear of each faction's own, "with its own unique color".

| Call | Choice |
|---|---|
| What | Each faction sells its cape, a full armour set (head, torso, arms and legs) and two weapons, a Melee and a Ranged: seven named Legendary pieces each (`content/gear/items.json`, `faction`) |
| The pieces | Stormcallers: Stormcaller Helm, Hauberk, Gauntlets and Greaves, Squallbreak (sword and shield) and Thunderstring (bow). Lamplighters: Lamplighter Hood, Vestments, Gloves and Boots, Wickstaff (staff) and Dawnflight (bow). The Veiled: Veiled Cowl, Coat, Grips and Treads, Hushguard (dagger and shield) and Nightpin (bow) |
| Ranks | Armour from rank 2, weapons from rank 3, as Destiny's; the cape to the pledged alone |
| Pledge | Armour and weapons need the rank, not the pledge: a switch keeps the reputation earned, so it keeps what that reputation buys |
| Prices | Armour 6,000 Aurem a piece and weapons 9,000 (Destiny's weapons cost twice an armour piece's Marks); no limit on how many, as Destiny's had none |
| Level | Named items are made at level 20, so a faction's armour and weapons are sold from level 20 (the room refuses them below it, the screen says "From level 20"); the cape stays level 1 and is sold at any level |
| Element | A faction's weapon rolls an element as it is bought, one time in two as any Legendary does |
| Perks | Each piece's layout is drawn from the traits its kind already takes, as the named Legendaries' are; its resource is its Art's island's in spirit: Windthistle for Storm, Sunstone for Divine, Mistbloom for Shadow |
| Never dropped | No Vestige, no package and no Shape offers a faction's piece; one dismantled gives back as a Normal piece, with the third of any Essence spent on it, so faction gear bought and broken makes no Essence |
| Its own colour | A colour no dye sells and no other faction's gear wears, each chosen on the game's palette, which has no violet or indigo: the owner's three ([[Each Faction Sells Gear of Its Own, in Its Own Colour]]), named Squall (storm grey and silver, a storm blue in its upper tones for the accents) for the Stormcallers, Lampglass (gold in the shadows into white) for the Lamplighters, Nightveil (charcoal into silver, a faint cold violet since [[Faction Weapons Wear Their Colour and Roll Their Faction's Perks]]) for the Veiled. Each is four colours laid as a 16-step ramp and snapped to the palette, as a dye is (`content/gear/factions.json`, `gear.look`), and covers the whole piece by its light, so a guild's set drawn in its own colours takes it all; it takes the padding under the faction's torso and legs pieces too. Each piece is laid across its whole set's span of light, so it keeps one shade whatever else is worn, as the owner chose it ([[Each Faction Sells Gear of Its Own, in Its Own Colour]]); the cape wears the faction's dye |
| Over a dye | A faction's piece keeps its own colour whatever dye is worn; the dye takes every other armour piece. The owner's "its own unique color" is the gear's, so no dye covers it |
| Its look | The armour is drawn in a guild's set no other gear wears: the Stormcallers' in the fighters', the Lamplighters' in the mages', the Veiled's in the brotherhood's. The weapons are drawn in the faction's metal (elven, silver, ebony), and their colour covers the bows, the staff and the shields whole by their light, as the armour's does; a sword's or a dagger's blade keeps its metal |
| First person | The gauntlets, the boots, the bow, the staff and the shield take the faction's colour in first person too |
| The screen | The faction's counter shows rows ARMOUR and WEAPONS to everyone, the pieces not yet earned dim with "From rank 2" or "From rank 3"; each card says the colour it is drawn in |

Replaced in part by [[The Balance and Economy Pass as Claude Shapes It]]: a faction's weapon costs 12,000 Aurem.

## The Arts' levels

| Call | Choice |
|---|---|
| XP | Every kill's XP goes to the worn Art too (before Scholar's share, which is the gear's), until its bar is full |
| Bars | Level 1 to 2: 8,000; 2 to 3: 16,000; 3 to 4: 32,000; 4 to 5: 64,000 (120,000 in all, as much as a player's own XP to level 11 on its slower climb) |
| Rising | At the Art's faction's counter, its bar full; no pledge needed. Level 2: 1,000 Aurem; 3: 2,500; 4: 5,000 and 10 Weapon and 10 Armor Fragments; 5: 10,000 and 2 Weapon and 2 Armor Essence |
| A core each level | Each rise owns one of the Art's six fragments of the player's choice; four by level 5 |
| Fragments owned | A Core slot holds only a fragment owned. The faction sells the others for 7,500 Aurem each, from its first rank (Destiny's rank-gated faction wares) |
| Power and duration | Level 1 to 5: 0.6, 0.7, 0.8, 0.9 and 1.0 of every spell's harm and healing, and of how long the Sunwell, the Duskraven and Dusk Daggers last, the buffs they give (Quicken's Haste, Momentum's and Resolve's Crit, Vanish's veil), Arc Lash's Charge, every Expose a spell or Overload gives, the Sunwell's Linked linger and Dread's seconds. Recharges, reaches and counts are as written. Level 5 is the Arts as they were |
| The Test Ground | Its player starts every Art at level 5 owning every fragment, and its panel sets any Art's level (a grant the Test Ground alone takes), so each spell can be tried at every level |
| Old characters | The owner's: every Art at level 1, owning the fragments their Cores held ([[Characters Made Before the Arts' Levels Start Every Art at Level 1]]) |

## The keepers and their wares

| Keeper | Where | What |
|---|---|---|
| The Mage | The alcove by the portico | Identifies Vestiges, free, as Destiny's Cryptarch decrypted engrams |
| The Armorsmith | Next but one | Six pieces of armour a day, three Rare and three Magic, at the buyer's level |
| The Weaponsmith | Next | Six weapons a day, two Melee to each Ranged, and the Ammo crate |
| The Tailor | Next | Six emblems a day, and four dyes a day of the twelve sold |
| The Tack | The last alcove on that side | Four horse pieces a day of the ten coats and bardings sold |
| The three factions | The other side, past the vault: the Stormcallers, the Lamplighters (Elder Maren Hale) between, the Veiled | Pledge, cape, packages, the Art's rise and fragments |
| Shape | One of eight places on the plaza, by the week | Four Legendary and two Atheric pieces a week, named items at level 20, 7 Shapes for a Legendary and 15 for an Atheric |
| The Postmaster | A counter of his own in Overlook's plaza (see "The mail") | The game's letters, each a lost Vestige or module, taken free |

Replaced in part by [[Ranged Picks Off and Melee Kills, After Vermintide]]: the Weaponsmith sells no Ammo crate.

The Harbourmaster keeps her alcove, and a chandler's stall stands last on the factions' side, for life; no other stall
stands in the arcades.

A smith's ware is asked by its place and the day it was shown, so one asked as the day turns is refused ("It is not
sold here today"), as a cosmetic of another day is, and none buys the next day's ware at that place.

Replaced in part by Claude's call under [[Dailies and Weeklies Follow Destiny 1, With One Abyss Dungeon a Week]]: a
keeper's day is the game's, from 09:00 UTC to 09:00 UTC, so every daily ware turns then ([[Activities]], "The clock").

## The mail

The owner's word is [[A Mail Vendor Keeps Lost Items and the Game's Mail]]: a mailbox for lost items and the game's
mail, which only the game writes. Destiny's Postmaster in the Tower held a player's lost items, twenty at most, the
oldest giving way unsaid as more came. Everything below is Claude's.

| Call | Choice |
|---|---|
| The keeper | The Postmaster, after Destiny's; his mark a sealed letter in the keepers' brass diamond |
| His voice | Dry and tidy, a sorter of what others drop: "Nothing posted here goes missing. I would know." No line for being short, as he sells nothing |
| His counter | One station standing free in the Watch Court of Overlook's hub, on its west side between the bounty board's landing and the west vault house, his keeper facing the court: more than 8 m from every counter, Shape's spots, the arrivals and where the board is read, and clear of the townsfolk's ways. A timber counter with two parcels, the keeper behind it, a rack of pigeonholes with letters under a lamp behind him. Overlook's alone, as the board is |
| What goes to the mail | What a player owned and would lose: a Vestige that lay out its two minutes, or still lay as they left (sent before their last save); a first clear's Vestige with the carried ten and the vault full; a Vestige in flotsam gathered with the ten full; a module salvaged with its slot's nine full. Ammo boxes, Ammo crates and materials past their most are not items and stay as before |
| A letter | Where what it holds came from, which the page says in words with why it came by mail, and the Vestige or the item; a module keeps its item, nodes and all |
| How many | 50 letters, more than the carried ten and the vault's twenty Vestiges together, few enough that a save stays far under the accounts' million characters. A 51st lets go the letter holding the least, the oldest of those, and the newest letter kept says so ("Your mailbox was full, so the oldest letter holding the least was let go."), the one before the 51st when the 51st held the least and went; a letter kept comes with its row in the Acquired feed |
| Taking | At his counter only, free: Take moves a letter's Vestige into the carried ten or its item into its slot's nine, numbered anew; refused with the game's own words while there is no room. Take all takes, oldest first, every letter there is room for and leaves the rest |
| His screen | Drawn by the game: LETTERS with how many of the 50 wait at its right, Take all, then each letter: the tile of what it holds with its card, its name in its rarity's colour, its words, and Take; in one column on a phone |
| The mark | His sealed letter over him beats while letters wait, as the owner chose in place of his ring ([[What a Player Can Use Wears Its Mark Over It]]); a letter coming is a row "Sent to the mail" under his mark in the Acquired feed |

## Shape and Shapes

| Call | Choice |
|---|---|
| When | Friday 09:00 UTC (Xûr's Friday arrival) to Sunday 21:00 UTC (Sunday evening), the same for every player |
| Where | Eight places on Overlook's plaza (`city::courtyard::visitor_spots`): by each of the four braziers, landward of the two outer benches, and before the portico's two ends, 32 m landward of the plaza's middle, off the townsfolk's lane. One a week, by the week's dice |
| Wares | Drawn evenly from every named piece of each rarity that a Vestige may open to, none twice in a week |
| Weeks | Counted from Monday 00:00 UTC |
| Shapes | At most 200 held. A kill at Elite (Rough) seas gives one 3 times in 100, at Abyss (Storm) 6 in 100; a Boss or Miniboss 2 and 4. None at Normal (Calm) |
| His level | His named pieces are made at level 20 and sold from level 20, as a faction's are; below it his screen dims them "From level 20", so no keeper sells a piece the buyer could not wear yet |

Replaced in part by [[Bosses and Dungeons Drop Items, Clears Pay, and Shapes Come From the Week's Abyss]]: no kill gives
Shapes; only the week's Abyss content does.

Replaced in part by [[The Balance and Economy Pass as Claude Shapes It]]: an Atheric's armour costs 13 Shapes and its
weapon 23, as Xûr's exotics cost Strange Coins; a Legendary 7.

Replaced in part by Claude's call under [[Dailies and Weeklies Follow Destiny 1, With One Abyss Dungeon a Week]]: his
weeks are the game's, from Tuesday 09:00 UTC, so his place and wares turn then; he still comes Friday 09:00 and goes
Sunday 21:00 UTC ([[Activities]], "The clock").

## Cosmetics

| Call | Choice |
|---|---|
| One catalogue | Dyes, coats and bardings in `content/gear/cosmetics.json`, kept and worn as emblems are, one of each kind worn |
| Starts | Dye "Own Colours" (each piece in its own metal and cloth), coat "Bay" (the horse as the forge draws it), barding "Bare" |
| Dyes | Twelve sold (five Magic at 1,000, five Rare at 2,500 from level 5 or 10, two Legendary at 5,000 from level 20) and three faction dyes at rank 2. A dye is four colours laid as a 16-step ramp, as the forge's metals and cloth are, and snapped once to the game's palette, so each view draws the same sixteen; each keeps ten steps at least and stands apart from every other. The palette has no violet, so the Veiled's dye is a dusky mauve and the second Legendary dye Heather, a dusky pink |
| Ramps | A dye's and a coat's snapped ramp never steps darker (a step the snap would darken takes the nearest kept colour no darker); Brine White and the White coat end at the palette's lightest neutral with a shaded top third. A faction's colour keeps its steps as snapped, as the owner chose it |
| Coats | Six sold: Chestnut, Dun and Grey at 1,500; Black and White at 3,000 from level 5; Palomino at 3,000 from level 10 |
| Bardings | The four the forge already draws over its horse (DFO's shop looks): Ember Plate, Wraith Mist, Dawnfire and Clockwork, 9,000 each from level 15 or 20 |

Replaced in part by [[Horses Are Items Worn in a Mount Slot]]: each coat is a horse, an item worn in the Mount slot;
no one starts with the Bay, which the Tack always sells.

Replaced in part by [[The Armour Shaders Are Gone Through One by One]]: the Tailor sells seven dyes, each from level
5; five others drop instead; each faction's dye is a very rare drop from its own packages, animated, and its second
rank gives a Legendary Vestige.

## The plaza's people

| Keeper | Dress |
|---|---|
| The Mage | An anole woman in a hooded purple robe |
| The vault keeper | A grey-haired human man in a white shirt, a grey tunic, breeches and tall boots |
| The Armorsmith | A human woman in chain and iron |
| The Weaponsmith | A felid man in leather |
| The Tailor | A human man in a white shirt and a red waistcoat |
| The Tack | A felid woman in a vest and riding boots, leather gauntlets |
| Stormcaller | An anole man in a blue tunic and cloak, steel gauntlets |
| Elder Maren Hale | An old human woman, white-haired, in yellow robes and a white formal cloak |
| The Veiled | A grey-haired felid woman in a hooded grey robe |
| Shape | An anole in a hooded grey robe, spoken of as he |
| The Postmaster | A grey-haired felid man in a white shirt, a blue vest, grey breeches and shoes |

## Locked social spaces

Only Overlook's social space opens: the bake writes every other city's social node locked, and its room takes no
player (`content/world/social.json`, which the page reads too). Sunspire's and Rimeholt's show over their island's side
as locked marks that say "Opens later"; the six desolate cities' (the owner's "desolate and destroyed", on #75) show no
mark and never open. Shape visits Overlook alone (its `shapeVisits`).

## The keepers' screen

| Call | Choice |
|---|---|
| One screen | Every keeper who deals with a player opens the same screen, after the owner's three references; the vault's two sides stand in its right column, under the vault keeper |
| The keeper | Drawn from the forge in their own dress, idle, facing the viewer, grown by whole pixels, breathing between the idle's two frames |
| Prompt | A counter's prompt is its keeper's title alone ("The Mage", "Shape") |
| Lines | One-line scenes, said in turn: four greetings, two thanks (the Mage three) and one for being short of the price a keeper (the Mage and the vault keeper none short; he thanks for each thing moved) |
| Voice | Through the world's sound, as the dialogue box's |
| Currencies | A faction's top shows Aurem and the four materials an Art's rise takes; the Mage's shows none |
| Countdown | "Stock refresh" for the smiths, the Tailor and the Tack (to midnight, UTC); "Leaves in" for Shape; none for the Mage and the factions |
| A short ware | Stays held to buy, red with "Not enough"; the room refuses it and the keeper answers |
| Shape away | "Shape is away. He comes on Fridays." |
| Back | The menu's Back press steps back as Escape does on every page: a page with a step of its own (a choice, a panel) takes it first |

Replaced in part by Claude's call under [[Dailies and Weeklies Follow Destiny 1, With One Abyss Dungeon a Week]]: "Stock
refresh" counts to the daily reset, 09:00 UTC, as the rules count it ([[Interface]]).

## Elder Maren Hale's welcome

Replaced by [[The Stranger Welcomes the Player, and a Quest Walks Them Round Overlook]]: the stranger welcomes the
player, and the opening quest walks them round the counters.

| Call | Choice |
|---|---|
| When | After the stranger has gone, on the first arrival after the story; leaving before she has gone forgoes it. Due until its last scene is said: a reload or a leaving takes it up from the scenes said on the next arrival (`overlook.welcome.said`), without the greeting |
| How | A walk, not a cutscene: she starts at the lane crossing nearest the player at least 15 m from them, out of their view where one is, and comes to them by the lanes, greeting a player off them from the lane point nearest them once they are within 6 m; then she leads them to the counters, the nearest stop first each time, speaking at each once they are within 6 m, then walks home. She keeps to the townsfolk's lanes, the counters' fronts and the parapet's lookers' line, round her counter's end clear of the arcade's columns. While she comes to the player she keeps coming, however far off; the left-behind minute counts only while she leads or waits |
| Played before | A browser that has played the story and holds no mark of the welcome is welcomed on its next arrival; a forgone welcome stays forgone |
| Ending it | Opening the Lamplighters' counter while she walks ends the welcome there. A player more than 40 m from her for a minute ends the walk: she goes home, and it stays due |
| Pace | Replaced by [[Elder Maren Hale Walks at Three Quarters of a Player's Pace]]; she stops 1.8 m before the player |
| Marks | No mark over a head, as the owner had every glyph taken off the speech; the HUD says "Follow" over her name past 6 m and clears it inside 5 m |
| Lines | In the dialogue box, as the epilogue's; the factions are "houses" in her mouth, and her last line invites a pledge without naming it |

## Appearance and the Art's screen

| Call | Choice |
|---|---|
| Your mount | The owner's "your mount" read as the one horse every player rides: its coat and barding are what is equipped, with no choice of horses |
| The button | A wardrobe mark (a coat on a brass hanger) with the worn emblem's sign in its corner, labelled "Appearance" |
| The display | The figure turning a view every 1.2 s, the horse still from the side under it, without its rider |
| Rows | Emblems five a row, dyes, coats and bardings eight a row, so all four show at 1280 by 720 |
| Worn | Set in brass with a brass corner; a dim piece's card says how it is had |
| A dye | Takes the armour's padding with the armour |
| A coat | Takes only the hide (the forge publishes no mane mask), so the mane stays grey |
| A barding | Over the horse's own texels where it lies no more than 0.15 m behind them, so its far side and its inside stay hidden; depth decides between it and the rider |
| The Art's level | Five pips by its name; the bar under the three diamonds; brass when full or at the highest |
| Before the room's word | Every Art shows level 1 with every fragment owned, so the screen locks nothing the room would allow |

Replaced in part by [[Horses Are Items Worn in a Mount Slot]]: the Appearance screen draws the figure alone, with Emblem
and Dye; the horse and its barding are chosen in the Mount slot.

## Saves

| Call | Choice |
|---|---|
| Keys a room does not know | A save keeps them, at its top and in its materials, Arts, allegiance, cosmetics, items and Vestiges, so a room rolled back to this round or later keeps what a later room saved; a room from before this round drops them ([[No Save-Keeping Lands on Main Before the Factions Round]]) |

## Refusals and cosmetics others see

| Call | Choice |
|---|---|
| Words | "You do not have that." and "You already have that." for a piece not kept or kept already, whatever it is; a fragment out of range is its own refusal, "There is no such fragment." |
| Others' view | The room is the word on the cosmetics others see: it relays each dress with the dye, coat and barding the character wears, none for a start piece; a change reaches others on the dress's own turn |
| Others' colours | Of the colours a dress lays by layer, the room keeps a faction's only on the layers of that faction's pieces worn (the pieces' sets as the page names them), a faction's dye only on its cape worn, and a dye the player keeps on any layer |

The owner's answers on it:

- [[The Mystery Is Called the Axis, the Keepers Are Named, and Each Bounty Carries a Line of Its Tale]]
- [[The Story's Mark Stays With the Character, the Page Plays Online, and a Join Reaches Any Landmass]]

Replaced in part by [[The Text Pass as Claude Makes It]]: a refusal names only its reason ("No such fragment.", "Already
pledged.", "Rank too low."); a full mailbox's letter says "Mailbox full: an old letter was let go."; the keepers' roles
and words are one short line each. Shape away reads "Away until Friday."; a piece not kept or kept already, "Not owned."
and "Already owned."

Replaced in part by [[The Emblems Are Gone Through One by One]]: a faction's emblem is a rare drop from its packages,
no longer kept at rank 1.
