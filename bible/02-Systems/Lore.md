---
type: system
status: live
code:
  - content/lore/lore.json
  - crates/gear/src/lore.rs#LoreDef
  - crates/gear/src/lore.rs#find_lore_due
  - crates/room/src/lore.rs#lore_lying
  - crates/room/src/lore.rs#find_lore
  - client/src/game/compendium/loreBook.ts#shelfOf
  - client/src/game/compendium/lore.ts#Lore
  - client/src/game/compendium/loreTab.ts#LoreTab
  - client/src/game/compendium/loreArt.ts#coverPixels
---
# Lore

The lore books, after Destiny's ([[The Compendium Holds the Lore Books, After Destiny's]]): books in categories, each
of several chapters, each chapter found once, through the world, through a quest or through the story, and read in the
menu's Compendium, in its Lore tab ([[Menu]], "Compendium"). The rules keep what each player has found; the page
shows it, and keeps what they have read.

## The mystery

Behind the lore stands one mystery ([[Raum's Lore Is Adapted Into One Mystery]],
[[The World Is Ageless, With Quiet Nods to DFO and Daggerfall]]): **the Axis**, a name given by the
people who have witnessed it. A perfect black shape that should not exist, turning on axes it should not have, it
changes whatever it touches: the crystal that overtakes the living, the islands rewritten, history garbled. Those it
takes are placed in a sort of peaceful state, their consciousness intact. It is a benevolent force that does not
understand how it is transforming the world and its people
([[The Mystery Is Called the Axis, the Keepers Are Named, and Each Bounty Carries a Line of Its Tale]]). The call in
the deep is not the Axis.

The game shows it and explains almost none of it
([[The Game Shows the Mystery and Explains Almost None of It]]). The prologue names it nowhere. The lore names it
once, in Soundings' "The Green", where a man of Gullwing kneels into the crystal smiling and says *the Axis* would
keep them, his eyes still moving behind the red. How long it stays unseen is open.

Where felids and anoles came from is a mystery too: each people's records say they were always here, and the
records disagree ([[Where Felid and Anole Came From Is a Mystery]], [[Three Races]]). A book's page holds to the game
it tells of: Soundings' surveyor strikes at a Watcher and it does not mark, while Valeguard's remembered chapel stays
as the pages disagree ([[Soundings Follows the Breach, and Valeguard's Chapel Stays a Mystery]]).

## The file

`content/lore/lore.json` holds:

- **Categories**, each a tile on the Compendium's front: an id, a name and a motif (one of the emblems' signs,
  `emblemMotifs.ts`).
- **Books**, each in a category: an id, a name, a cover (its cloth's colour, `#rrggbb`, and a motif) and its chapters
  in reading order.
- **Chapters**: an id, a title, the words and where it is found (`found`). The words are blocks apart by a blank line,
  each block's lines kept as they stand, and set out ([[The Lore Is Set Out, Bold and Italic Where It Helps]]):
  `**bold**` and `*italic*`; a block whose every line starts `>` a document, set in; `~` alone a break. Where it is
  found:
  - `story`: as the story ends.
  - `quest`: as a quest's task is done, the quest's id and the task's ([[Quests]]).
  - `place`: lying in the world, at a place of a node as its layout names it (as a quest's goals name them), `at`
    metres from its middle at `bearing` degrees clockwise from north (none lies at a run).
  - `breach`: as a Breach's encounter is first won or its hidden chest first opened, the Breach's id and the find's
    key ([[Breaches]]).
  - `lamp`: as the character lights their first lamp in the passages ([[Passages]]); no chapter is found so.
  - `forest_dead`: as the character first searches one of a hub town's forest's dead, the hub town's node id
    ([[Explore's Forest]]).
  - `hidden_vault`: as a dungeon's hidden vault's chest is opened, the first of them the character does not hold, in
    reading order ([[Dungeons]]).

It holds the houses' three books ([[Each House's Lore Book Tells Its Art's Origin]]), in one category, "The Three
Houses":

| Book | House | Cover | Found |
|---|---|---|---|
| The Old Beacon Rolls | Stormcallers | storm blue, the bolt | along the steps of "The Stolen Storm" |
| The Keeper's Hours | Lamplighters | dark amber, the lantern | along the steps of "The Keeper's Lamp" |
| Unwritten | The Veiled | dusk purple, the moon | along the steps of "What the Tithe Writes"; Moorhold's last margin hints at Widow's Walk ([[Quests]], "Hidden missions") |

Each house's book's twelve chapters are found along its house's quest's ten steps ([[Quests]], "The houses' quests"),
in the book's order: two as its first step is done, one at each step between, and two as the quest ends. The Art's
chapter comes with the Art, the horde's with the horde, and each Tenet's at the boss that gives it, out of the book's
order where the two differ: the Lamplighters' Dawnflare chapter is found at the first mission's boss and their
Mend chapter at the second's, and the Stormcallers' Arc Lash chapter and the Veiled's Vanish chapter (the ninth of
each book) at the second mission's boss, a step before the eighth. Together they tell where each Art came from. Claude's
call: the chapters' words stand as written, their closing margins sending the player on as they always did
([[The Houses' Quests as Claude Shapes Them]]).

In "The Passages" (the lantern), "Longer Than the Chart" (grey-green, the lantern) holds one chapter, "The First
Lamp", a Grey Tithe reckoning of the ways under Saltmere, found as the first of Underbough's forest's dead is searched.

The lore's words keep to the owner's: no em or en dashes; and every bold and italic is closed, a document's every line
set in and a break alone, or a check fails.
How they are written, detailed and shown rather than explained:
[[Every Line Reads as Spoken, and the Lore Is Detailed, Mysterious and Gripping]].
The Grey Tithe's ships fly their colours and flag, grey canvas under the balance, and the lore says so: the tally
ships fly the balance at the masthead as every Tithe ship does
([[The Prologue Shows the Chart That Disagrees, and the Grey Tithe Sail Under Their Colours]]).

In "Under the Islands" (the key), "What the Walls Kept" (stone brown, the key) holds twelve chapters, Claude's drafts
for the owner's review ([[Every Dungeon Hides a Vault Behind a Cracked Wall]]): the masons who cut the cracked walls
under the islands, the Grey Tithe's count of the chambers behind them, and those who broke them first. Each hidden
vault's chest opened gives the next not held, in reading order; with all twelve held, none.

The Breaches' category, "The Breaches", holds *Soundings* (deep teal, the spire), the Drowned Vale's ten chapters: one
at each of its encounters' first clear and the Descent's, and one in each hidden chest (`found` of kind `breach`, by
the Breach and the find).

## In the rules

- **Kept by id.** A character keeps each chapter found by its book's id and its own (`book/chapter`), in the order
  found, each once; one the file no longer holds is kept as read, so it comes back with its chapter. Never change an
  id once a chapter is played.
- **The story's, the quests', the lamps' and the forest's dead's.** A chapter is the player's as the story ends, as its
  task is done, as their first lamp is lit and as the first of a forest's dead is searched; and, as every ask ends and
  as a character is read, every chapter of the story played, of a task done, (once a lamp is lit this week) of the
  lamps or (once one of the forest's dead is searched this week) of that forest is theirs, so one the file
  gives to the story or a task later reaches those who passed it.
- **Lying in the world.** A node's room lays each chapter its file places there, at the bearing and distance from its
  place's middle; one at a place the node does not hold lies nowhere. Each player who has not found it is shown it.
  A player alive within 2.5 m of it, on its level with nothing solid between ([[Gear]], "What a player reaches"; it
  lies on the ground at its place), finds it (ask 74); out of reach, dead, already found or in another node, it is
  refused. It is shown and found only while the room holds the player's own character: never on a page playing
  alone, nor before a signed-in player's kept character has come. A chapter the room gave before then (the story's)
  is carried into it, as the story is.
- **Checked.** Each house's book is found along its house's quest, two chapters at its first step and two at its last,
  and walking the quest through the rules leaves its character holding exactly the chapters of the steps done. The
  file's ids are unique and hold no `/`, each category has a book and each book a chapter, each book's category is one
  of its own, each quest and task named is one, and each chapter laid in the world lies at a node the world holds, at a
  place that node holds, inside its ring, as the bake lays it. The file is hashed into the protocol's version
  (`tools/numbered.json`), as chapters cross the wire by their place in it.

## On the wire

The gear message carries the chapters found by their numbers (each its place in the file, book by book) and, in a
node, those lying there not yet found, each its number and its x and y. Ask 74 finds a chapter lying there, its
number in `item`.

## In the browser

- **In the world**, a chapter lying for the player floats as a closed book in a brass binding, its clasp lit, 0.9 m
  over where it lies under a mark's foot, laid among the marks over what a player can use ([[Game]], "Over what a
  player can use"); E within its reach says "Read" and the book's name.
- **Found**, a toast says "Lore found:", the book and the chapter. What a character already held when its first word
  on an account came is not toasted, nor a room's own starting character's.
- **Read** is kept in the browser for the account (`noshores.lore.read.<account>`); a chapter is read as the
  Compendium shows it. A chapter found and unread wears Destiny's small diamond, as do its book, its category's tile
  and the Compendium's tab.
- **The Compendium** shows it all in its Lore tab, one of its tabs beside the Titles, the emblems, the gear and the
  materials ([[The Compendium Becomes Destiny 2's Collections and Triumphs]], [[Menu]], "Compendium").

## Limits

- **Online only.** A page playing alone keeps no character, so no lore lies for it and it finds none, as it walks no
  quest ([[Quests]]).
- **Read in one browser.** Another browser, or a cleared one, shows every chapter found as new again.
