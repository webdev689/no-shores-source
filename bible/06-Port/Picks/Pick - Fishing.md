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
dfo_commit: fc2a8e63 (audit; webdev689/dfo-online-reference, branch ccr-aff93cb4-gw1nto-audit)
---
# Pick - Fishing

DFO's fishing on its last branch, never released: the rod drawn back, cast, waiting, the bite and the reel, a line from
its tip to the float, and the act under it, nibbles while waiting, a strike too early scaring the fish, a strike in its
moment hooking it, a fighter darting and resting and tiring in the catch zone, the line straining off it and the hook
slipping at full strain. The owner asked for it
([[Fishing Comes From DFO's Rod, Off the Deck Too, and a Keeper in Overlook Trades Fish]]), and for it as the life skill
Fishing ([[Life Skills Come, Forestry, Quarrying, Gathering and Fishing, Each 0 to 100 With Its Own Tool]]). The Pick
List's row (`chopAct, mineAct, fishAct, …`, Clean) is approved by them. It comes by the paused fishing pull request,
adapted.

## What comes over

- **The act** (`fishAct.js`, its `FISH_ACT` table): every phase, timing and number, as Rust in `crates/fishing`, so
  the room plays it and the page predicts it to the bit; the throw's length by the wind held, the wait shortened at
  dawn and dusk and lengthened in a storm. Its tests' cases (`fb0930b_fishtired.test.js`: a tired fish comes in) are
  the crate's own tests.
- **The host's rules** (`fishHost.js`): where a cast is taken, the cast point ahead of the look within the rise it
  allowed, the bite rolled as the line lands and the catch paid as it ends; now the room's.
- **The line** (`fishLine.js`): the rod's tip to the float, sagging while slack and taut once the fish pulls.
- **The float's way** (`toolForge.js` `castPoint`, `floatOf`): dangling, flying, bobbing, dipping and running.
- **The rod in the hand** (`toolForge.js` `rodHand`, `toolforge.test.js`): each frame chosen from the act as `rodHand`
  chose it, the same six states and frames (Idle 1, Wind 4, Fly 4, Wait 2, Tug 3, Haul 4).

## What changes on the way

- **A life skill.** A fish landed pays Bog Pearl as any gather pays, with Fishing's XP and its chances; no kinds of
  fish, no fish items.
- **The catch zone widens with the Fishing level**, 5 to 8 degrees either side of the look, where DFO widened it by
  rank and by bands the game has none of; the bite's window stays 0.6 s.
- **A missed bite, a slipped hook and a fight run too long lose the fish**, where DFO still brought in a plain haul
  ([[A Missed Bite, a Thrown Hook or a Fight Run Too Long Loses the Fish]]).
- **The room decides everything**: the bite on its dice, the strain and the slip; the page only predicts.
- **The rod is the forge's own** (`tools/forge`), not `fptools.py`'s and `lifetools.py`'s frames keyed to Daggerfall's
  WEAPON records; until its frames are published, the first person moves its rest by each frame's motion.
- **A third-person move** of the forge's own (`angle`) shows others fishing, which DFO had none of.
- **The line and the float are world ribbons**, where DFO drew the line in whole texels of the 320 x 200 screen and
  the float as a sprite.
- **Dawn and dusk** halve the wait on the sun's own ramp, where DFO halved it at the game's hours 7 and 17.

## What stays behind

- `toolArt.js`'s Daggerfall tool pictures: the forge draws ours.
- DFO's "Gentle acts" setting, its fatigue guard and its splashes.
- Schools, fishing off a deck, fish kinds, trophies, weapons from the water, the keeper trading fish and rod skins:
  the paused pull request's, not yet brought.

## Where it lives

[[Fishing]] holds the code list.
