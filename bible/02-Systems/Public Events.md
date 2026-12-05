---
type: system
status: retired
code:
  - crates/layout/src/grounds.rs#mark
  - crates/layout/src/grounds.rs#store_boxes
  - crates/layout/src/grounds.rs#grounds_of
---
# Public Events

The public events are gone from the game, the Fissure and the Grey Tithe's raid with them, as the Saltgrass Downs
they ran in goes ([[Every Patrol Zone Goes With All It Holds, and the Passages With It]]: "Gone"). No room runs one,
no snapshot carries one and no page shows one. Their design is the decisions'
([[Public Events Run on a Clock, After Destiny 1]], [[Public Events Are Built in Full, on Claude's Autonomy]],
[[Public Events as Claude Builds Them]]).

## What they gave, and where it comes from

Nothing a player earns comes from a public event. Each reward an event gave comes from Underbough's forest
([[The Downs' Rewards in Overlook's Region as Claude Builds Them]]):

- **Public Service, Above and Beyond and Storm Slate**: the airship's waves beaten there ([[Titles]], [[Gear]]).
- **The Reefwall's Old Boss**: found once as the airship's waves are beaten there deeper than depth 10 ([[Quests]]).
- **Fissure Crystals and Tithe Strongbox**: one time in 8 as the airship's waves are beaten there, each once
  ([[Decorating]]).
- **The day's first heroic chest's Essence**: the day's first waves beaten there pay one Essence of each stock
  ([[Explore's Forest]]); a save that holds the chest's day reads as that day's Essence paid (`Today.waves_essence`).

## What of their code stands

- **Wire**: the snapshot's `public_event` is deprecated, its `PublicEvent` and `PublicMark` kept only as its type so
  the field numbers hold. The events' numbers 16 to 24, the ask 21, and a gear drop's kind 3 and its `tier` stand
  for nothing and are never given again ([[Server]]).
- **Rules**: an event's chest's pay, which the band's patrol hour measures (`gear::band`'s `CHEST_XP` and its fellows,
  [[Activities]], "The band").
- **Layouts**: the Downs' event grounds the bake plans, its hamlet's stores and its wilds' growth spots
  (`layout::grounds`), which go with the Downs ([[Layouts]]).
