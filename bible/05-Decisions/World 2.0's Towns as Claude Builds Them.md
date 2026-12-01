---
type: claude-calls
date: 2026-12-01
status: in force
---
# World 2.0's Towns as Claude Builds Them

Claude's calls in building [[World 2.0 Grows Every Town With Its Own Buildings, and Daggerfall's Town Blocks Go]].
Each is the owner's to change.

DFO's World 2.0 is the specification, read as [[Porting from DFO]] asks: its generator (`src/world/gen2/settle/`,
`gen2/data/prefabs.json`, `styles.json`), its settlements (`src/world/settlement/`, and its note
`bible/03-World/RMB-Contracts.md`) and the Imperial City fabric that meshes its buildings and their rooms
(`src/world/imperialFabricModels.js`), at `webdev689/dfo-online-reference` commit `4383c9cb`.

| Call | Chosen | Why |
|---|---|---|
| The order | Six stages, each its own pull requests, each merged on the owner's yes: (1) the town plan in the rules; (2) the buildings drawn; (3) the cities stand it; (4) the rooms inside; (5) the patrol areas' villages; (6) the blocks go | Each stage ships and is tested alone; the blocks keep the game whole until what replaces them stands |
| 1. The town plan | World 2.0's stages after the districts the city crate already lays: its streets, plots, buildings (a footprint, storeys, doors, a kind and the town's style), its wells, markets, walls, docks, fields and gardens, and the ground under them as pads joined by steps, stairs, ramps and bridges, in Rust, so the server and the page agree to the bit ([[Agree to the Bit]]). Built beside the blocks, not yet drawn | The rules own the ground a player walks; the rest stands on it |
| A building's key | Minted by a ledger, never derived from its shape, as DFO's `settlementIds` does: a building keeps its key when the generator changes, and a removed one's key is never minted again | What players own or are sent to keeps its building |
| 2. The buildings drawn | The fabric's mesher in TypeScript for WebGPU: walls and roofs in the town's style, pitched or hipped roofs, ledges and balconies, its door turned to its street. Their materials are keyed by our own ids ([[Our Own Keys for Materials, Places and Items]]) | Not Daggerfall's models, so not filed under Daggerfall's texture numbers |
| 3. The cities | The three port cities and the six ruined cities stand World 2.0's plan: their ground paved from its pads and streets, not block tiles; their lamps, lights, rubble and collision from its buildings. The landmark, the social space, the wall and its gates stay as they are | The owner's "Everywhere"; the motifs are the cities' own |
| 4. The rooms | The fabric's rooms inside each building that has a door to walk in | The owner's "their own rooms inside" |
| 5. The patrol areas | Hamlets, farms, ruins, keeps, graveyards, shrines, covens and cave mouths grown at a village's scale; a dungeon's way in stands on its own ground. The outposts' slots stay where they are, each plot still level and bare | The owner's "Everywhere": nothing of the blocks is left |
| 6. The blocks go | `content/world/rmb/`, the code that reads it and its block names, and the town blocks' place among [[Own Work]]'s exceptions | The owner's "Nothing of Daggerfall's town blocks is left in the game" |

## Not settled by this

- What each town's buildings look like beyond World 2.0's styles: the port cities keep their own design and motif
  ([[Every Island Is Seen Whole and Reached by Nodes]]); a style of the owner's choosing is the owner's.
- The props in the streets and the furniture in the rooms: the forged props are Daggerfall's models measured
  ([[Forged Models]]), and this decision names the town blocks and the buildings, not them.

Links: [[Cities]], [[Layouts]], [[Pick - World 2.0 Settlements]], [[Pick - RMB Blocks]].
