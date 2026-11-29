---
type: system
status: planned
code:
  - content/gear/triumphs.json
  - client/src/plus/titles.ts#TITLES
  - client/src/game/compendium/titlesTab.ts#TitlesTab
  - client/src/game/titleLine.ts#titleLine
---
# Titles

Titles after Destiny 2's ([[Titles Are Earned Through Triumphs and Seen by Everyone]],
[[The Compendium, Triumphs and Titles as Claude Builds Them]]): each title is a seal of triumphs, earned when every
one of them is done, worn one at a time and shown under the player's name wherever others see it.

## How it works

`content/gear/triumphs.json` holds the titles, each with its title, its seal's name, its words, its seal's art and its
triumphs. A triumph counts a moment the rules name (`moment`) when each of the moment's fields is one of the triumph's
`when`; with `distinct` it counts each different value of that field once; `lore` counts the chapters found of a book.
It is done when its count reaches its `target`.

The moments:

| Moment | Its fields |
|---|---|
| `felled` | `island` (a continent's id), `difficulty`, `rank` (minor to boss), `breach` (in a Breach's run) |
| `run` | `kind` (patrol, elite, playlist, sea), `tier`, `place` (an Elite Dungeon's), `island` |
| `seal` | `seal` (litany, weighing, ascent, holdfast), `tier` |
| `breach` | `breach`, `tier`, `find` (an encounter's or a hidden chest's key) |
| `garrison` | `node`, `clear` |
| `event` | `zone`, `heroic` (met) |
| `gathered` | `resource` |
| `lamp` | `island` |
| `road` | `quest` |
| `lore` | `book` |

## The page

- **The catalogue** is read in the page too (`plus/titles.ts`): a title by its number (the gear's) or id (the
  accounts' and the plates'), each triumph's place in the progress the gear message lays end to end, a title's
  triumphs with their counts, and its seal drawn as an emblem's sign from its `art`.
- **The Compendium's Titles** ([[Interface]], "Compendium"): the seals as large tiles, each its progress, its title once
  earned and a mark while worn; a seal's page with its title's progress bar, the press that wears the title or takes it
  off (`wearTitle`: its number plus one, 0 for none), and its triumphs as cards, each its count or a tick. A title
  earned and not yet seen wears Destiny's diamond, on its seal, the Titles tab and the menu's Compendium tab, until its
  page opens; seen is kept in the browser beside the lore's chapters read.
- **Where it shows** ([[Interface]], "Titles"): under the name on the menu's banner and Inspect's, at character select,
  on the Roster's rows and another player's details, and on the plate over another player's head, in capitals in its
  seal's accent; none worn shows nothing.
- **Toasts**: a title earned and each triumph done toast in the feed at the right, under the seal's sign
  (`gains.ts`); what a word holds when the room first sends progress is not toasted, as it was done before.

## Limits

- Built in this change; the sections above say what it is to be until its code lands.
