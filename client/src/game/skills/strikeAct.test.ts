import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { RockContact } from './contact.ts';
import { STRIKE, StrikeAct, crackReach } from './strikeAct.ts';
import { LANDS_S, SWING_S } from './swing.ts';

/** The look `off` degrees from the rock's heart, on its face or past it. */
const face = (off: number, onFace = true): RockContact => ({ on: onFace, off, point: [0, -2, 1] });

/** Strikes at `contact`, then lets the swing run out; answers every beat of both. */
function strike(act: StrikeAct, contact: RockContact): string[] {
  return [...act.step(0, true, contact), ...act.step(SWING_S, false, contact)];
}

test("the crack's reach grows from 2.5 degrees to 7.5 as the rock is worked, and a master's is wider", () => {
  assert.equal(crackReach(0, 0), 2.5);
  assert.equal(crackReach(0.5, 50), 5);
  assert.equal(crackReach(1, 99), 7.5);
  assert.equal(crackReach(2, 0), 7.5, 'held at the whole');
  assert.ok(Math.abs(crackReach(0, 100) - 2.5 * STRIKE.master) < 1e-9);
  assert.ok(crackReach(1, 100) > crackReach(1, 99));
});

test('a strike in the crack counts two, elsewhere one, at the air none; clean when every strike was in it', () => {
  const act = new StrikeAct(0);
  act.step(0.01, false, face(2));
  assert.equal(act.inBand, true, 'the look in the crack');
  strike(act, face(2));
  assert.deepEqual([act.points, act.strikes, act.inCrack, act.last], [2, 1, 1, 'clean']);
  assert.ok(Math.abs(act.reach - crackReach(0.5, 0)) < 1e-9, 'the crack spreads as it is worked');
  strike(act, face(4.9));
  assert.deepEqual([act.points, act.strikes, act.inCrack], [4, 2, 2], 'within the spread reach: in it');
  assert.deepEqual([act.done, act.clean], [true, true]);
  const plain = new StrikeAct(0);
  strike(plain, face(3));
  assert.deepEqual([plain.points, plain.last], [1, 'plain'], 'past the first reach: on the rock, not in the crack');
  strike(plain, face(1, false));
  assert.deepEqual([plain.points, plain.misses, plain.last], [1, 1, 'miss']);
  strike(plain, face(1));
  strike(plain, face(1));
  assert.deepEqual([plain.done, plain.points, plain.strikes, plain.clean], [true, 5, 3, false]);
});

test('a strike counts on its press and opens the crack as it lands; the rock breaks as the last lands', () => {
  const act = new StrikeAct(0);
  assert.deepEqual(act.step(0, true, face(0)), ['swing']);
  act.step(0.1, true, face(0));
  assert.equal(act.strikes, 1, 'a press inside a swing is nothing');
  assert.equal(act.opened, 0, 'not opened until it lands');
  assert.deepEqual(act.step(LANDS_S, false, face(0)), ['land', 'clean']);
  assert.equal(act.opened, 0.5);
  act.step(SWING_S, false, face(0));
  assert.deepEqual(strike(act, face(0)), ['swing', 'land', 'clean', 'done']);
  assert.equal(act.opened, 1);
  assert.deepEqual(strike(new StrikeAct(0), face(0, false)), ['swing'], 'a swing at the air: the swing alone');
  const strikes = act.strikes;
  act.step(0.01, true, face(0));
  assert.equal(act.strikes, strikes, 'nothing counts past the end');
});
