import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { PatchContact, Vec3 } from './contact.ts';
import { REAP, ReapAct } from './reapAct.ts';

/** Five plants in a row a metre ahead, half a metre apart. */
const PLANTS: Vec3[] = [-1, -0.5, 0, 0.5, 1].map((x) => [x, -1, 0] as const);
/** The patch with the look on the ground at `look` and the feet at `feet`. */
const patch = (look: Vec3, feet: Vec3 = [0, 0, 0]): PatchContact => ({ look, places: PLANTS, feet });

test('a reap takes the uncut plant nearest the look, one a swing, and it goes under as it is swung', () => {
  const act = new ReapAct(PLANTS.length);
  act.step(0.01, false, false, patch([0.45, -1.1, 0]));
  assert.equal(act.looking, 3);
  assert.deepEqual(act.step(0, true, false, patch([0.45, -1.1, 0])), ['swing', 'land']);
  assert.deepEqual([act.down, act.struck], [[3], PLANTS[3]]);
  assert.deepEqual(act.step(0.1, true, false, patch([0.45, -1.1, 0])), [], 'a press inside a swing is nothing');
  act.step(REAP.swingS, false, false, patch([0.45, -1.1, 0]));
  assert.equal(act.looking, 2, 'the nearest one still standing');
  act.step(0, true, false, patch([0.45, -1.1, 0]));
  assert.deepEqual(act.down, [3, 2]);
});

test('with Use held the plants are reaped in turn, one a swing; let go, it waits; the last ends it clean', () => {
  const act = new ReapAct(PLANTS.length);
  const look: Vec3 = [-2, -1, 0];
  let beats: string[] = [];
  for (let frame = 0; frame < 4 * 60; frame++) beats = act.step(1 / 60, false, frame < 60, patch(look));
  assert.equal(act.down.length, 3, 'a second held: three swings begun');
  assert.deepEqual(beats, [], 'let go, it waits');
  assert.equal(act.done, false);
  for (let frame = 0; frame < 120 && !act.done; frame++) beats = act.step(1 / 60, false, true, patch(look));
  assert.deepEqual(act.down, [0, 1, 2, 3, 4]);
  assert.deepEqual(beats, ['swing', 'land', 'done']);
  assert.deepEqual([act.done, act.clean], [true, true]);
  assert.deepEqual(act.step(1, true, true, patch(look)), [], 'nothing past the end');
});

test('a foot among the plants bruises the patch once the feet move: not at the start, a shuffle or one cut', () => {
  const among = new ReapAct(PLANTS.length);
  among.step(0.01, false, false, patch([0, -1, 0], [0, -1.1, 0]));
  assert.equal(among.bruised, false, 'begun standing among them, unmoved');
  among.step(0.01, false, false, patch([0, -1, 0], [0.1, -1.1, 0]));
  assert.equal(among.bruised, false, 'a shuffle short of a step');
  assert.deepEqual(among.step(0.01, false, false, patch([0, -1, 0], [0.2, -1.1, 0])), ['bruise']);
  assert.deepEqual(among.step(0.01, false, false, patch([0, -1, 0], [0.5, -1.1, 0])), [], 'once');
  const after = new ReapAct(PLANTS.length);
  after.step(0, true, false, patch([1, -1, 0]));
  after.step(0.01, false, false, patch([1, -1, 0], [0.9, -0.95, 0]));
  assert.equal(after.bruised, false, 'on a plant already reaped');
  after.step(0.01, false, false, patch([1, -1, 0], [0.5, -0.95, 0]));
  assert.equal(after.bruised, true);
  for (const plant of [0, 1, 2, 3]) after.step(REAP.swingS, true, false, patch(PLANTS[plant]!));
  assert.deepEqual([after.done, after.clean], [true, false], 'bruised: not clean');
});
