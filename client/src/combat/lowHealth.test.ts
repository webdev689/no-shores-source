import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FightEvent } from '../network/messages.ts';
import { LOW_SHARE } from '../plus/meter.ts';
import { FIGHTER_FLOATS, type FighterView, fighterView } from '../rules/fighters.ts';
import { BODY_FLOATS } from '../rules/movementRules.ts';
import { EVENT } from './cues.ts';
import {
  BEATS_AT_SHARE,
  CAUSE_KEPT_S,
  BEATS_NEAR_NONE,
  EASE_OFF_S,
  HEART_CUE,
  LowHealth,
  type OwnHurt,
  TOLL_CUE,
  beatsAMinute,
  lowDepth,
  lowHealthNode,
} from './lowHealth.ts';

const STANDING = { kind: 'idle' } as unknown as FighterView['action'];

/** A frame of `seconds` with the player (1) at `health` of 100, struck by `events`. */
function hurt(health: number, more: Partial<OwnHurt> = {}): OwnHurt {
  return {
    player: 1,
    own: { health, healthMax: 100, action: STANDING },
    nameOf: (id) => (id === 7 ? 'Drowned Warden' : undefined),
    events: [],
    told: false,
    atSea: false,
    quiet: false,
    feet: [0, 0, 0],
    seconds: 1 / 60,
    ...more,
  };
}

const blow = (kind: number, striker = 7): FightEvent => ({
  tick: 1n,
  kind,
  how: 1,
  striker,
  defender: 1,
  amount: 10,
  stroke: 0,
});

test('it stands at the low share and under, deeper and quicker as health falls', () => {
  assert.equal(lowDepth(LOW_SHARE + 0.01), 0, 'none over the share');
  assert.equal(lowDepth(0), 0, 'none at none: dead');
  assert.ok(lowDepth(LOW_SHARE) > 0.3);
  assert.ok(lowDepth(0.01) > 0.95 && lowDepth(0.01) <= 1);
  assert.ok(lowDepth(0.1) > lowDepth(0.2));
  assert.equal(beatsAMinute(LOW_SHARE), BEATS_AT_SHARE);
  assert.ok(Math.abs(beatsAMinute(0.0001) - BEATS_NEAR_NONE) < 0.1);
  assert.equal(beatsAMinute(0.5), 0);
});

test('the heart is heard as health falls low and then at its pace; a blow flares it', () => {
  const low = new LowHealth();
  assert.deepEqual(low.frame(hurt(60)), [], 'nothing over the share');
  const first = low.frame(hurt(25));
  assert.deepEqual(first, [{ cue: HEART_CUE, at: [0, 0, 0], whole: true }], 'a beat as it falls low');
  // At the share, 70 a minute: about 70 beats in 60 s of frames.
  let beats = 0;
  for (let frame = 0; frame < 60 * 60; frame++) beats += low.frame(hurt(25)).length;
  assert.ok(Math.abs(beats - 70) <= 1, `${beats} beats`);
  assert.equal(low.flare, 0);
  low.frame(hurt(20, { events: [blow(EVENT.hit)] }));
  assert.equal(low.flare, 1, 'a blow flares it');
  assert.ok(low.veil(false) > low.depth, 'flared over its depth');
  assert.equal(low.veil(true), low.depth, 'held still with motion reduced');
});

test('it eases off over 0.6 s once health is back over the share', () => {
  const low = new LowHealth();
  low.frame(hurt(10));
  const deep = low.depth;
  low.frame(hurt(80, { seconds: EASE_OFF_S / 2 }));
  assert.ok(Math.abs(low.depth - deep / 2) < 1e-9, 'half gone half way');
  assert.deepEqual(low.frame(hurt(80, { seconds: EASE_OFF_S / 2 })), [], 'no beat while it eases');
  assert.equal(low.depth, 0);
  assert.equal(lowHealthNode(low, false), null, 'gone');
});

test('never at sea, and dead it gives way to the death screen, which tolls as its words come', () => {
  const low = new LowHealth();
  assert.deepEqual(low.frame(hurt(10, { atSea: true })), []);
  assert.equal(low.depth, 0, 'none on a struck ship in a sea fight');
  low.frame(hurt(10));
  assert.ok(lowHealthNode(low, false));
  const grey = low.grey;
  const dead = { health: 0, healthMax: 100, action: { kind: 'dead' } } as unknown as OwnHurt['own'];
  const heard = low.frame(hurt(0, { own: dead, told: true, events: [blow(EVENT.killed)] }));
  assert.deepEqual(heard, [{ cue: TOLL_CUE, at: [0, 0, 0], whole: true }]);
  assert.equal(low.depth, 0);
  assert.equal(lowHealthNode(low, false), null);
  assert.equal(low.grey, grey, "its grey edges held under the death's drain, no colour back at the corners");
  assert.equal(low.cause, 'Slain by Drowned Warden', 'the foe as its plate names it');
  assert.deepEqual(low.frame(hurt(0, { own: dead, told: true })), [], 'tolled once');
  low.frame(hurt(100));
  assert.equal(low.grey, 0, 'standing again, the edges let go');
});

test('a death with a menu up tolls once the menu is gone, and not after the player stands', () => {
  const low = new LowHealth();
  const dead = { health: 0, healthMax: 100, action: { kind: 'dead' } } as unknown as OwnHurt['own'];
  assert.deepEqual(low.frame(hurt(0, { own: dead, told: true, quiet: true })), [], 'quiet under the menu');
  assert.deepEqual(low.frame(hurt(0, { own: dead, told: true })), [{ cue: TOLL_CUE, at: [0, 0, 0], whole: true }]);
  assert.deepEqual(low.frame(hurt(0, { own: dead, told: true })), [], 'once');
  low.frame(hurt(0, { own: dead, told: true, quiet: true }));
  low.frame(hurt(100, { quiet: true }));
  assert.deepEqual(low.frame(hurt(0, { own: dead, told: true, quiet: true })), [], 'a second death, under a menu');
  assert.deepEqual(low.frame(hurt(100)), [], 'stood again before the menu went: owed no more');
});

test('the last blow names its foe or the foul water, and nothing it cannot tell', () => {
  const low = new LowHealth();
  low.frame(hurt(50, { events: [blow(EVENT.drowned, 0)] }));
  assert.equal(low.cause, 'Drowned in the foul water');
  low.frame(hurt(50, { events: [blow(EVENT.hit, 99)] }));
  assert.equal(low.cause, null, 'a striker the page cannot name');
  low.frame(hurt(50, { events: [blow(EVENT.hit)] }));
  low.frame(hurt(80, { seconds: CAUSE_KEPT_S + 0.1 }));
  assert.equal(low.cause, null, 'a harm long past, standing, is no cause of a later death');
  low.frame(hurt(50, { events: [blow(EVENT.hit)] }));
  low.quiet();
  assert.equal(low.cause, null, 'left with the place');
});

test("a real fighter's numbers at a fifth of its health draw the vignette, and at half none", () => {
  const numbers = (health: number) => {
    const fighter = new Float64Array(FIGHTER_FLOATS);
    // Its health and its whole, among the fight's numbers after its body's (rules/fighters.ts).
    [fighter[BODY_FLOATS + 3], fighter[BODY_FLOATS + 4]] = [health, 200];
    return fighterView(fighter);
  };
  const low = new LowHealth();
  low.frame(hurt(0, { own: numbers(40) }));
  const node = lowHealthNode(low, true);
  assert.equal(node?.id, 'fight-low-health');
  assert.deepEqual(
    node?.children?.map((layer) => layer && layer.opacity),
    [Math.min(1, lowDepth(0.2) * 2), lowDepth(0.2) ** 2 * 0.75],
    'its rim and its reach, still with motion reduced',
  );
  low.quiet();
  low.frame(hurt(0, { own: numbers(100) }));
  assert.equal(lowHealthNode(low, true), null);
});
