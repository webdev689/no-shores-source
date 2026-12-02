---
type: pick
area: Engine and World
verdict: Can't as a reader; its blocks leave the game by the owner's choice
effort: M
status: ported
dfo_paths:
  - src/formats/blocksFile.js
  - src/world/rmbLayout.js
dfo_commit: 1c0fd681 (main), run over the freeware data
---
# Pick - RMB Blocks

Daggerfall's 920 town blocks, which DFO reads from the game's files to fill every town.

## What comes over

- Nothing: World 2.0 grows every town along its ground with its own buildings
  ([[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]],
  [[The Towns Grow Along Their Ground Before Their Pull Request Merges]]).

## What stays behind

- Every block, its building and prop placements and its ground tiles.
- The readers themselves: No Shores holds no reader of Daggerfall's files ([[Readers of Our Own Formats Only]]).
- Flats (Daggerfall's sprites).

## Our version

None: every town grows along its ground with buildings of World 2.0's own ([[Towns]]), their plans in the
[[Town Library]] ([[Cities]], [[Layouts]]).
