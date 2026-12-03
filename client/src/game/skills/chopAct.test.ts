import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CHOP, ChopAct, RING_PASS_S, ringAt, ringBand } from './chopAct.ts';
import { SWING_S } from './swing.ts';

const near = (actual: number, expected: number, said?: string) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${said ?? ''} ${actual} is not ${expected}`);

/** Steps `act` in 1/120 s frames until the ring stands in its band, and presses there. */
function chopInBand(act: ChopAct): number {
  let seconds = 0;
  for (let frame = 0; frame < 1000; frame++) {
    seconds += 1 / 120;
    act.step(1 / 120, false);
    if (act.inBand && !act.swing.busy) break;
  }
  act.step(0, true);
  return seconds;
}

test('the band is 12% of the notch at level 0, 16% at 50 and 20% at 100, and holds there past the ends', () => {
  near(ringBand(0), 0.12);
  near(ringBand(50), 0.16);
  near(ringBand(100), 0.2);
  near(ringBand(-5), 0.12);
  near(ringBand(140), 0.2);
});

test('the ring shrinks from three times the notch onto it in 0.9 s, on to half of it, then starts again', () => {
  near(ringAt(0), 3);
  near(ringAt(0.45), 2);
  near(ringAt(0.9), 1);
  near(ringAt(RING_PASS_S), 0.5);
  near(RING_PASS_S, 1.125);
  const act = new ChopAct(0);
  act.step(RING_PASS_S + 0.1, false);
  near(act.ring, ringAt(0.1), 'a new pass');
});

test('a chop in the band is a clean cut worth two, one outside it is worth one, and the ring starts again', () => {
  const act = new ChopAct(0);
  act.step(0.2, true);
  assert.deepEqual([act.points, act.cuts, act.lastClean], [1, 0, false], 'the ring at 2.6 times the notch');
  near(act.ring, 3, 'the ring starts again after a chop');
  act.step(0.9 - 0.05, false);
  assert.ok(act.inBand);
  assert.deepEqual(act.step(0.05, true), ['swing', 'clean']);
  assert.deepEqual([act.points, act.chops, act.cuts], [3, 2, 1]);
  assert.equal(act.clean, false, 'one chop was not clean');
});

test('a chop while the swing is under way counts nothing; the swing lands its blow on the hit frame', () => {
  const act = new ChopAct(100);
  act.step(0, true);
  assert.equal(act.chops, 1);
  act.step(0.2, true);
  assert.equal(act.chops, 1, 'still swinging');
  assert.deepEqual(act.step(0.1, false), ['land']);
  act.step(SWING_S - 0.3, true);
  assert.equal(act.chops, 2, 'the swing ran out in that step, so the press chops');
});

test('the tree is down at five; every chop clean is the clean act', () => {
  const act = new ChopAct(100);
  chopInBand(act);
  chopInBand(act);
  assert.equal(act.done, false);
  act.step(0.82, false);
  const third = act.step(0, true);
  assert.ok(third.includes('done') && third.includes('clean'));
  assert.deepEqual([act.points, act.chops, act.cuts, act.done, act.clean], [6, 3, 3, true, true]);
  act.step(1, true);
  assert.equal(act.chops, 3, 'a felled tree takes no more chops');
  const plain = new ChopAct(0);
  for (let chop = 0; chop < 5; chop++) plain.step(SWING_S, true);
  assert.deepEqual([plain.points, plain.done, plain.clean], [CHOP.need, true, false]);
});
