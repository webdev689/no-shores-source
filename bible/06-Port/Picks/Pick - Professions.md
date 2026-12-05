---
type: pick
area: Gameplay Systems
verdict: Clean (the acts); Cut (the ranks' tiers and the reach, Daggerfall Unity's)
effort: L
status: ported
dfo_paths:
  - src/net/professionLaw.js
  - src/net/nodeLaw.js
  - src/systems/chopAct.js
  - src/systems/mineAct.js
  - src/systems/herbAct.js
  - src/systems/gatherBlow.js
  - src/systems/veinCrack.js
  - src/scenes/gatherContact.js
  - src/scenes/treeShake.js
  - src/scenes/treeFall.js
  - src/scenes/plantCut.js
  - src/scenes/treeHost.js
  - src/net/peer/peerGather.js
  - src/ui/professions/profPages.js
  - src/ui/professions/profReticle.js
dfo_commit: fc2a8e63 (audit; webdev689/dfo-online-reference, branch ccr-aff93cb4-gw1nto-audit)
---
# Pick - Professions

DFO's professions as its last, undeployed branch overhauled them: a rank from 0 to 100 in each, worked at nodes laid by
the day, each harvest worked with its tool on the thing itself, asking for care, never timing: a blow lands where the
look meets the trunk or the rock, the tree falls and breaks apart, the rock's crack spreads, the sickle reaps the
plants nearest the look; a page of ranks on the pause menu and a line for each gain. The owner asked for them ("DFO has
the unreleased versions of these built which can be adapted"):
[[Life Skills Come, Forestry, Quarrying, Gathering and Fishing, Each 0 to 100 With Its Own Tool]]. The Pick List's row
(`chopAct, mineAct, … gatherBlow`, Clean) is approved by it. Fishing comes from the paused fishing pull request, its own
pick: [[Pick - Fishing]].

## What comes over

- **The ladder** (`professionLaw.js`): the XP a level asks, 10 × n², the level its square root, 100,000 XP at most,
  and the rank words Novice, Apprentice, Journeyman, Expert and Master at 0, 25, 50, 75 and 100.
- **The yields** (`nodeLaw.js` `wholeYield`): a tree 2 to 4, ore 2 to 3, flora 1 to 3, water 1 to 2, a fraction left
  over a chance of one more.
- **The acts** (`chopAct.js`, `mineAct.js`, `herbAct.js`, `gatherContact.js`): a blow lands where the look meets the
  work, and a swing at the air counts nothing; a blow in the trunk's cut deepens it and counts double; a strike in the
  rock's spreading crack counts double; the sickle reaps the plants nearest the look, and a step among the uncut ones
  bruises the patch. Each ends with one ask; the room checks the time it took and keeps what the act claims within
  what it could.
- **The work's answer** (`treeShake.js`, `treeFall.js`, `veinCrack.js`, `plantCut.js`): the cut on the bark deepening,
  the tree shuddering away and falling about its root, breaking into logs, branches and dust, its stump left; the crack
  spreading from the rock's heart; each plant going under as it is cut.
- **The feel** (`gatherBlow.js`): the camera and the hand dipping as each blow lands.
- **What others see** (`peerGather.js`): the work shown on the figure, with art of our own.
- **The page** (`profPages.js`): each skill's level, rank word and a thin bar to the next.
- **Cancelling**: stepping off, a window opened or Esc ends the act and loses nothing.

## What stays behind

- The older timing acts on DFO's main (the shrinking ring, the glinting points, the stem held still): the overhaul
  replaced them.
- The ranks' node tiers and their XP cut: the owner's levels raise the amount and the odds of the rarer materials
  instead.
- The Basket and its finds, and Hunting with its Skinning Knife: not among the owner's four skills.
- Daggerfall Unity's reach (3.2 m), its weapon sprites and its ore, plant and fish names.
- The Foraging mod's tools, items and attribute bands (Harbinger451's work, [[Own Work]]).
- The day's silver finds: a gather's finds are Aurem, a Vestige or a piece of gear.

## Our version

[[Life Skills]] says how it works now; Claude's choices are in [[Life Skills and Explore as Claude Builds Them]].

- **The rules are Rust** (`crates/gear/src/skills.rs`): DFO's ladder, yields and ranks as they were, and the owner's
  level doing what DFO's node tiers did: each gather a level's share more, the rarer materials likelier by their tier,
  and the chances of Aurem, a Vestige or a piece of gear growing with it. One table a place
  (`content/lifeskills/tables.json`) in place of DFO's nodes by rank.
- **The room is the judge** (`crates/room/src/gather/`): E asks to begin at a node in reach, the act runs on the page,
  and its end is one ask, paid once its least time has passed, its care (clean or not) the page's word within what the
  act could claim. A node worked is spent for that player until the day turns.
- **The acts are the page's** (`client/src/game/skills/`): `chopAct.ts`, `strikeAct.ts` and `reapAct.ts` after
  DFO's three, one module for the act's frame (`skillAct.ts`), the ring round the crosshair drawn as the HUD draws
  (`actMeter.ts`), and the work's answer drawn in the scene's own layers (`workShown.ts`, `treeFall.ts`), not DFO's
  Three.js hosts.
- **What others see**: the figure swings the tool in the forge's own moves (felling, quarrying, reaping and angling,
  `client/src/game/skillMoves.ts`), and stands as it is where the forge has not drawn the move whole for its dress.
- **The page of ranks** is the inventory's Skills shelf ([[Menu]]), each gain a line in the feed.
