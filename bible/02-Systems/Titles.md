---
type: system
status: live
code:
  - content/gear/triumphs.json
  - crates/gear/src/triumphs.rs#titles
  - crates/gear/src/triumphs.rs#Moment
  - crates/gear/src/triumphs.rs#count
  - crates/gear/src/triumphs.rs#count_kept
  - crates/gear/src/triumphs.rs#collect_due
  - crates/gear/src/triumphs.rs#held_keys
  - crates/gear/src/triumphs.rs#wear_title
  - crates/protocol/src/gear_state_wire.rs#gear_bytes
  - client/src/plus/titles.ts#TITLES
  - client/src/game/compendium/titlesTab.ts#TitlesTab
  - client/src/ui/titleBand.ts#titleBand
---
# Titles

Titles after Destiny 2's ([[Titles Are Earned Through Triumphs and Seen by Everyone]],
[[The Compendium, Triumphs and Titles as Claude Builds Them]]): each title is a seal of triumphs, earned when every
one of them is done, worn one at a time and shown under the player's name wherever others see it.

## How it works

- **The file.** `content/gear/triumphs.json` holds the titles, each with its title, its seal's name, its words, its
  seal's art and its triumphs; the rules read it once (`gear::triumphs::titles`), and the wire numbers the titles and
  the triumphs in its order.
- **A triumph** counts a moment the rules name (`moment`) when each of the moment's fields is one of the triumph's
  `when`; a field the moment lacks matches nothing. With `distinct` it counts each different value of that field once;
  `lore` counts the chapters found of a book (from `Character.lore`), and a title it completes is kept as the chapter
  is found. It is done when its count reaches its `target`, and never counts past it.
- **Kept on the character** (`titles`, `title`, `triumphs`, `collected`), left out of a save while empty. A title is
  kept the moment its last triumph is done, for ever; one is worn or none (ask 101: the title's number plus one, 0 to
  take it off; one not kept is refused as not kept). Progress made in one room is carried into the accounts' copy as
  the story and lore are (`carry_forward`): counts by the higher, values seen by both, titles and the record by both.
- **Counted on read.** What a character's save already holds counts once as it is read (`count_kept`): each
  Breach's Steward laid to rest at a tier (`story.breaches`), each house's road finished (`quests.roads`) and each
  kind of fish kept (`catches`) is a moment, and a triumph's count is raised to how many of them it counts, never added
  to, so a Steward laid to rest at both tiers counts two toward `again-and-again` however often the character is read.
  The tier's emblem is kept apart from it, by `keep_breach_emblems_won`.
- **Where each moment is counted**, with its fields:

| Moment | Where | Its fields |
|---|---|---|
| `felled` | every player paid a kill (`Room::pay_kill`) | `island` (the room's continent, none on a ship's deck or in a sea dungeon, which is none of the named islands; the island's emblem rolls only with it), `difficulty`, `rank` (minor to boss), `breach` (in a Breach's run, and for a foe of its gate's Waking), `forest` (in a hub town's forest's block or its dungeon, the hub town's node id) |
| `run` | each kept player in a run as its cache opens, once a room each (`keep_cache`) | `kind` (patrol, elite, playlist, sea), `tier`, `island`, `place` (an Elite Dungeon's id), `forest` (a hub town's forest's dungeon's, the hub town's node id) |
| `seal` | each player in the run as a seal breaks (`break_seal`) | `seal` (litany, weighing, ascent, holdfast), `tier` |
| `breach` | each kept player as a Breach's encounter is won, every time, and as a hidden chest is first opened in a week (`breach_cleared`) | `breach`, `tier`, `find` (the encounter's or the chest's key) |
| `garrison` | each player a node's clear pays (`pay_garrison_clear`) | `node`, `clear` (mission, dungeon, boss) |
| `event` | each player a won public event lays a chest for | `zone`, `heroic` ("met" when met) |
| `gathered` | each gather by a life skill, a fish caught too (`Character::gather_by_skill`) | `resource` (its material's id) |
| `lamp` | a passage lamp first lit in a week (`light_lamp`) | `island` |
| `road` | a quest's last task done | `quest` |
| `waves` | each player in a barren block of a hub town's forest as its last wave is down (`Room::beat_forest_waves`) | `forest` (the hub town's node id), `tier` (the tier the block's dungeon stands at by its depth: normal to depth 10, elite to 20, abyss deeper) |
| `searched` | one of a hub town's forest's dead searched, a questline's marked body among them (`Character::search_dead`) | `forest` |
| `fish` | each fish landed (`Character::land_fish`) | `fish` (its kind's id) |

- **Saltwarden's of Underbough's forest.** Under the Downs counts its dungeons' runs, Public Service its waves beaten,
  Above and Beyond its waves beaten at elite or abyss (deeper than depth 10), Lamplit Ways its dead searched
  ([[Explore's Forest]], [[The Downs' Rewards in Overlook's Region as Claude Builds Them]]).
- **On the wire** the gear message carries the titles earned by number, the one worn plus one (0 none), every
  triumph's progress in the file's order, and the Compendium's record. A shown character carries the worn title's id
  (`shown.title`), so the Roster's people and Inspect carry it, and a plate over a player's head carries it too, on
  land and at sea.

## The Compendium's record

`Character.collected` is a sorted set of keys for what a character has ever held, added from what it holds as it is
read, as every ask is done (with what it held before the ask), as XP is earned and as a node is gathered
(`collect_due`); nothing leaves it.
Its keys, exactly:

- `item:<source>:<kind>`: a rolled weapon or armour piece held at Magic or above; `<source>` one of `world`,
  `dungeon`, `elite`, `abyss`, `sea`, `breach`; `<kind>` the kind's key as the page's `kindKey` names it
  (`double_daggers`, `sword`, ..., `head`, `torso`, `arms`, `legs`). A cloak is had only named.
- `module:<kind>:<rarity>`: a ship's module held, `<kind>` one of `guns`, `hull`, `sails`, `rigging`, `<rarity>` one of
  `normal`, `magic`, `rare`, `legendary`, `atheric`.
- `named:<id>`: a named piece held, by its id in `content/gear/items.json`.
- `material:<name>`: a material once held at all; `<name>` one of `aurem`, `shapes`, `weapon_fragments`,
  `armor_fragments`, `weapon_essence`, `armor_essence`, `fruit`, `resource:<id>` (an island's resource by its
  id in `content/gear/resources.json`), `ship:timber`, `ship:canvas`, `ship:iron`, `ship:heartwood`.

Emblems, cosmetics, hulls and dress are their own lists, already kept.

## The page

- **The catalogue** is read in the page too (`plus/titles.ts`): a title by its number (the gear's) or id (the
  accounts' and the plates'), each triumph's place in the progress the gear message lays end to end, and a title's
  triumphs with their counts.
- **The seal** is drawn as a shield from the seal's `art` (`plus/sealShield.ts`): gold on its ground once earned,
  gunmetal on grey before, its sign embossed, an earned one glinting now and then.
- **The Compendium's Titles** ([[Menu]], "Compendium"): the seals in a grid of the Lore's tiles, each its shield,
  its progress, its title's band once earned and a mark while worn; a seal's page with the large shield, its title's
  progress bar, the press that wears the title or takes it off where the room can be asked (`wearTitle`: its number
  plus one, 0 for none), and its triumphs as cards, each its count or a tick. A title earned and not yet seen wears
  Destiny's diamond, on its seal, the Titles tab and the menu's Compendium tab, until its page opens; seen is kept in
  the browser beside the lore's chapters read.
- **Where it shows**: a title worn shows as Destiny 2 shows one
  ([[Titles Are Earned Through Triumphs and Seen by Everyone]]), the same band everywhere it stands (`titleBand`,
  `ui/titleBand.ts`): its name in pale capitals, spaced wide, with a dark shadow, on its seal's ground lifted a little
  toward its accent so the words read at 4.5 to 1 or better, between two lines of the accent lightened a third toward
  white (`titleInk`), the band's ends fading out over 8 px (16 at twice the size) in three dithered steps. Laid afresh
  it wipes in from the left over 150 ms (at once under reduced motion). It stands under the name on the menu's banner
  and Inspect's, across the figure at character select and under the house on each slot's banner there, beside the name
  and tag on the Roster's rows (the name giving way to it), and under the name on the plate over another player's head,
  which is laid wide and tall enough to hold it. None worn shows nothing.
- **Toasts**: a title earned and each triumph done toast in the feed at the right, under the seal's sign
  (`gains.ts`). A character's record arriving whole is not toasted: when the record before was blank (no triumph
  counted, no title) and the next word finishes more than one triumph at once or holds a title, nothing toasts, as when
  a claimed character's gear follows a starting character's.

## Limits

- A hidden chest counts once a week at each tier, as it pays: a chest's triumph counts each chest once, so nothing is
  lost.
- A run counts once a room for each kept account, so a cache that opens again after its end post stands again counts
  only a party that has not yet counted there.
