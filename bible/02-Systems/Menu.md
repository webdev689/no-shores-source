---
type: system
status: live
code:
  - client/src/game/journalPage.ts#Journal
  - client/src/game/journalTimers.ts#timersNode
  - client/src/game/journalWords.ts#questCardsOf
  - client/src/plus/journalArt.ts#bannerSvg
  - client/src/game/journalIcons.ts#iconSvg
  - client/src/game/compendium/compendiumPage.ts#Compendium
  - client/src/game/compendium/titlesTab.ts#TitlesTab
  - client/src/game/compendium/collection.ts#sectionsNode
  - client/src/game/compendium/athericsTab.ts#athericSections
  - client/src/game/compendium/loreArt.ts#coverPixels
  - client/src/game/gearScreen.ts#characterOf
  - client/src/game/gearScreen.ts#itemDetailOf
  - client/src/game/gearWindow.ts#startGearWindow
  - client/src/game/characterPage.ts#characterPage
  - client/src/game/itemPage.ts#itemPage
  - client/src/game/itemPage.ts#Comparing
  - client/src/game/inventoryPage.ts#inventoryPage
  - client/src/game/acquiredFeed.ts#AcquiredFeed
  - client/src/game/menuPage.ts#MenuContext
  - client/src/game/menuPage.ts#PlainContext
  - client/src/game/menuPages.ts#shipPage
  - client/src/game/shipPages.ts#shipTab
  - client/src/game/gearHold.ts#Holds
  - client/src/game/gearNodes.ts#tileNode
  - client/src/game/gearNodes.ts#pictureNode
  - client/src/game/gearNodes.ts#growthNode
  - client/src/game/gearCard.ts#cardNode
  - client/src/game/gearShell.ts#screenNode
  - client/src/game/accountMark.ts#accountMark
  - client/src/game/gains.ts#gainsOf
  - client/src/game/uiSounds.ts#play
  - client/src/game/gearCards.ts#cardOf
  - client/src/game/gearCards.ts#wornFor
  - client/src/game/itemStats.ts#sheetOf
  - client/src/game/itemStats.ts#setItemRules
  - client/src/game/statBars.ts#statSheetNode
  - client/src/game/itemNodes.ts#nodeGrid
  - client/src/game/gearGlyphs.ts#growthSvg
  - client/src/game/gearGlyphs.ts#nodeGlyphSvg
  - client/src/game/itemShots.ts#itemMenu
  - client/src/player/itemPictures.ts#ItemPictures
  - client/src/player/itemPictures.ts#wornArt
  - client/src/player/iconFit.ts#fitIcon
  - client/src/player/iconFit.ts#shrunk
  - client/src/player/picture.ts#overlapped
  - client/src/game/accountTab.ts#AccountPanel
  - client/src/game/settingsPage.ts#Settings
  - client/src/game/graphicsChoices.ts#keptChoice
  - client/src/game/rosterTab.ts#RosterPage
  - client/src/game/rosterPanel.ts#panelParts
  - client/src/game/rosterRows.ts#actionsFor
  - client/src/game/playerDetails.ts#detailsNode
  - client/src/game/companyJoin.ts#companyJoin
  - client/src/game/appearanceButton.ts#emblemCard
  - client/src/game/appearance/appearancePage.ts#appearancePage
  - client/src/game/appearance/appearanceDisplay.ts#displayNode
  - client/src/game/appearance/bardingTile.ts#bardingPicture
  - client/src/forge/cosmetics.ts#rampOf
  - client/src/player/elementGlyphs.ts#elementSvg
  - content/audio/sounds.json
  - client/src/game/quests/activeQuest.ts
  - client/src/game/compendium/kindGlyphs.ts
  - client/src/game/compendium/furnitureTab.ts
  - content/decor/unique.json
  - client/src/game/decor/piecePicture.ts
  - client/src/plus/sealShield.ts
  - client/src/game/compendium/compendiumShots.ts
  - client/src/game/compendium/loreForTests.ts
  - tools/uiShot.mjs
  - client/src/ui/interfaceSize.ts
  - client/src/game/desktopSettings.ts
  - client/src/game/gameplayChoices.ts
---
# Menu

The screen over the game where a player sees and manages their character, gear, journal, compendium, ship, company,
guild and settings, drawn by the game in the [[Interface]]'s kit.

## How it works

A screen over the game, after Destiny's ([[The Menu Follows Destiny, the Vault and Vendors in the Social Space]]):
the tabs Character (I), Inventory (O), Journal, Compendium, Ship, Social, Guild and Settings fill the top of its header,
each a whole number of pixels wide, their words at the names' size (the words' under 1100 px, or wherever one would not
fit its tab at the names' size);
keys on keycaps where the menu is wide enough, for the keys or the pad played last (the pad's button drawn as the key
strip draws it; none where the pad has none, as for Inventory); Guild opens the player's guild after Destiny 2's clan
screen ([[Guilds]]), with its Outposts page (each outpost's plan from above, a structure a block in its colour saying
its mark and tier as the key does, with its front, hollow while built and banded while it rises, the decoration as dots,
the key naming each by the law and each mark; the footprint's ghost green or red as one is placed, kept on the plot,
its words beside the plan; the grid one Tab stop walked by the arrows, which speak the ghost's words; the plan beside
the outpost's rows, its cells shrinking before that column would pass the room, and the building in a third column
where wide; the page scrolls with a More below chip, every word at the label step; for a founder or admin standing
there, a Decorate part listing each piece with its price and what the hall holds, whose choice closes the menu and
stands the piece's ghost a metre past its own reach before the player, green or red, turned with [ and ], placed with
the use key, let go with Escape or the pad's B, which then does nothing else) and
its Treasury page (the ledger in words in four columns, each as wide as its words), both headed and framed as the
Journal is ([[Outposts]]). The chosen tab is a lit brass press; a tab with something new on it (the Compendium, while a
chapter found waits unread or a title earned waits unseen) wears Destiny's small diamond at its top right, and its name
is read with ", new"; the arrow keys move between tabs. At the top line's right stands the account's mark, after DFO's
([[The HUD Drops Its Room Line, and the Account Mark Comes From DFO]]): a round well rimmed in brass with the player's
face in it, a hooded silhouette until their figure is drawn, and a gem on its rim, filled for an account kept with a
username or Discord and hollow for a guest's; pressed, it opens Settings at its Account tab. On the Journal its place is
DFO's timer hourglass in a sunk well, edged in brass under the pointer, which stands turned over while its timers are
down; pressed, or T, it drops the timers from the Journal's top
([[The Journal Holds the Quests, the Bounties at Its Side and the Timers at Its Top]]). Under them, the whole width of
the menu, stands the player's banner ([[The Menu's Tabs Fill Its Top, Its Banner Under Them]]): their emblem drawn to
the banner's width at four times its small cells (its fine drawing at twice, 96 px high), so it is never cut off,
their name, the title they wear under it ([[Titles]]), and their level, Prestige and Defense over it,
and their Aurem at its end, left blank on the Inventory, which shows it. Once shown it stays, though the room's word
goes; only its numbers wait for it. It unfolds as every window does; the world behind is dimmed, the pointer is free,
the game's keys and the HUD under it rest, and the focus stays within it, marked in white. Its window is modal: Tab, the
arrows and the pad walk only its presses, and Enter presses nothing under it; Escape or the pad's B steps back. A
focused press that goes (dismantled, worn, sold, moved) gives the focus to the one beside it, else to the chosen tab. On
a screen past 1440p the HUD's words stand at twice their size; the menu and its cards keep the 1280 by 720 layout's
sizes. Escape steps back: a page's own step first (the Roster's panel, a player's details), then an item's page, then a
slot's flyout, then the Art's screen, then the menu; with the room lost none of those is shown, and it closes the menu.
A tile the focus is given back to (an item's, the Art's diamond) is forgotten once it has it. Gear shows as the
player's room last sent it ([[Gear]]), built again only when that is new or the player moves within the menu, and
never while a press is held. Each press is an ask the room answers.

- **The footer** is one: the room's answer to the last press, read aloud as it comes, then what the presses and keys
  do here; at its right an item's presses on its page, Back while a flyout is open, else Close.
- **Pictures.** Every item is drawn from the forge: the figure dressed with it, less the figure without it, cropped. A
  loadout is the forge's large picture of what its hands hold
  ([[Weapons Are Forged Large for the Weapon Rows and Gear Screens]]): the right hand's level, its business end to the
  right, and a shield or a pair's second behind it at its left, at three quarters of its size, its middle on the
  first's top edge a fifth of the way along it. Each is dyed as the figure's layer is, a faction's colour too, and
  snapped to the palette; a greatsword shows its metal's sword. Until every piece in hand has a large picture, a
  loadout in one hand is its own layer drawn alone in the pose that holds it, so no hand hides its grip, and one in
  both (a pair, a weapon and shield) is what the figure gains holding it, on guard. An armour piece, a cloak or
  clothes is the forge's large picture of what it wears on the player's body
  ([[Armour, Cloaks and Clothes Are Forged Large for the Gear Screens]]): standing, seen from the front, its slot's
  pieces as one (a torso's cuirass and pauldrons, legs' greaves and boots, a shirt and what goes over it, breeches and
  shoes), a pair of gauntlets side by side, a cloak's collar, clasp and lining toward the eye; dyed as the figure's
  layer is (its metal, its dye, a faction's colour, the dye worn) and snapped to the palette. Until the forge publishes
  it, it is the figure's cut-out. Each is fitted to its place as
  Enhanced Plus fits its icons, and one larger than its place is shrunk by an area average, each screen pixel the mean
  of the pixels it covers, a large picture then cut at half cover and snapped to the palette again; an icon long and
  thin (a blade, a staff, a gun) is laid on its tile's diagonal, as Destiny lays weapons, so it reads, but never one
  the forge drew standing. Where
  the forge draws nothing of a piece, its slot shows its name's initials. A Vestige is its crystal, still and turned
  broadside, 18 pixels square (12 where it is drawn at 24), its halo see-through ([[Gear]], "Drops"). Each island's
  resource and the Ammo box are baked from Blender models at 18 cells, each resource mostly in its
  island's colour ([[Item Pictures]]). Currencies, nodes and elements are small pixel glyphs drawn by hand. The ship's
  glyphs are 24 by 24, as the Arts' emblems are, so a module shows a picture where a piece shows the forge's: its
  materials and modules baked as the resources are, its officers' posts drawn by hand, all lit from the top left. A
  baked or ship glyph shows only at whole multiples of its cells (36 for 18; 24, 48, 96 and 264 for 24).
- **Rarity** ([[Vestiges Are project-final's Crystals, and Physical Pictures Are Baked]]). Normal white, Magic green,
  Rare yellow, Legendary red, Atheric cyan blue; a Normal piece's frame is the kit's plain stone. A tile is Enhanced
  Plus's dark well, its bevel in its rarity's tones and its glow sunk inside; a card or page takes its rarity's band;
  pips mark it.
- **An icon shows its item's state, not words** ([[Text Is Plain]]): a weapon's element as its glyph in the top
  corner; a green gauge along its foot that fills as its nodes are bought
  ([[The Face Is Mended Whole, and the Gauge Counts Upgrades]]); and, once every node is bought, a gilded frame in place
  of the gauge, as Destiny 2's masterworks are.
- **Character.** The player's figure large in the middle, under two plaques side by side
  ([[Prestige Stands Beside Level on the Character Tab]], [[The Level and Prestige Plaques Show Their Numbers Alone]]):
  the level in brass and Prestige in pale steel, each its number alone, and under both the meter to the next level and
  what it takes; under the figure the Melee and Ranged loadouts' Attack and Defense
  ([[The Character Tab Shows No Fruit of Dagon]]). The Melee and Ranged loadouts, the cloak and the Appearance button
  stand to its left, under the worn Art's diamond, the armour to its right, each slot its item's picture with its names,
  the worn Art's diamond first, then the Weapons heading ([[The Weapons Heading Stands Under the Art]]) level with the
  Armour heading across, under the Mount slot, in the Art's row, so each row stands level with the armour's across from
  it; under the Ranged slot's, the ammunition left of its capacity ("Ammo 9 of 10"), or "No ammo" in the loss colour,
  at 22 where the menu is wide. A kind is named as the screens name it: Sword & Shield, Double Daggers, Great Axe. A
  slot's card shows as the pointer moves over it or the keys bring the focus to it; a click opens its flyout of the nine
  it may carry, toward the figure, upward from each side's two lowest slots, moved back inside the screen wherever it
  would run off it, at every size; a click there wears one, and F held over one dismantles it. A flyout closes once the
  mouse is off its slot and itself, a strip over the gap between them keeping it while the mouse crosses, or on a click
  or Escape ([[The Slot Grid Closes Off Hover, and the Inventory Shows Only Held Stacks]]);
  a key's focus in it goes back to its slot.
- **The Mount slot** ([[Horses Are Items Worn in a Mount Slot]]): the horse worn, its picture the horse in its coat
  from the side as the forge draws it, or a horse's head in grey while none is worn. Its flyout lists the horses
  carried, worn with a click and never dismantled (their cards offer no hold), and beside them BARDING, counting those
  kept: every barding, three a row, worn over the horse with a click when kept, each tile the horse worn in it (the
  bay's hide with none worn), its card and brass corner as the Appearance screen's. A horse's card names it and its
  kind (Normal Horse), with its coat's words and no level.
- **Appearance** ([[The Character Page Opens Appearance From an Icon Button]]). Among the slots stands the
  Appearance button: a wardrobe mark (a coat on a brass hanger) with the worn emblem's sign in its corner. It opens the
  Appearance screen in the page's place, as the Art's diamond opens the Art's screen, the focus on the worn emblem. At
  its left the display: the player's figure alone, its whole height, turning a view every 1.2 s through the forge's
  five views and their mirrors (still with less motion asked for), in the dye worn; no horse, which is the Mount
  slot's. The Character page's card for the button says so: "Emblem, Dye", and "Emblem and armour dye. Horse and barding
  go in the Mount slot." At its right, under engraved headings counting what is kept, EMBLEM (five a row), DYE (eight
  a row) and ROD SKINS, every one of the catalogues: kept pieces lit and worn with a click or Enter, the rest dim, each
  card saying how it is had ("Sold by the Tailor from level 5.", "Found very rarely in the Lamplighters' packages.");
  the worn one of each kind in brass with a brass corner. The Rod skins are the plain rod ("Every player casts with
  it.", always kept) and the Angler's six once bought, each the rod laid corner to corner in its colours; one worn
  asks the room to wear it (`wearRodSkin`), the plain rod as any. A dye's tile is its ramp over a cuirass; a barding's
  (the Mount slot's and the Tack's) the horse's head and chest wearing it, cut from 4 to 16 texels over the bare horse's
  ears so a crest shows and the head stays in. Hovering or focusing a dye shows it on the display before it is worn;
  after the pointer leaves, a piece keeps its preview only if the keys focused it. The display keeps the figure's
  pictures without coat or barding, and the barding tiles' horse pictures without the dyes, 96 at most, letting go of
  the least lately shown. Escape goes back to the button. On a screen 800 px tall or less the tiles are 52 px, so every
  row shows at 1280 by 720.
- **The card.** An item's name (its set's and its kind's, "Portwatch Helm", or a named piece's own; [[Gear]],
  "Names") on its rarity's band, its kind, pips and element; its picture in a sunk well (its initials while there is
  none) beside its main number large and its lines (level, Prestige, where it was earned); its fight numbers as rows
  ("The stats", below); a weapon's Craft or a module's intrinsic, then its chosen traits, each its glyph (an Atheric's
  own node's for the first) and its short line, a cost's in the colour of a loss under it
  ([[A Hover Card's Perks Are Their Icon and a Short Line, and Plain Text's Growth Is a Square]]); its words. A carried
  piece's card, a ware's, a vault cell's and a letter's are set beside the piece worn in its own slot, a module's beside
  the module fitted, a horse's beside none (`wornFor`): the main number's change and each row's in green or red, and
  under the number "Against your" the worn piece's name; never a piece beside itself, the same object, whatever its id.
  Along its foot what its presses do. Where the menu is wide, every card's words stand at 22, as the menu's labels do,
  in a card 440 px wide. It shows only for a pointer that moves or a focus the keys moved: a page built anew under a
  resting pointer, or a focus a click left, opens none over what the player looks at. Any other card of the menu (an
  Art's, a core's, an emblem's) keeps its icon over its number.
- **The stats** ([[The Inspect Panel Follows Destiny's Weapon Page, Its Stats Shown and Its Nodes Square]],
  [[The Inspect Panel as Claude Shapes It]]), as Destiny 1's weapon page draws them: each name in capitals set right
  against a bone bar on a faint track, its value beside it (`statBars.ts`), a page's bar 10 px tall (14 at the larger
  words) and a card's 6 (8). The numbers are the room's own, asked of its rules through the combat rules' WebAssembly
  once the game has them (`setItemRules`, `itemStats.ts`; [[Gear]], "Stats"), each trait the item gives trimming them: a
  Melee weapon's Damage, Speed (the seconds a swing takes), Reach (the weapon's own), Mitigation (the share of a blow
  its raised guard stops), Grace (what a blow takes of a foe's) and, where a trait gives one, Mend on hit (what a blow
  it lands mends of the wielder's), a count with no bar; a Ranged one's Damage (its aimed shot), Range (how far its
  shot strikes whole), Ammo, a count with no bar, Reload (the seconds from one shot to the next, a pair of pistolets'
  once both have fired), Quick shot, Grace and Pace aiming, each by its number alone, no tier's word shown
  ([[Each Weapon Type Is Rated in Tiers, and Players See Its Stats]]), a time's bar growing as it quickens and the
  shorter time beside another the better; a weapon that moves the body while it is drawn (its finish, Heavy Head's
  slower mending), or one set beside it that does, Grace back, Dodge mend and Grace held, each it moves, after them;
  an armour piece's or the cloak's Grace back (a second, resting), Dodge mend (a perfect dodge's), Grace held and
  Healing, more better on every row ([[The Inspect Panel's Hints Are Plain Verbs, and Impact Is Damage]]). Nothing
  stands under a weapon's rows ([[A Weapon's Page Shows No Box Under Its Stats]]). A bar is the most any kind of its
  loadout reaches with no traits and three tenths again (a body's own number and three fifths again, Pace aiming the
  whole pace). Beside another item or another choice of nodes, the part both share stands in bone and what changes past
  it in green where it is better and red where it is worse, solid either way, the change's words signed after the value
  as the two numbers are shown ("22.1 +1.1"). A horse and a ship's module have none, and before the rules come no card
  or page shows rows; rules that lay the numbers out otherwise than the page reads them give none, never misread.
- **An item's page** lies over the menu, as Destiny 1's weapon page does. Its head is the item's tile (its picture,
  element and gauge, gilded once full), its name large and its kind, level, pips and element, on a band of its rarity
  fading to the right over a rule of it. Under it, at the left, its words, upright and faint, over a rule; Attack or
  Defense large with its element's glyph and its Prestige under it, level with the middle of its rows beside it, or
  over them where the column has less than 340 px across beside the number for them (480 at the larger words); the
  node grid, "Hold, Buy" and "Click, Choose" over it; and its perks. A weapon's Craft, its kind's or an Atheric's own,
  heads them, its glyph 48 px (twice a perk's), its name, "Craft: always on" and its words whole, a rule under it
  setting it apart from the rest ([[Every Weapon Type Has a Craft, and an Atheric's Own Replaces It]]; [[Gear]],
  "Crafts"). An Atheric module's intrinsic heads them as a perk does, marked "Intrinsic: always on"; an Atheric's own
  node's perk stands first of the rest, marked and dimmed until it is chosen, never listed twice; a perk that gives and
  takes has its cost on a line of its own in the colour of a loss. That column is half the page
  across, 460 to 600 px (780 at the larger words), and scrolls, its foot fading into the page. At the right the item
  drawn large on a lit floor, as large as its place lets it stand whole, up to 760 px. Each node is a square tile of
  the kit's stone with its kind's glyph (an Atheric's own a square with square rays), never a circle: sunk while
  locked, a square band round its edge lit clockwise from its top's middle as far as the item has grown toward it
  (`growthSvg`); edged in brass when it can be bought; dim, and not held, while the player has too little to buy it;
  its glyph brass once bought; set in brass when chosen. Every node takes the pointer and the keys, locked or not, so
  its card says why. A node is bought by holding it and one bought is chosen by a click. A node hovered, or focused by
  the keys (over one under a resting pointer), that is not chosen shows on the rows what choosing it would change,
  and the main number then shows no compare. The rows keep the room of the most any of the item's nodes would show
  (Mend on hit, a finish's body rows), empty where they show none, so a node hovered never moves from under the
  pointer. Its card stands beside it: its name and its state (Chosen, Bought, Locked,
  or "Not enough Aurem" in the colour of a loss where the player cannot pay; none where it can be bought), along its
  foot its press in a word ("Hold, Buy"; "Click, Choose"), its words, "Replaces" the perk chosen in its column, and
  until it is bought each thing it costs (Aurem, the item's fragments and Essence, its island's resource) with its
  glyph, what the player has over what it asks, enough in green and short in red; a locked one says, in its own words,
  that its square fills as the item, or an officer, is used; a ship's module's and an officer's nodes say their price in
  words. With a piece worn in its slot (a carried or vaulted piece's page) the footer offers Compare, and C (the Compare
  control, rebound as any is, not with Ctrl or Cmd) does the same: the worn piece's card stands in the art's place
  under "Worn", scrolling where it is long, the art's place kept (a hold still charges it) and the page beside it as
  it was; the rows and the main number show what this piece changes over it, and the press reads "Compare: on" while
  it shows, kept from page to page until the menu shuts. Its presses go to the footer, Back first and what wears the
  piece last, which wraps them onto a second line where they do not fit: wear it, take it off, put it in the vault or
  take it out (at the vault's counter), and, held, dismantle it (never a horse, on its
  page, its vault cell or its flyout).
- **Inventory.** Aurem and the Shapes held along the top, each named under its count; under it the Vestiges carried,
  "Vestiges 3/10" over ten places in two rows of five, as Destiny 2's engrams stand
  ([[The Inventory Keeps Vestiges, Holds Charge, Gains Show and the Menu Sounds]]), an empty place a dark Vestige, a
  click opening one at the Mage; then shelves, each counting what it holds: Consumables, and Materials, the Weapon and
  Armor Fragments and Essence first, then the islands' resources, then the ship's Timber, Canvas, Iron and Heartwood
  ([[Bounties and Quests Taken Show as Pickups, Ship Materials Join the Inventory, and the Tracker Fades]]). Each shelf
  is a grid as Destiny's is: each thing a stack in a cell with its count, shown only while one is held, then empty
  places to the end of its row of ten, the Materials' to thirty at least. Last is Skills, which counts nothing: a row
  for each life skill, "Forestry 34 · Apprentice" over a bar of its XP into the level and the XP to the next, its card
  what it works with which tool, where it is found, what it gives and what its level does for a gather
  ([[Life Skills]]).
  Consumables holds the Fruit of Dagon; a Fruit is held (its hint "Hold, Use", a plain verb as
  [[The Inspect Panel's Hints Are Plain Verbs, and Impact Is Damage]] has it) to grow every piece worn, and offers
  nothing while nothing worn can grow, when it says so
  ([[A Fruit of Dagon Is Used From the Inventory and Grows Everything Worn]]). The gear is on the Character page
  alone.
- **Holds.** What cannot be undone is held. As a press is held, what it acts on charges: a wash of its rarity rises
  through a tile, and its picture quivers toward the end, as Destiny's dismantle does. A piece is held
  longer the rarer it is: 0.6 seconds for Normal up to 1.8 for Atheric. Once it acts, a dismantled piece breaks
  into shards of its rarity and a fed one gives off a ring; let go early, nothing happens. F dismantles the carried
  piece last pointed at or focused; with Ctrl, Cmd or Alt it is the browser's key. Moving the pointer off the piece,
  the focus leaving a press held by Enter or Space, or leaving the window, lets go.
- **Acquired.** What the player gains shows at the right of the screen, in play and over the menu alike, as Destiny
  shows a pickup: a row each, its picture in a well of its rarity, its name and how many; every dye or barding
  newly kept among them, a horse as any item, and a ship or a ship's dress newly kept ([[Shipyard]]). Rows slide in,
  stay four and a half seconds and fade; a gain like one still shown adds to its row; six stand at most. Each batch
  chimes once, for its rarest gain. Over the menu the rows stand low, above its footer and under a hover card. A room's
  first word on the gear is not a gain, nor what changes in the ten seconds after it, while the player's own character
  is claimed. Ammunition an Ammo box gives back shows as "Ammo" and its shots. Letters newly in the mail show as one
  row, "Sent to the mail" and how many, under the Postmaster's mark; a letter taken is not a gain, though what it held
  is. A Normal piece a kill, a chest or a clear gives in a Vestige's place shows as its item's row, as any item new to
  them does ([[Gear]], "Commons drop as themselves"). A chest opened in a patrol or a dungeon shows as "Chest", a
  dungeon's vault's as "Vault chest", and a container searched as "Searched the" and its kind, under its mark and with
  no count, over the Aurem and the resource it gave (`gainsOf`;
  [[Chests and Searchable Containers as Claude Builds Them]]): told once the room names it as the last find it paid the
  player for (the gear's `opened`), so a chest that moved on is no gain. A bounty taken at the board shows its name
  under its poster, an Atheric quest newly held its Atheric's name in the Atheric colour under the passages' lamp, an
  Atheric quest's find (all but the cold lantern, told in its passages) and each piece of one newly held its name the
  same way, with its words in a notice at the foot ("Storm-Split Stave", "Bowwood split by lightning...";
  `athericFinds`, [[Quests]], "Atheric quests"), and
  a quest acquired from its keeper its name under its road's banner, each with no count, as the Journal shows them
  ([[Bounties and Quests Taken Show as Pickups, Ship Materials Join the Inventory, and the Tracker Fades]]); a quest's
  notice at the foot stands too. Currency, XP, each faction's reputation ("Reputation") and an Art's XP
  ([[Material Nodes Stand Where They Are Dressed, Worked by Holding E]]) stand as short lines over the rows, as Destiny
  shows them: the count, its word where the icon alone is not enough, and its icon, with no band; five stand at most,
  apart from the rows' six, so a kill's lines never push its drops out. A life skill's XP is a line ("Fishing XP").
  An Art's level, a life skill's (its rank's word with it where the rank changed: "Forestry 25 · Apprentice"), one
  of an Art's cores, the ship's materials and a module gained are rows. Prestige is not a gain: it is what the armour
  worn is worth. At sea the feed reads the gear the sea sends (`Sea.gear`), which the menu there does not show: what a
  piece gathered held, the ship's XP from a sinking, an officer won, and a boarder's kills.
- **The ammunition counter.** While the Ranged loadout is drawn, its shots left stand beside the crosshair whenever
  that shows (aiming, or in first person, the pointer held or not), counted as the fight's rules count them on the
  player's own fighter, so a shot takes one at once: 22 px with the HUD's outline, in brass at a fifth of the capacity
  or less, and "No ammo" at none, in the loss colour. Whether the Ranged loadout is drawn is read from the outfit
  shown. While Tempest or the Shadow Lashes hold the hands the weapon is away, with no count beside the crosshair, in
  third and first person and in the prologue ([[Arts]]). Aloft, the plain crosshair shows, the one shown when no weapon
  sets its own, and an orb's hit, crit and kill mark it as a shot's do. Holding the Lashes the melee crosshair shows,
  its brackets closing in Cosmic while a foe stands inside the crack's cone and reach.
- **Sounds.** Every control makes a sound: a tick as the pointer or the keys reach it, a press, a step back, a tab
  turned, the menu opened and shut, a hold's charge rising, a dismantle, a feed, a gain's chime by its rarity, a
  refusal. Each is the owner's pick on the sound sheet ([[Sounds Come From Freesound, Judged on a Test Sheet]]): the
  tick, press, step back, tab, opening, close, dismantle and feed are recordings from Freesound, listed with their
  credits in `content/audio/sounds.json`, kept on R2, levelled to one peak and one loudness, and silent until each has
  come; the gains are the synthesiser's Brass bells, one bell for a Normal or Magic gain, a rising run for a Rare, a
  longer run over a held chord for a Legendary or Atheric; a hold builds up as the synthesiser's Shimmer, high thin air
  swelling over the hold and glinting faster toward its end; the refusal is the synthesiser's low double buzz. One
  listener hears every press, as DFO's does. Nothing sounds before the player's first press or key, as
  browsers ask.
- **Journal** ([[Activities]], [[The Journal Holds the Quests, the Bounties at Its Side and the Timers at Its Top]]):
  - **The quests** are the houses' roads ([[Quests]]) as story missions: the opening, walked from the start, and each
    house's road the player walks, each at its task, and each road done, in the roads' order. They show as cards six a
    page in two columns (one under 900 px); how many show stands beside the title, and the page between its drawn
    arrows at the head's right; a card alone in its row keeps its column's width. Each card shows its banner, sixteen
    by twenty-four: a story mission's swallowtail pennant in blood and brass, charged with a star, a crown, a
    watchtower, an anchor, an open eye or a ship, one to each road by its place in the roads' file, so no two roads
    wear the same (a side quest's shield, its field stone, plum, sea, moss, ochre or slate, charged with a lozenge, a
    key, a fish, a sheaf of wheat, a hammer or a compass rose, is drawn for quests of other kinds). Then its name, the
    first line its opening scene says as a line of its tale (none while that scene is a talk still to come, as the
    stranger's, which names her), and its task's number in a brass badge with the task's
    words, the last task with a brass tick once the road is done. A card under way is a press that makes its quest
    the active quest, which the task tracker shows (`activeQuest.ts`); the active quest's card is edged in brass, with
    none clicked the first under way, and a road done is no press. The keys' focus edges a card white. A name too long
    for its card is cut short there and read whole to a screen reader with the rest of its card. With
    none to show (before any room's word, or a word not on the player's own character), it says why, the two banners
    resting over the line.
  - **The bounties**: a slot for each bounty the board shows the player (the town's eight, the passages' two among
    them, the pledged faction's three and any other faction's held that day), three to a row under "Bounties", with
    how many are taken; each taken the board's tile with no press ([[Counters]], "The bounty board"), a slot not taken
    an empty frame. The tile pointed at or holding the keys is ringed white just outside its edge and its card floats
    beside it, as the menu floats every card: its name, cut short where too long, its kind, its words, its count, what
    it pays, for a faction's whether it counts now, and along its foot its state once done or turned in. Bounties are
    taken and turned in at the board alone. The column stands at the right wherever it fits beside the quests, as wide
    as its head; on a phone (under 600 px) it stands under them. Under the board's, each Atheric quest held or
    finished is a card of its own, as Destiny 1's exotic bounties stood apart (`athericCards`): its Atheric's name in
    the Atheric colour, "ATHERIC QUEST", what started it ("Found: Storm-Split Stave", "From the Armorsmith"), and its
    steps, each done with a tick, the one under way with its gauge and count, those to come dimmed; a step of pieces
    lists each piece under it, ticked once held, with no gauge; a finished one says "<Atheric> is yours"
    ([[Quests]], "Atheric quests"; [[Passages]], "The Journal and the board").
  - **The timers** lead with icons, drawn in the gear glyphs' style (`journalIcons.ts`), and write nothing twice.
    Today's head carries the rising sun and the one countdown to the daily reset, with its moment in the player's own
    time; This week's, a page of the week and the countdown to the weekly reset; Later's, its name alone. Each row
    is its icon in a sunk well, its name and its marks. Under Today: the dungeon of the day (an arched door), each
    tier's seas (calm water, a rearing wave, a maelstrom) with this character's tick or padlock, the day's modifier's
    icon on the Elite and the Abyss seas it is on, what it pays (the Vestige glyph and a chest), and each dungeon of
    the day by its block, depth and tier ("Hartswood · Depth 4, Normal dungeon") with its levels, its hub town's forest
    in its words, lit only while open to this character's level, read
    down its columns, the band this character's level falls in lit; and the bounties (a
    sealed notice), "Posted each day on the board in Overlook’s plaza." said at the foot; and each island's lamp of
    the day (the passages' lamp, gold once it has paid today, grey until then).
    Under This week: the Elite and the Abyss Dungeon of the week (their doors under a brass chevron and with a
    burning eye), each its level, its tick or padlock, a "Playlist" mark whose words say it is queued from the
    Playlist beside any port, the Abyss's five revives (a heart) and its wipe (the word, as one skull is a Normal
    dungeon's tier), its
    modifiers each by its icon alone, its name and what it does said at the foot (Burn's flame in its Art's colours,
    Brawler's fist, Marksman's target, Lightswitch's claws, Ironclad's shield, Trickle's drop, Juggler's three balls on
    an arc, Exposure's broken heart) and its pay (the Vestige
    in its rarity, Essence, the boon's star); the Abyss boon while held, by XP's glyph; Breaches (a rift), each
    encounter paying once a week at each tier, launched from the Playlist; and each island's four lamps in its
    passages, each gold once lit this week and grey while cold. The panel's foot says in words whatever the pointer or
    the focus rests on, and each mark's words are read to a screen reader with its row as the focus takes it; the arrows
    step between the rows. Each countdown is drawn afresh each frame. The panel drops from under the hourglass, or with
    T, on its own ground, edged and ruled in brass, the focus going to its Close; Escape, Close, T or the hourglass
    takes it up, the focus going back to the hourglass, and it goes up as the Journal is left; the page under it rests,
    dimmed and out of the keys' and the pointer's reach.
  - It reads the rules and the last word of the character a room sent, so it reads the same at sea.
- **Compendium** ([[The Compendium Becomes Destiny 2's Collections and Triumphs]],
  [[The Compendium, Triumphs and Titles as Claude Builds Them]], [[Lore]], [[Titles]],
  [[Each Atheric Has One Home, Seven Come From Quests, the Hard Breach Gets Its Own, and the Compendium Gives Them Back]]):
  Destiny 2's Collections and Triumphs in one page (`compendium/`).
  - **Its tabs**: a row across its top, sorted by icon as Destiny's are: Titles (a seal's shield), Lore (a bound book),
    Emblems (a hanging banner), Atherics (a cut crystal in their blue, before the Weapons as Destiny 2's Collections
    keep their exotics first), Weapons (a sword), Armour (a helm), Ship (a hull), Cosmetics (a dye pot), Furniture (a
    chair), Fish (a fish) and Materials (a fragment), each its icon (12 cells at twice their size) over its name in
    small capitals, spaced wide where the tab holds it so and closer where it would not, and how many of its things are
    found of all ("8/30", in lit brass once all are), the one chosen a lit brass press underlined in brass. A click
    chooses one, or the arrows (the pad's cross) from the tab focused, as the menu's own tabs are. Lore wears Destiny's
    diamond while a chapter found waits unread, Titles while a title earned waits unseen (kept in the browser beside the
    chapters read, `title:<id>`). It opens at the Titles; Escape steps out of a seal's page or a lore category, then
    leaves the menu. The counts are made again only as the character's gear changes.
  - **Recently found**: beside the Titles, the Lore's front and the Armour on a menu 1100 px wide or more, a column as
    Destiny's Collections keep one: "RECENTLY FOUND" over up to twelve small tiles (48 px, four across), the things
    last added to the character's record (`collected`, in the order found), newest first.
  - **A collection's page** (Emblems, Atherics, Weapons, Armour, Ship, Cosmetics, Furniture, Fish, Materials;
    `collection.ts`): sections, each its heading in spaced capitals centred on its rule with how many of its things are
    found beside it ("2/18"), then its tiles, 64 px (56 px on a short screen), wrapped across the page. A thing found
    stands on its rarity's ground (its hue falling from a lit top edge to dark at its foot) in its rarity's frame, with
    its rarity's pips at its foot; one not found is a flat dark silhouette in a dim rim, its icon toned dark and no
    rarity's colour shown. A tile hovered or focused lifts a pixel and lights (still under reduced motion). A material's
    count stands on a dark strip at its foot. Hovered, or reached with the keys, a tile shows its card beside it (right
    of it, else left, else under or over it, never on it): its name on its rarity's band and its kind, its words,
    "Found." (with how many are held) or "Not found yet.", and where it comes from where anything gives it.
    - **Emblems**: by source (the start and the Founder, levels, the ship's levels, the islands, the Breach, the
      playlists, the houses, the Tailor, the Angler), each its sign; its card the Appearance screen's (its banner, name,
      rarity and words), with where it comes from only where that says more than its words (an island's, the Breach's
      and the playlists'); a kept one is worn with a click (`wearEmblem`) where the room can be asked, its card then
      saying Click to wear, the one worn set in brass with a brass corner.
    - **Atherics** (`athericsTab.ts`): Melee, Ranged, Armour and Ship, each every Atheric of the catalogue of that kind,
      found once held (`named:<id>`, or one held now); each Atheric stands here alone, in no other tab. Its card says
      where it comes from in short words, from the catalogue: its home ("Drops in the Elite Dungeons.", "Drops in the
      Abyss Dungeons.", "Drops outside the dungeons: patrols, the sea, missions and public events.", "Drops in sea
      salvage."), "Shape may sell it." where he may; a quest's where it begins, from the quests' file (`questStart`:
      "Its own Atheric quest: the Storm-Split Stave, found as the Spire fills in the Waking, once a week, from level
      25.", "Its own Atheric quest, from the Armorsmith from level 22."), Lanternfall's its bounty's find, a hidden
      mission's "Its own Atheric quest."; the Steward's, "The Steward, in the Hard Drowned Vale, now and then." Under
      that, what taking one out costs ("Taking one out costs 10,000 Aurem and 3 Weapon Essence."). One found is taken
      back out with a click (ask 104, [[Gear]], "Atherics") where the room can be asked, its card then saying Click:
      Take one out; the menu's footer says the room's answer here as on the gear's pages, so a refusal says why ("Never
      held: find it first.", "Not enough.").
    - **Weapons**: the world, dungeons, Elite Dungeons, the Abyss, sea dungeons and the Breach, each holding the
      18 kinds, found once one from there was held at Magic or above (the rules' `collected`, `item:<source>:<kind>`, or
      one held now), on the finest rarity of it held; then the houses' weapons and the named weapons, each found once
      held (`named:<id>`). A tile shows the forge's picture of a piece of that place and kind
      where one is ready, else its kind drawn (`kindGlyphs.ts`: a blade, a haft and head, a bow, a gun, two crossed for
      a pair, a shield at the foot of one with a shield). Each place's card says where its pieces drop; a house's piece,
      its counter; a named piece no source gives yet says only "Not found yet."
    - **Armour**: the same places, each its four pieces (a cloak is never rolled from a place), drawn as a helm, a
      cuirass, a gauntlet and greaves; then the houses' pieces and capes, and the named armour and cloaks.
    - **Ship**: the hulls (found once kept in the fleet, each drawn at twice its cells with its number in the yard's
      order), a section for each module kind (Guns, Hull, Sails, Rigging) holding its five rarities (found once held:
      the rules' `module:<kind>:<rarity>`, or one held now), the named modules but the Atherics, and each part's dress
      (found once kept).
    - **Cosmetics**: the dyes, the horses' coats (a horse's head filled in the coat's four tones), the bardings (a
      head plated over brow and nose until the forge draws the barding) and the Rod skins (the rod laid corner to
      corner in the skin's colours, the plain rod first and always found), found once kept.
    - **Furniture** ([[Unique Furniture as Claude Drafts It]], `furnitureTab.ts`): each source of unique pieces in
      `content/decor/unique.json`'s order, headed by its words ("The Stormcallers' rank-up packages"), each piece dark
      until found (the gear's `uniques`); then the catalogue's 45 ordinary pieces under "Hollis Thorne, the
      Cabinetmaker", always lit, as one can always be bought, with how many are held. A unique piece is Legendary's
      frame, an ordinary one Normal, Magic or Rare by how fine it is. A tile shows the piece's picture, drawn from its
      own model as the Cabinetmaker's screen shows it ([[Decorating]], `piecePicture.ts`), a locked one's darkened as
      every locked entry's is; its card says where it comes from. The sources stand three across, each holding two or
      three pieces, each row of them tall enough that a card beside a tile ends above the next row's headings; the
      ordinary pieces fill the page's width under them.
    - **Fish** (`fishTab.ts`): every kind under its waters (Cold, Mild and Warm shores, Off the deck, Every water),
      in `content/fishing/fish.json`'s order, each its own picture on a dark ground in its rarity's frame (a pale fish
      would be lost on a Rare's yellow), dark until caught; its card where and when it bites ("Off the deck, at
      night"), how many are held and the biggest caught ("Biggest 44 cm."). A kind once caught stays lit after every
      one of it is traded to the Angler.
    - **Materials**: Aurem and Shapes; the fragments, Essence and Fruit of Dagon; the islands' resources;
      the ship's materials: each its inventory glyph, how many are held, and where it comes from; one never held
      (`material:<name>` not collected and none held) a silhouette.
  - **Titles** (`titlesTab.ts`): the seals in a grid of the Lore's tiles (176 by 168 px, 224 by 208 where the names are
    larger), each its seal as a shield (`sealShield.ts`, 36 by 44 cells at twice their size): flat across its top, its
    sides straight then curving to a point, a two-cell rim lit at its top left and shaded at its foot and right, an
    inner bevel sunk inside it, and the seal's sign embossed in three tones; earned, a gold rim on the seal's own
    ground, catching a glint (a band of light crossing it every four seconds, none under reduced motion); not earned, a
    gunmetal rim on grey. Under it its name, a thin line of its triumphs done in its accent with the count, and once
    earned its title in its band ("Not yet earned" before), "WORN" at its top right while worn, and Destiny's diamond
    at its top middle while the title waits unseen, pulsing between two frames (still under reduced motion). Opened,
    its page as Destiny's: at the left "‹ TITLES", the shield at four times its cells (three on a narrow menu), its name
    and words, "Title progress" and the count over a bar 32 px tall under a lit line, holding the title's name in pale
    capitals, and once earned a press to wear the title or take it off (`wearTitle`) where the room can be asked; at
    the right, centred beside it, its triumphs as cards 76 px tall in two columns of one width, each a small diamond
    in the accent (filled once done), its name, its words, and a bar of its count to its target, or a tick on a lit
    ground once done. Narrow, the shield stands over its triumphs.
  - **The Lore tab's front**: a heading "CATEGORIES" with how many categories are whole, then a tile for each
    category, in rows that fit the menu (176 by 168 px, 224 by 208 where the names are larger, a hovered one lifted a
    pixel): its motif in brass, 64 px (80 px), dim stone while nothing of it is found; its name; how many of its
    chapters are found, in lit brass once all are; and a bar of that share in brass. Pressed, it opens the category.
    With no lore in the game it says "No lore found yet." under three faint stone covers.
    `compendium/compendiumShots.ts` pictures it over sample lore (`loreForTests.ts`) with `tools/uiShot.mjs`.
  - **A category open**: "‹ LORE" (a press back to the front, as Escape steps), the category's name in capitals and how
    much of it is found; then, side by side: its books, covers in rows of three (48 px wide, 96 px larger), each found
    one a press edged in brass while chosen, one not found an empty slot outlined in dots that does nothing; the book
    chosen, its cover large (144 px, 192 px) in a column 48 px wider, its name whole on as many lines as it takes (or
    "Undiscovered"), how much of it is found and a bar of it (under 900 px it is named on a line over its chapter
    instead, so everything stays in view); and the chapter chosen in a panel as tall as the book beside it, its title in
    lit brass at the names' larger size and its words block by block at the names' size (bold and italic as the file
    marks them, a document set in on a darker ground, a break a short brass rule), scrolled within the page's room, with
    the book's chapters numbered under it (the panel takes the keys' focus, so a screen reader reads the chapter whole),
    each found one a press (the one shown a lit brass press), one not found dim, its title and words never shown. A
    category opens at its first book with a chapter unread, else its first found, and a book at its first chapter
    unread, else its first found; the focus goes to that book, or to "‹ LORE" while nothing of the category is found.
  - **Covers** are printed as posters and bound, one design for every book in its cloth and with its motif
    ([[The Lore Books' Covers Are Drawn in Detail]], `coverPixels`), drawn from shapes at the size each stands, a pixel
    a CSS pixel under 96 and two from there: a spine and the pages' edge under the board; a face banded light to dark
    with a sunburst and a print's grain; a thin brass frame with corner brackets, diamonds, a chevron and studs; rings
    about a dark disc rimmed in brass, the motif raised large in its middle. A book whose every chapter is found turns
    down a gold corner; one not yet found is an empty slot outlined in dots (`slotPixels`).
  - **New**: Destiny's small diamond in lit brass marks each chapter found and unread, its book's cover and its
    category's tile, and goes as the chapter is shown, which keeps it read ([[Lore]], "In the browser").
  - It reads the last word of the character a room sent, as the Journal does, so it reads the same at sea.
- **Ship.** Two parts on the inventory's shelf tabs ([[Ship Power]], [[Crew]]). Manage: the ship's papers as Manage
  shows them at sea (its hull, canvas, guns, loads and measure, its voyage while it is at sea) and its hands (its
  materials are on the inventory's Materials shelf), beside its power (its level, a meter to the next, its numbers) and
  its modules fitted and carried, each a press that opens its page (`shipTab`). Crew: each officer's panel, their duties
  (the one held lit in brass), their Nodes, and Hold to pay off; an officer's own page shows their perks and their
  nodes, and Escape steps back from it. With no gear it shows the papers alone.
- **Social** is the Roster, after Destiny 1's ([[The Roster Follows Destiny 1, With Blocking]], [[Accounts]], "The
  Roster"): three columns, Game, Friends and Guild, each a page of fourteen rows, fewer where the screen is too short
  to show them without scrolling, with arrows between pages; its empty rows kept so each column keeps its length. Game
  holds invites to a company, then the company (its leader marked with a gold corner, or the player alone, who leads
  their own), then those in the same room; over it the company's privacy. Friends holds those asking, then friends
  playing, those asked, and friends away; over it a press to add a friend. Guild holds its members playing, then away,
  each with their rank, then those invited; over it the guild's name, motto and presses, or, with none, a press to found
  one and the invites. Each row is a player's emblem and its nameplate behind their name and tag and the title they
  wear ([[Titles]]), at twice the emblem's cells; one away is grey and bare. A long name gives way before its tag.
  Choosing a row opens a panel beside it, or over it near the page's foot: who and where, then all that may be done with
  them, what cannot be undone held and saying so ("Hold to …"), blocking and reporting apart under a rule. A member of
  the company playing elsewhere can be gone to. Details shows another player's nameplate, guild, power and worn pieces,
  each under its slot's name (a horse under MOUNT, with its rarity and no power). A join goes to them on any landmass,
  on foot or in a dungeon or run, at their seas (`companyJoin.ts`): one not open is opened behind the join's veil first,
  as a trip to the hub opens Overlook's, and the one left put back should the join fail; the ship stays where it lies.
  In a fight at sea or fallen, the player goes to them once it is over. The Roster is asked for again every 15 seconds
  while it is seen.
- **Settings** ([[The Key Strip Is a Compact Panel, a Held Key Leaves, and Settings Has Tabs]], `settingsPage.ts`) is
  set out in tabs, as other games set theirs out: Graphics, Audio, Controls, Gameplay and Account down a rail at its
  left, each its name in capitals at the names' size, the one shown a lit brass press edged with a brass bar, as the
  menu's own tabs are. Beside the rail the tab's panel scrolls on its own, so the rail stands still; a tab newly
  shown stands from its top, its list of resolutions shut, its words at the face's 11 px, and the one last shown is
  kept while the page is open, the credits put away and a binding under way given up each time it is opened. The page
  keeps room for the whole rail, so on a short view the menu's body scrolls to the exits rather than cut them off;
  under 600 px across, the tabs stand in a row over the panel and the exits under it. At the rail's foot stand Switch
  character (online alone; [[Interface]], "The character screen"), Exit to Menu and Exit to Desktop, each held ("Hold to
  exit to the menu"), in the warn role; the account's mark shows Account, from
  Settings too. Exit to Menu loads the page at its title, the tap to start, keeping the rooms asked for in its
  address, the place, the story's start and any fragment taken off (`titleAddress`), and where nothing is taken off,
  loads it again. Exit to Desktop closes the window where the browser lets a page close its own (the
  [[Desktop App]]'s), and where it does not (a browser's tab the player opened), Settings says,
  and reads aloud, to close the tab. Escape opens Settings wherever nothing else is over the game, on foot or at sea:
  not behind a veil, nor as the view goes down to the helm's map. While the credits show the footer says Back, and
  showing them or putting them away gives the focus to their way back or to their press, never an exit.
  - **Graphics**: under Display, the resolution the world is drawn at ("Resolution": Auto, the first, or 100%, 85%,
    75%, 67% or 50%; [[Game]], "Drawing"), the interface staying at the screen's own; the interface's size ("Interface
    size": Auto, the screen's own ratio to a whole pixel, or 1x to 4x, each a whole number of the screen's pixels to an
    interface pixel so it stays sharp, offered where it leaves the view at least 960 by 540; `interfaceSize.ts`); the
    meadow's grass ("Grass": Full, the first, Half, half the tufts of each patch, or Off, none drawn); and the sun's
    shadows ("Shadows": On, the first, or Off, no shadow cast or drawn), each kept in this browser
    (`graphicsChoices.ts`) and drawn from the next frame, each sparing the GPU its pass's work. In the
    [[Desktop App]] an App part follows: the graphics API where there is a choice, what the app draws with and on
    which card, the version and the update, with Restart now or Download (`desktopSettings.ts`).
  - **Audio**: under Volume, the master volume over every sound ("Master", whole at first), then the volumes of the
    interface, the world ("World sounds"), the music ("Music") and the
    [[Ambience]] ("Ambience"), each kept in this browser; under Credits, "Sound credits" and its View press, which
    shows the recorded sounds' credits in the volumes' place: each one's name, author, licence and source, and what was
    changed, with ‹ Audio, or Escape, back.
  - **Controls**: under Dialogue, how a line of the dialogue box moves on ("Dialogue": Click to continue, the first
    and the default, or Auto, kept in this browser; [[Speech]],
    [[Dialogue Waits for a Click by Default, With Auto as a Setting]]), a line under it saying that Auto moves each line
    on by itself and that lines said in a fight always do; then every control as the sheet of every control lists it,
    each key and button bound anew there the same way ([[Interface]], "Binding a control"), and Reset to defaults; its
    line says what a waiting key wants or what the last binding came to.
  - **Gameplay** ([[A Helmet Toggle in a Gameplay Tab Bares the Head to Everyone]]): under Appearance, whether the
    player's helm is drawn ("Helmet": Shown, the first, or Hidden), kept in this browser (`gameplayChoices.ts`), a
    line under it saying that hidden, everyone sees the head bare and the helm still protects. Hidden, the figure is
    dressed without it on foot and on the character screen, and the room passes that dress on to other players; an
    item's own picture keeps its helm. On a phone only, under Phone ([[Touch]]): Vibration (On, Off), Left-handed (Off,
    On), Camera (Near, Middle, Far, the step nearest where a pinch left it) and Buttons (Normal, Large), each kept in
    this browser (`phoneChoices.ts`).
  - **Account** ([[Accounts]]): whether the player is a guest, signed in, or linked with Discord; a username and
    password to keep a guest by or sign in with; Discord; and signing out, here or everywhere, each held. Under it,
    the players blocked, each with a press to unblock them, and the muted.
- **Motion** runs in steps, as Enhanced Plus's sigils breathe. With less motion asked for, only a hold's fill and
  wash move: no quiver, no shards, and the gains appear without sliding in.

## Limits

- The menu's cards show by the pointer or the keys alone, so none shows by touch.
- The Journal shows a quest's card in its hover card alone, so none shows by touch.
- Settings' volumes are the kit's drawn sliders, a brass fill in a track, not the browser's own; a
  credit's link opens its page in a new tab from a press, and the browser's own menu for a link (copy, open in a
  window) is not offered. A slider steps by its arrows only: Home, End and Page Up or Down do not move it.
- A Roster row's words and a player's worn pieces keep to their line, cut short with '...' where they do not fit,
  never wrapped. A column's arrow at its first or last page is drawn dimmed and takes no press, and in a column of one
  page neither takes the focus.
- The drawn menu is not doubled past 1440p: the interface draws at one scale, so the menu there stands at 1280 by
  720's sizes rather than twice them. A tile's soft glow and a card's drop shadow are drawn as hard light and no
  shadow; a charging picture quivers but does not brighten.
- Another player's details show their pieces' initials, not their pictures, and not their figure: the page draws
  pictures on the player's own figure, which is not theirs.
- A join reaches a company member on foot, in a dungeon or in a run on any landmass, and online one at sea aboard
  their ship; one at sea offline, in a sea island's dungeon or in the passages is not reached, and the Roster says so.
- An item is drawn from the front only, and a piece the forge has no layer for (plain arms) shows its initials.
- The Acquired feed shows no level of the player's own gained, only an Art's.
- The Art's, Appearance and keepers' screens draw no soft glow: the Art's emblem opens without the glow that swelled
  round it, the Anima breathes as a ring, a core just set flares as a white ring and wash, and the worn Art's and
  the focused one's outlines are drawn diamonds round their emblems. A core not owned and a ware not had stand
  dimmed and tinted grey, not wholly grey. Within the Core's open flyout the arrows reach the screen's other tiles
  too, as they move to the nearest that way anywhere on a drawn page; Escape still closes the flyout first.
