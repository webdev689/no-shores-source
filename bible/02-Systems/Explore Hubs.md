---
type: system
status: live
code:
  - content/world/land/continent-1.json
  - content/world/regions.json
  - crates/layout/src/explore_hub.rs#laid
  - crates/layout/src/settle.rs#settle
  - client/src/game/nodes.ts#isExploreHub
  - client/src/game/nodes.ts#arrivalFacing
  - client/src/game/islandWords.ts#exploreEntry
  - client/src/game/seaMarks.ts#landfallMarks
  - server/arrival.ts#offRegionOf
  - crates/room-wasm/src/breach_door.rs#stand_gate
  - server/accounts/finding.ts#BREACH_ZONES
---
# Explore Hubs

An explore hub is a region's town: a social space drawn on its island's land, where Explore sets out from, reached
from the island's tiles by its Explore tile
([[Explore Sets Out From Each Region's Hub Town, Its Wilderness Changing Each Week]]). Saltmere's Beacon Shore holds
the first, Underbough.

## How it works

- **The node.** A hub is a drawn node of kind `social` in its island's land file, its id never ending `-social`,
  which names a city's social space ([[Cities]]); `isExploreHub` tells the two apart. It is listed among its region's
  nodes in `content/world/regions.json` ([[World Map]], "Regions"). Underbough's claim is a ring 640 m east to west and
  520 m north to south round (2811600, 1205300), 4.5 km south-east of Overlook's centre and 3.6 km from the coast,
  on a plain 2 to 3 m over the sea and all but flat, with its three spawns on a green at its west edge.
- **Its layout.** The settle lays each hub after every other node, and its claim comes after theirs among the claims
  each layout keeps clear of, so the others are laid as they are without it (`explore_hub::laid`, [[Layouts]], "Laid on
  the land"). Its section is its claim whole, its spawns are as drawn, and one lane, a track, runs from its first spawn
  to the middle of its claim, laid as a road as every layout's paths are. It carves nothing and stands nothing.
- **Its room.** The bake writes its node file as any drawn node's ([[Server]], "The bake"): its section, spawns and
  lane. As a social space its room stands no garrison and serves the counters its file lists, none, and a fall there
  kills as it does in a city's.
- **Reaching it.** Docked or ashore off its region, the island's tiles show an Explore tile for each hub the region
  holds, first among its places after a story mission under way ([[Interface]], "The island's tiles"): the town's name,
  its kind "Explore", no levels, and its press, "Explore", lands there. A landfall frames the region's places with the
  town among them; a player arrives at its first spawn facing from its spawns toward its middle. Its room takes a player
  from the sea only with the ship off its region (`offRegionOf`, [[Server]], "The host"); no gate leads into it.
- **The Breach's gate.** Underbough is the Drowned Vale's zone ([[Breaches]]): its room stands the gate where its
  layout stands the `breach-gate` module, and no other node's room does (`stand_gate`). The finder launches the Breach
  from it (`BREACH_ZONES`), its runs are named for it (`node-underbough--breach-<tier>--run-<8>`), and a test of the
  Breach copies it. A player launched for a run arrives at the gate from anywhere; one leaving the run comes back to
  the gate, wherever the ship lies; one who logs out in the run, which keeps no place, logs back in where they last
  stood in the town, out of the gate's company. Back at sea from the town, the ship lies where it lay: only a patrol
  zone left finds it off the zone's own region (`regionLeft.ts`, [[Game]], "At sea").
- **Not a city.** What reads a social space as a city's asks `isExploreHub` first: a town's mark stands over its own
  ground, its sheet on the held map is its own land and never the city's plan, no city's pier sloops lie off it, its
  arrival does not look down over a parapet, the port's tile stays the city's, and the stranger neither meets a
  player in it nor asks its room to hear her task, which its room refuses whether it has keepers or not.

## Limits

- Underbough is its place and its tile alone: no streets, houses, keepers, great oak or pathway stand in it, and its
  layout stands no `breach-gate` module, so no Breach's gate stands anywhere. A player launched for the Breach arrives
  at its first spawn, in no company, and no run's gate opens; the Saltgrass Downs' module is scenery alone.
- It sounds as a city's social space does (`audio/place.ts`), and the HUD names it a social space.
