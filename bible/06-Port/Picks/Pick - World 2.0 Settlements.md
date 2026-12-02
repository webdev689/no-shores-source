---
type: pick
area: Engine and World
verdict: Cut; its streets, plots and buildings come over by the owner's choice, with our own kinds
effort: M
status: ported
dfo_paths:
  - src/world/gen2/settle/settlementGen.js
  - src/world/gen2/data/styles.json
  - src/world/gen2/data/settlementTypes.json
  - src/world/gen2/data/prefabs.json
  - WORLD_2.0.md
dfo_commit: 4383c9cb (ccr-aff93cb4-gw1nto)
---
# Pick - World 2.0 Settlements

World 2.0's settlement generator: a town made from its ground in stages, its footprint, ways in, districts, streets,
plots and buildings, with its terrain shaped as part of it.

## What comes over

- The stages and their laws as the specification: the footprint by rays, gates scored by reach and slope, the
  harbour, main roads found over a cost grid, districts sown by rule and the ground terraced
  ([[Every Island Is Seen Whole and Reached by Nodes]]: "We will also utilize world 2.0/RMB").
- The town itself: its ways in, its streets along the contour, its plots, its buildings and its yards, growing every
  town along its ground ([[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]],
  [[The Towns Grow Along Their Ground Before Their Pull Request Merges]]).
- Its styles' and settlement types' laws (widths, plot sizes, setbacks, storeys, roofs), under no culture's name.

## What stays behind

- Its region sampler and Daggerfall-shaped records: Daggerfall's building types give way to our own kinds.
- Its ledger of building ids and home keys, until something saved names a town building.

## Our version

The town crate, `crates/town`, which grows every town along its ground ([[Towns]]) and keeps the buildings' plans
([[Town Library]]); the city crate, `crates/city`, its stages at a city's scale round it ([[Cities]]); and the layouts'
villages ([[Layouts]]).
