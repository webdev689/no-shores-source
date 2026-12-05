---
type: claude-calls
date: 2026-12-03
status: in force
---
# Life Skills and Explore as Claude Builds Them

> "I want you to build all of this, adapt what's needed, research thoroughly, and even build our new explore system in
> full. This is your baby and I'm granting you full autonomy to take on this entire project."

Claude's choices in building
[[Life Skills Come, Forestry, Quarrying, Gathering and Fishing, Each 0 to 100 With Its Own Tool]] and
[[Explore's Blocks Hold Patrolled Ruins, Airship Waves, Dungeons and Questlines, and Material Nodes Return]]. Each is
the owner's to change. What came over from DFO Online is in [[Pick - Professions]]; how it all works
now is in [[Explore's Forest]] and [[Menu]]. Fishing's own calls are in [[Fishing as Claude Builds It]].

## The skills' numbers

| Call | Choice |
|---|---|
| What each gather draws from | A table for each island and one for Beacon Shore's Explore (`content/lifeskills/tables.json`): in each skill, its ship material weighs 60, the island's own resource 30 where that skill works it, every other material of the skill 10. Fishing has Bog Pearl alone |
| Rarer odds by level | Each material's weight grows with the level by its rarity: the ship material's stays, the island's own doubles by 100, another island's triples |
| How much a gather gives | DFO's: a tree 2 to 4, ore 2 to 3, flora 1 to 3, water 1 to 2, each as likely; times one and the level's share (twice at 100), and a quarter more for a clean act; a fraction left over is the chance of one more |
| XP | A tree 30, ore 35, flora 25, water 45, 15 more for each step of rarity of what was got, half again for a clean act |
| Aurem, a Vestige or a piece | Drawn apart on each gather: Aurem 12% at level 0 to 20% at 100, 3 to 9 times one and the level's share; a Vestige 2% to 5%, a Minor's; a piece of gear 0.5% to 2%, at the level of the foes where it was gathered |
| The tools | Every character has all four. The tool comes out for the act, the weapon put away, and goes away after |

## The acts

| Call | Choice |
|---|---|
| Which acts | DFO's last, undeployed overhaul: a blow lands where the look meets the trunk or the rock, never on a timing |
| How many blows | A felling five chops, a quarrying four strikes (DFO's lowest rank's), a reaping the patch's plants; a blow in the cut or the crack counts two |
| The quickest an act can be | A felling 1.35 s, a quarrying 0.9 s, a reaping 0.42 s a plant, from the room's answer; the room pays nothing said done sooner, the page timing its act from that answer |
| How the skill helps the act | The cut a chop must land in widens from 0.16 m to 0.26 m by level; at 100 a strike may land 1.3 times as far from the heart and still be in the crack |
| Which node E works | Of the nodes within reach, the one nearest the look, as its blows land where the look meets it |
| Stepping off | Walking more than a metre past a node's reach ends the act and loses nothing, as Esc or a window does |
| DFO's extras left out | Its attribute bands, gentle acts, specialisations and wet ground |
| The feel | Each blow dips the view and the hand a little, more for a blow in the cut; chips lie about 1.2 s and dust 2.2 s; a felled tree's branches and leaves lie 9 s, its logs 45 s |

## The work's answer

| Call | Choice |
|---|---|
| A shrub on an island | Worked as a patch of five plants, each going under as the sickle reaps it |
| A felled tree | It shudders, falls about its root and breaks into logs, branches, leaves and dust where it strikes; its logs lie on after the rest, and a log a player walks onto is gone |
| The stump | It stands as high as the tree was cut, or low where its felling was not seen; its top cut wood with a ring of bark and a darker heart |
| A log | A ten-sided length of bark lit as the sun falls on it, its ends cut wood as the stump's top |
| A rock | On a sea island, its crack spreads from the heart until it covers the rock; a spent rock stands cracked through. A dungeon's vein and a pile are not drawn cracking |
| A spent node | Stands worked out (a stump, a rock cracked through, a patch reaped) until it stands again for that player at the day's turn |
| A pile | Its forge picture shows it worked and spent: no tree of it falls, breaks or stands a stump or a cut |
| Another's swing | A blow at a time, as fast as the player's own swing and at rest between, a blow every 1.2 s (a reap every 1 s): the room tells only that the work goes on |

## The skills on the page

| Call | Choice |
|---|---|
| Where the skills stand | A Skills shelf in the inventory beside Consumables and Materials: each skill's level and rank word, its XP to the next level and a brass bar |
| A skill's card | On hover or focus: what it works and where, what it gives, the rarer odds and the bonus chances at its level |
| The feed | "+45 Forestry XP" for each gather, and "Forestry 35" as a level is reached, with its rank word where the rank changes |

## Explore's rooms

| Call | Choice |
|---|---|
| Into the forest | The ride's end, 8 m short of the ride's 2,150 m, is the way into block 1 ("Into the forest") |
| A block's company | Eight players a room, with copies as it fills; a company plays a copy of its own (not yet built) |
| Back and home | A press at a way in goes back a block; holding E there 1.2 s goes home to Underbough. Block 1 offers home alone |
| The week turning | A block of a week gone is not joined ("The forest has changed"), and a reload mid-trip lands at the hub town, the trip ended |

## What a block holds

| Call | Choice |
|---|---|
| Which blocks are barren | A glade always; a stand one week in three |
| The waves | Two in the first five blocks, one more each five blocks deeper, at most five; each two to four foes, one more for each player past the first, at most three more; the first comes once a player stands in the block |
| The way on cleared | Once the last wave is down, the block stays open for its room's life; a new copy starts again |
| Which blocks have a dungeon | One in four of the blocks that are neither a village nor a glade; its door one of a sea island's three, its tier by depth: Normal to depth 10, Elite to 20, Abyss deeper, each asking what a sea dungeon of its tier asks |
| Out of a block's dungeon | Before its door, facing out |
| The Grey Tithe's patrols | A village has a band of 2 to 4 at each of its posts walking a beat; an Elite leads one band in three from depth 6 and every band from depth 11. A gorge, ridge, climb or cave has a light band of two one block in two; a stand or a glade none |
| The dead | A village 3 to 5, any other block 0 to 2, about a third each posed where they fell, beside a note, or to search |
| A body searched | Once a week by each character; it gives one material from the region's table, as much as a level-0 gather, with a level-0 gather's chance of Aurem, a Vestige or a piece |
| The notes | Sixteen, each a few lines about the Grey Tithe, read at the body |
| A questline | One note read in five begins one, the first time that week, unless one is under way: a marked body two blocks deeper, then a cache four deeper, each there for that character alone. The cache gives a material and 10 Aurem for each block of its depth. One at a time, lasting the week |
| A block's nodes | Two or three of its own trees for Forestry and one or two of its ferns for Gathering, as many as a sea island's trees and shrubs; no rocks, which a block stands none of; any tree, the great and elder ones too |
| Their table | The hub town's region's, Beacon Shore's for Underbough, the table a body searched there draws from |
| A node worked | Spent for that character in every copy of the block until the day turns at 09:00 UTC, as a sea island's; a new week's forest starts afresh |

Replaced in part by
[[Chests and What Is Searched Give Materials One Time in Ten, the Life Skills Being Where They Come From]]: a body's and
a cache's material one time in ten, and a body's Aurem every time.
