---
type: system
status: planned
code:
  - content/gear/triumphs.json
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

## Limits

- Built in this change; the sections above say what it is to be until its code lands.
