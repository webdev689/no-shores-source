---
type: system
status: live
code:
  - client/src/game/harbour/harbourPage.ts#harbourPage
  - client/src/game/shipPages.ts#musterAt
  - client/src/game/stationPages.ts#vaultPage
  - client/src/game/stationView.ts#stationPage
  - client/src/game/npc/npcScreen.ts#npcPage
  - client/src/game/npc/npcScreen.ts#keeperScreen
  - client/src/game/npc/npcTiles.ts#wareTile
  - client/src/game/npc/npcFigure.ts#keeperFigure
  - client/src/game/npc/npcSpeech.ts#speechBand
  - client/src/game/npc/factionRows.ts#factionRows
  - client/src/game/npc/anglerWares.ts#anglerRows
  - content/story/keepers.json
  - client/src/game/bountyBoard.ts#boardPage
  - client/src/game/bountyStage.ts#boardFigure
  - client/src/game/npc/keeperFrame.ts#keeperFrame
  - client/src/game/quests/questCard.ts#questCardNode
  - client/src/game/bountyFaces.ts#bountyFacePixels
  - client/src/game/bountyTiles.ts#bountyTileNode
  - client/src/game/bountyTiles.ts#bountyCardNode
  - client/src/game/keepers.ts
  - crates/city/src/board.rs
---
# Counters

The keepers' screens in the social space and the bounty board, where a player buys, takes quests and bounties, and
keeps their vault and mail, each opened in the [[Menu]]'s window and drawn in the [[Interface]]'s kit.

## How it works

Every keeper in the social space who deals with a player, the Postmaster and Shape among them, keeps a screen, as
Destiny's keep theirs in the Tower ([[Overlook's Keepers Are the Mage, the Smiths, the Tailor, the Tack and Shape]]);
E at one opens it in the menu's window, its name where the tabs stand. The prompt names the keeper by their title ("The
Mage", "Shape"). The room serves each ask only at its own counter ([[Gear]], "In the rooms"; [[Factions]]).

- **The Harbourmaster's counter** stands in the keepers' frame (below), the Harbourmaster at the left, in four parts
  chosen as the inventory's shelves are ([[Shipyard]], `harbourPage`), laid in the room beside him: the shipyard, each
  hull's panel with its numbers as bars and its price, held to buy and clicked to sail; the paint yard, a chip for each
  ship kept and a row of swatches a part, each clicked to lay one kept, held to buy one sold, its hover card beside it;
  the register, two rows of words to name the ship chosen; and the Shipwright's six modules of the day, each held to
  buy, its hover card beside it, as a keeper's wares are. With no ship kept yet, the Ship tab says so.
- **The muster** stands on the pledged faction's keeper's screen, under its wares: each officer offered, signed on by
  a hold; one the player cannot afford stands flat and takes no press (`musterAt`).
- **The vault**, after Destiny 1's, in the keepers' screen's right column under the vault keeper, who greets and thanks
  in lines of his own: what it keeps on the left and what the player carries on the right, each in weapons, armour and
  Vestiges, the vault's shelves counting toward their twenty. A click moves a piece across; a right-click shows its
  page. Each side lays its shelves and Vestiges as many to a row as it holds (six across at 1920x1080, five at
  1500x900), an empty place a dark Vestige, as the inventory's; the arrows move among its cells as among a keeper's
  tiles.
- **A keeper's screen** (`npcPage`), one for every counter, after the owner's Destiny 2 reference
  ([[Keepers, Quests and Items Obtained Follow Destiny 2's Vendor Screen]]), in one frame (`keeperFrame`) that the
  Harbourmaster's counter and the bounty board stand in too: the keeper large at the left, from the forge in their own
  dress (`keepers.ts`; the Harbourmaster's the dress his counter's figure wears), idle and facing the viewer, grown by
  whole pixels and breathing between the idle's two frames (still with less motion asked for), their whole figure 1.4
  times the room's height with its top 62% drawn, so the room's foot cuts them below the waist, never laid past an
  atlas layer; under them a ground lit in their colour (a faction's in its Art's element, the rest brass), darker
  toward every edge and deepest at the foot, a lighter slab at the right edged by a slanting line. At the foot of
  their side, their role in small capitals spaced wide ("WEAPONS", "LEADER OF THE LAMPLIGHTERS"), their name in
  large bold capitals over a thin white rule, and their words in small dim type; over the name the line they are
  saying. At the top right their crest: a faction's emblem in its diamond with the player's reputation as a bar
  running from it, "REPUTATION" and the rank over its far end, the details in a card on the emblem's hover or focus;
  a keeper of no faction their own mark and a plain rule. Under it the currencies they deal in, each its glyph and
  count (Aurem; Shapes at Shape's; at a faction's the materials an Art's rise takes; at the Angler's each kind of fish
  the player holds, its own picture), named by a card. The menu's
  banner is left out and the screen stands to the window's edges. Under the crest, in a scroll of its own, the Atheric
  quest they offer at the scroll's head (the Armorsmith the Reefwall from level 22, the Mage Deepwatch from 24, to one
  who neither holds it nor has finished it: `athericOfferNode`), laid as a quest's offer is: its card with every step to
  come and Take at its foot (ask 105, which the room answers by giving it; a word alone gives none; a focus on Take
  goes to the ware beside it once it is taken), and beside it the Atheric's name over a rule, the keeper's words of it
  in italics, and its tile framed in gold ([[Quests]], "Atheric quests"); then the quest they offer (below); the screen
  of a keeper a held Atheric quest's talk or bring is said to tells the room the word as it opens, as a quest's talk
  does, even while their house's quest waits to be acquired; and their wares in rows under engraved headings, each a
  gear tile held to buy, its price under it, red with "Not enough" when short, a card on hover or focus; a ware that
  cannot be asked for says why under its price (a level not reached, a pack full), and "Not enough" is only for one the
  room would sell. At the foot "Stock refresh" and the time to the next daily reset, 09:00 UTC, for the smiths, the
  Tailor and the Tack, or "Leaves in" and the time left for Shape, to Sunday 21:00 UTC: both counted in minutes by the
  room module's rules (`activitiesAt`, its `untilDay` and `untilShapeGoes`) at the rooms' clock (`roomNow`), the page
  taking off the seconds gone. The
  footer: Click (Acquire) while a quest waits there, Hold (Buy; Open at the Mage's), the Character key as bound (Open
  Character), Esc (Dismiss); while a core
  is chosen it says Esc (Back) and offers Back, which steps back as Escape does. Arrow keys move among the tiles, Enter
  presses, Escape steps back, and the focus goes back where it came from. In a room narrower than 600 px, as on a phone,
  the keeper stands over the rest, a third of its height, head and shoulders, their name under them a step smaller
  (held sideways too; none where it only says their title, which the window's top line holds), the line they say at the
  head of the rest, which takes its whole width.
- **The quest a keeper offers** (`questCard.ts`): the quest walked, from the task its offer names, while the keeper at
  that counter offers it, as an item: its card, the reference's (a band in its rarity's colour holding its name in bold
  capitals and its kind under it, the rarity faint at the right; its words in italics; its task's objectives, each a
  square box filled once met, with what is left of a count; a rule; the keeper's quote in italics, "A note from" them;
  at its foot a mouse and Acquire, or "Acquired" once it is); beside it the quest's name in capitals over a rule, the
  keeper's longer words in italics (its offer's scene) and "Its steps show in the tracker and the Journal.", under them
  its tile framed in gold (a house's emblem, or the keeper's mark), and under that the keeper's wares, so they show
  beside the card while it is offered. On a phone the card takes the column's width, the tile and words stand under it
  and the wares under them. Acquire, clicked or pressed with Enter or the pad's A, asks the room (ask 85); it takes the
  focus as the card first shows, and is lit under the pointer and the keys' focus and ringed by the keys', as the
  screen's other presses are. Once acquired the card steps aside and the wares lead: the quest stands as its small tile
  framed in gold with its name and "Acquired", left of the crest (the crest narrower beside it), or under the crest on a
  phone or wherever the crest beside it would be squeezed under its least (200 px, 280 at the larger words: a room under
  about 910 px, 1,290 at the larger words), until the quest is done. Its card, its boxes ticking, floats beside the tile
  where the pointer rests on it or the keys focus it; a tap or a press (Enter, the pad's A) opens it at the head of the
  rows instead, as a phone has no pointer, and a second closes it.
- **The keepers' rows.** The Mage: VESTIGES, those carried, each held to identify, the piece it opened to shown after.
  The Armorsmith: TO START, the four starter pieces, then ARMOUR, the day's six. The Weaponsmith: WEAPONS, the day's
  six, then TO START, every Melee kind and every Ranged kind ([[Gear]], "Vendors"); while her gift is owed TO START
  comes first instead, each starter piece of a slot still owed at no price: its tile says "Free" in place of the price,
  its card says "My gift to you: one Melee weapon and one Ranged, your choice.", and holding it takes it as a purchase
  would ([[Quests]], "The opening"). Eighteen pieces fill the screen, so once the gift is taken the day's wares lead.
  The Tailor: DYES, the day's four, each a swatch of its ramp, then EMBLEMS, his six. The Tack: MOUNT, the Bay Horse
  first, then the day's four horses and bardings, a horse as any item ware is, its picture, its card and "Normal Horse",
  kept once a horse in its coat is held. A piece kept says so. The Angler (`anglerWares.ts`, [[Fishing]]): FOR A
  HOME, FOR THE SHIP, DYES, EMBLEM and ROD SKINS, her wares from `content/fishing/angler.json`, each its own picture (a
  piece's model, a ship's dress as the Harbourmaster's swatch, a dye's ramp, her emblem, the rod in its skin), its
  price under it on one line as each fish's picture and how many, a count red where fewer are held; its card says
  "Takes 10 Grey Char, 5 Ice Pike." Held to buy (ask 118); one held says "Held". Too few fish is "Not enough fish."
  and her own line for it. Her wares run past a short screen: a fade at the scroll's foot (and head, once scrolled)
  says so (`scrollFades`).
- **A faction's rows** (`factionRows`), the faction's own services first and its wares after, so a short screen scrolls
  to its armour: REPUTATION (the rank, the meter, what the next ranks keep, and each package waiting held to collect),
  PLEDGE (a press, priced when it is a switch, or "Pledged"), CAPE (the faction's cape, a Legendary cloak worn at any
  level, sold only to the pledged and not while nine cloaks are carried; kept says so), ART (the faction's Art: its
  level as five pips, its bar, its words under them where the column is too narrow to hold all three on one line (the
  Art's row takes the column's width, never standing beside another), and when the bar is full a Rise press with the
  rise's price that opens a choice of the cores not owned, each said as it works at the level the rise makes; with all
  six owned it rises at once, "No core left to choose"), CORES (the Art's six, owned lit, the rest with their price, dim
  only before the first rank, from which they are sold), then ARMOUR and WEAPONS (the faction's four armour pieces and
  two weapons as the room makes them, each card naming the colour it is drawn in; dim with "From rank 2" or "From rank
  3" until the rank, then "From level 20" below the level they are made at, "Slot full" while its slot is full). The
  rows scroll under a thin bar of the menu's.
- **Shape's**: WARES, his six of the week priced in Shapes, held to buy; while he is away, "Away until Friday."
- **The Postmaster's** (`mailPage`), in Overlook's plaza alone ([[Gear]], "The mail"): no currencies, as he sells
  nothing; LETTERS with how many of the 50 wait at the heading's right, then Take all (a primary press) while any
  waits, or "No mail."; then each letter oldest first, a sunk well holding the tile of what it holds
  (an item's own picture, a module's or a Vestige's glyph, framed in its rarity with its pips, its card under the
  pointer or the focus: an item's as its page's, a Vestige's its slot and level), its name in its rarity's colour, the
  letter's words (`letterWords`), and Take. Where the column is narrower than 420 px, as on a phone, a letter stands
  in one column: its tile and name, its words the well's whole width, then Take at its end. A click on the tile or
  Take, or E on either while it holds the focus, takes that letter, once until the room answers; the focus then goes
  to the same press of the next letter, or the one before. A letter there is no room for stays, the footer saying why,
  and he speaks only to thank. The footer: Click / E (Take).
- **What they say.** As the screen opens the keeper greets the player in a line of their own, typed and voiced
  as [[Speech]] types and voices the dialogue box's; after a ware bought they thank them, and after a refusal for want
  of the price they say so ("Not yet, dear. Come back when you can. I'll be here."). Each line is a scene of
  `content/story/keepers.json`, said in turn, held to [[Dialogue]]. Where a quest asks a word of them, the screen asks
  it of the room as it opens in place of the greeting, and the goal's scene is said there; where they offer a quest
  waiting to be acquired, they say its longer words (unless they are the quest's begin, which the quests say as it
  begins). A scene the keeper says alone is said in their screen while it is open; any other waits for the dialogue
  box. Once typed whole, each line is read to a screen reader from a polite live copy, as every line of the dialogue
  box is; the currencies are read with their names.
- **The bounty board** in Overlook's plaza, which no keeper keeps and over which stands its gold "!" ([[Game]], "Over
  what a player can use"; [[Activities]], "Bounties"), after Destiny's Bounty Tracker and laid as a keeper's screen
  ([[Standard and Faction Bounties Each Wear One Design, on a Board After the Bounty Tracker]],
  [[The Bounty Board as Claude Shapes It]]):
  - **In the keepers' frame**, where a keeper stands: the board itself drawn in the game's pixels (`bountyStage.ts`,
    44 cells by 42 after `board.rs`: two posts, a planked face, a shingled gable and its lamp, six notices in two rows
    of three, the top row's under red seals and the bottom row's in the three factions' colours) on the ground lit in
    its gold, at the largest whole step that fits clear of its name, one to twelve; at its foot "OVERLOOK'S BOUNTIES",
    "THE BOUNTY BOARD" and its words; at the top right its gold "!" in the crest's diamond and a plain rule. On a
    phone (under 600 px) it stands over the rest, a third of the room tall.
  - **Beside it**: under the crest the player's Aurem and, pledged, their faction's rank by its emblem, each named by
    its card; then in a scroll of their
    own, so every row stays in reach on a short screen, "Available bounties" ruled under (a step smaller on a phone);
    the town's six in a row and the pledged faction's three under them, then any
    other faction's held that day, or three locked wells with a padlock while pledged to none; and right under the
    tiles, as the Tracker lays its refresh, a sunk well with "New bounties" and the time to the next board.
  - **A tile** has no words. Its face says who posts it (`bountyFaces.ts`), a sign 24 cells square grounded and
    framed as an emblem's: every town bounty a pinned writ under a red wax seal with two ribbons on slate, every
    faction's its faction's emblem (the Stormcallers' bolt, the Lamplighters' lantern, the Veiled's moon). The face is
    laid at twice its cells in a 2 pixel edge, 52 pixels, and three times, 76, where the menu is wide and tall. Its
    edge and marks say its state: stone open; brass taken, with a gauge of its count along its foot; green done, the
    gauge full and green; dimmed with a gold tick once turned in; greyed before the prologue. Pointed at or holding
    the keys it is ringed white just outside its edge. A screen reader hears its name, kind, task and state, what it
    pays, for a faction's whether it counts now, and what pressing it does, or why the board is shut.
  - **The card** of the tile pointed at or holding the keys floats beside it (`bountyCardNode`): its name in capitals
    and its kind ("Land bounty" by the mark of where it counts, two peaks, a wave, an arched door; or "Lamplighters
    bounty" by its faction's emblem) on a
    band in its poster's colour; its words, and under them the line of its tale in faint italics ([[Activities]],
    "Bounties"); its count once taken, green once done; "Rewards" with what it pays the player now by its tier (`payOf`:
    XP by its letters, and the town's Aurem by its coin or the faction's reputation by its emblem), resting once turned
    in; for a faction's, "Pledged and wearing their cape", ticked while it is met (`serves`); and
    along its foot "Click / E" with its press, Take on one not held or Turn in on one done, or "Turned in". A locked
    well's card says "Pledge at a faction’s counter to take its bounties."
  - **Its keys**: a click, Enter or E on a tile takes or turns it in; E, heard on any tile, padlock or coin holding the
    focus, the one whose card shows, and none while no bounty's card shows; nothing takes the focus for the player,
    so the pad's A or Enter never takes a bounty unseen. Each is asked by its place with the day of the board shown;
    the arrows move between tiles and rows. The footer reads "Click / E
    Take or turn in", the Character key "Open Character" and "Esc Dismiss". Before the prologue every tile rests grey,
    its card holds the padlock and "Opens after the prologue.", and nothing is asked.

## Limits

- At the bounty board a tap takes or turns in a bounty at once, as no card shows by touch.
- A scene said in a keeper's screen ends where the screen is closed mid-scene, its lines left unsaid.
- The Harbourmaster's wares lay their words on one line under each tile, 6 px apart; the muster stays inside the
  keeper's side on a view 1024 px wide.
