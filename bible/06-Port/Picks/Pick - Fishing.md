---
type: pick
area: Gameplay Systems
verdict: Clean (the act); Cut (the host, the line and the forge's rod wear Daggerfall's records)
effort: L
status: ported
dfo_paths:
  - src/systems/fishAct.js
  - src/scenes/fishHost.js
  - src/combat/fishLine.js
  - src/combat/toolForge.js
  - src/combat/toolArt.js
  - test/combat/toolforge.test.js
  - test/systems/fb0930b_fishtired.test.js
  - tools/sprite-forge/fptools.py
  - tools/sprite-forge/lifetools.py
dfo_commit: fc2a8e63 (audit)
---
# Pick - Fishing

DFO's fishing on its last branch, never released: the rod in the hand in first person, drawn back, cast, waiting, the
bite and the reel, a line from its tip to the float, and the act under it, nibbles while waiting, a strike too early
scaring the fish, a strike in its moment hooking it, a fighter darting and resting and tiring in the catch zone, the
line straining off it and snapping at full strain. The owner asked for it ("Its an actual fishing rod in the forge
along with the developed minigame") and for all of it ("I want you to build all my approved listings with 100%
fidelity and detaul"): [[Fishing Comes From DFO's Rod, Off the Deck Too, and a Keeper in Overlook Trades Fish]].

## What comes over

- **The act** (`fishAct.js`, its `FISH_ACT` table): every phase, timing and number, now Rust in `crates/fishing` so
  the room plays it and the page predicts it to the bit; the throw's length by the wind held, the wait shortened at
  dawn and dusk and in a storm.
- **The host's rules** (`fishHost.js`): where a cast is taken, the cast point ahead of the look within the rise it
  allowed, the catch rolled as the line flies, and the catch paid as it lands; now the room's.
- **The line** (`fishLine.js`): the rod's tip to the float, sagging as it slackens and drawn taut as the fish pulls.
- **The rod in the hand** (`toolForge.js` `rodHand`, `fptools.py`'s rod, `lifetools.py`'s `rod`): the same six
  states and frames (Idle 1, Wind 4, Fly 4, Wait 2, Tug 3, Haul 4), each frame chosen from the act as `rodHand` chose
  it, the tip where the line is tied.

## What changes on the way

- **The rod is drawn as a held thing**, the hands in the gauntlets worn as the flask's (`fprod.py` through
  `fpheldforge.py`), not as `fptools.py`'s bare tool frames keyed to Daggerfall's WEAPON records.
- **The fish are our own**: 19 kinds in `content/fishing/fish.json`, by water, band, hours, weather and school, none of
  DFO's deep-water names; their pictures are made in Blender by `tools/item-pictures`.
- **The room decides everything**: the catch on its dice, the bite, the strain and the snap; the page only predicts.
- **A third-person pose** of the forge's own (`angling.py`, the rod a prop) shows others fishing, which DFO had none of.

## What stays behind

- The net on DFO's `main`, the fishing fleet and boats, the Deep Waters fish and the passive fish: other systems, or
  [[Own Work]]'s.
- `items/fish.py`'s fish pictures: our fish are drawn by `tools/item-pictures`.

## Where it lives

[[Fishing]] holds the code list.
