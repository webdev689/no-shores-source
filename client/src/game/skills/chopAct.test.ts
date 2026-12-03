import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CHOP, ChopAct, inCut, notchReach } from './chopAct.ts';
import type { TrunkContact } from './contact.ts';
import { LANDS_S, SWING_S } from './swing.ts';

/** The look on the trunk `height` metres up it and `bearing` round it, or past it. */
const wood = (height: number, bearing = 0, onWood = true): TrunkContact => ({
  on: onWood,
  height,
  bearing,
  point: [Math.sin(bearing), -Math.cos(bearing), height],
});

/** Chops at `contact`, then lets the swing run out; answers every beat of both. */
function chop(act: ChopAct, contact: TrunkContact): string[] {
  return [...act.step(0, true, contact), ...act.step(SWING_S, false, contact)];
}

test("the cut's reach is 0.16 m of height at level 0, 0.21 at 50 and 0.26 at 100, and holds past the ends", () => {
  assert.ok(Math.abs(notchReach(0) - 0.16) < 1e-9);
  assert.ok(Math.abs(notchReach(50) - 0.21) < 1e-9);
  assert.ok(Math.abs(notchReach(100) - 0.26) < 1e-9);
  assert.equal(notchReach(-5), notchReach(0));
  assert.equal(notchReach(140), notchReach(100));
  assert.equal(inCut({ height: 1, bearing: 0 }, wood(1, Math.PI), 1), false, 'the far side of the trunk is no cut');
  assert.equal(inCut({ height: 1, bearing: 0 }, wood(1, 0.9), 0.2), true, 'round the trunk within its arc');
});

test('the first chop opens the cut and counts two; in the cut two, elsewhere on the wood one, at the air none', () => {
  const act = new ChopAct(0);
  act.step(0.01, false, wood(1.2));
  assert.equal(act.inBand, true, 'the look on the wood: a chop now opens the cut');
  act.step(0, true, wood(1.2));
  assert.deepEqual([act.cuts, act.points, act.last, act.cut], [1, 2, 'clean', { height: 1.2, bearing: 0 }]);
  assert.deepEqual(act.struck, [0, -1, 1.2], 'its chips fly from where it landed');
  act.step(0.1, true, wood(1.2));
  assert.equal(act.chops, 1, 'a press inside a swing is nothing');
  act.step(SWING_S, false, wood(1.2));
  chop(act, wood(0.4));
  assert.deepEqual(
    [act.chops, act.cuts, act.points, act.creaked],
    [2, 1, 3, true],
    'off the cut: one; half: it creaks',
  );
  assert.equal(act.inBand, false, 'below the cut: on the wood, not in it');
  chop(act, wood(1.2, 0, false));
  assert.deepEqual([act.chops, act.misses, act.last], [2, 1, 'miss'], 'a swing at the air counts nothing');
  assert.equal(act.done, false);
  chop(act, wood(1.25, 0.3));
  assert.deepEqual([act.done, act.chops, act.cuts, act.clean], [true, 3, 2, false]);
  const clean = new ChopAct(100);
  for (const height of [1, 1.1, 1.2]) chop(clean, wood(height));
  assert.deepEqual([clean.done, clean.chops, clean.cuts, clean.clean], [true, 3, 3, true], 'three in the cut: clean');
});

test('a chop counts on its press, lands on the hit frame and deepens the cut; past the end nothing counts', () => {
  const act = new ChopAct(0);
  assert.deepEqual(act.step(0.01, true, wood(1)), ['swing'], 'the swing at once');
  assert.equal(act.depth, 0, 'not cut until it lands');
  assert.deepEqual(act.step(LANDS_S - 0.02, false, wood(1)), [], 'nearly landed');
  assert.deepEqual(act.step(0.03, false, wood(1)), ['land', 'clean'], 'landed, in the cut');
  assert.ok(Math.abs(act.depth - 2 / CHOP.need) < 1e-9);
  assert.ok(act.swing.busy, 'the swing follows through after it');
  for (let chops = 0; chops < 20 && !act.done; chops++) chop(act, wood(1));
  act.step(0, true, wood(1));
  assert.equal(act.done, true);
  const chops = act.chops;
  act.step(0.01, true, wood(1));
  assert.equal(act.chops, chops, 'nothing counts past the end');
});

test('the tree creaks once as half its chops land, never on the felling chop; the last blow fells it', () => {
  const plain = new ChopAct(0);
  chop(plain, wood(1));
  const beats = [chop(plain, wood(0.3)), chop(plain, wood(1.9)), chop(plain, wood(0.5))];
  assert.deepEqual(beats[0], ['swing', 'land', 'creak'], 'three of five: it creaks');
  assert.deepEqual(beats[1], ['swing', 'land'], 'once');
  assert.deepEqual(beats[2], ['swing', 'land', 'done'], 'and falls on the last');
  const clean = new ChopAct(0);
  assert.deepEqual(
    [chop(clean, wood(1)), chop(clean, wood(1)), chop(clean, wood(1))],
    [
      ['swing', 'land', 'clean'],
      ['swing', 'land', 'clean', 'creak'],
      ['swing', 'land', 'clean', 'done'],
    ],
  );
  assert.deepEqual(chop(new ChopAct(0), wood(1, 0, false)), ['swing'], 'a swing at the air: the swing alone');
});
