---
type: decision
date: 2026-12-03
status: in force
---
# A Run's Dungeon Map Starts Blank, Shows Only Where You Walked, and Your Mark Casts a Light

> "Theres also an issue with the dungeon map where it shows your placement wrong. Plus your character mark on the map
> needs to be more visible and unexplored areas shouldnt show. Please figure this out and come back when everything is
> 100%"

Asked whether a dungeon's map should start blank each run or keep what earlier runs found, the owner chose:

> "Blank each run (Recommended)"

Asked what counts as explored, the owner chose "Walked only", the option that read "Only the rooms and corridors you've
set foot in show." Asked how their mark should show, the owner chose "A light cone", the option that read "The arrow
plus a pale wedge spreading ahead of it, showing which way you look." Asked where the placement looked wrong, the owner
answered:

> "Stop asking"

## What it settles

- **Each run's map starts blank.** Nothing a run found is kept for the next: the map is let go as the player comes
  out of the dungeon. It replaces the call "The map kept" in [[Dungeons as Claude Builds Them]].
- **Only where the player has set foot shows.** The rooms and corridors walked are drawn; nothing is drawn from being
  seen. It replaces "only what the player has walked or seen" in that note's call "The 3D map".
- **The player's mark casts a light.** The arrow, with a pale wedge spreading ahead of it the way the player looks.
- **The mark stands where the player stands.** The placement is the map's own to get right (a fault, not a choice).

## Claude's calls

| Call | What | Why |
| --- | --- | --- |
| A room drawn whole | A room is drawn whole once a foot is set in it; a corridor or a flight cell by cell as it is walked, a flight's cell on both its storeys | A room is one place, set foot in at once |
| A rejoin keeps the run's map | Joined again in the same run, the map is as it was; only coming out of the dungeon lets it go | Still the same run |
| Only a read of the feet opens a room | The feet are read five times a second and a step between two reads walked through; a point between two reads draws a corridor's cell but never a room | A step cut across a corner must never draw a hidden vault |
| The light | Up to 9 m ahead, never under 56 or over 120 paper pixels; 34° each side, softening out by 42°; at most 0.8 strong, fading out past 0.3 of its reach; at 0.4 on another storey than the one looked at; laid on the floor, so it lies down with the map's tilt | Found at a glance at any zoom, never hiding the map under it |
| The arrow | 30 interface pixels where it was 18, haloed in the parchment's pale | Found at a glance on dark ink |
| Where the arrow points | The way the player looks, as the land map's arrow does | The light shows "which way you look" |

[[Dungeon Map]], [[Pick - Dungeon Map]], [[The Dungeon's Map Is Held in the Hands, as the Land's Is]],
[[The Hidden Vaults and Breakables as Claude Builds Them]].
