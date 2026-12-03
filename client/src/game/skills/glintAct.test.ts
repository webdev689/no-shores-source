import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { GLINT, GlintAct, aimOff, glintFor } from './glintAct.ts';
import { SWING_S } from './swing.ts';

/** Dice that answer each of `draws` in turn, then the last again. */
const dice = (...draws: number[]) => {
  let next = 0;
  return () => draws[Math.min(next++, draws.length - 1)] ?? 0;
};
const aimed = (point: readonly [number, number], yaw = 0, pitch = 0) => ({
  yaw: point[0] + yaw,
  pitch: point[1] + pitch,
});

test('a point glints for 1.2 s at level 0, 1.6 s at 50 and 2 s at 100', () => {
  assert.equal(glintFor(0), 1.2);
  assert.equal(glintFor(50), 1.6);
  assert.equal(glintFor(100), 2);
  assert.equal(new GlintAct(100, dice(0)).glintS, 2);
});

test('the glint moves to another point once its time is out, never staying on the one it leaves', () => {
  const act = new GlintAct(0, dice(0, 0, 0.99));
  assert.equal(act.glint, 0);
  act.step(1.1, false, aimed(act.point));
  assert.equal(act.glint, 0, 'still glinting at 1.1 s');
  act.step(0.1, false, aimed(act.point));
  assert.equal(act.glint, 1, 'the first of the others');
  act.step(1.2, false, aimed(act.point));
  assert.equal(act.glint, GLINT.points.length - 1, 'the last of the others');
  const seen = new Set<number>();
  const random = new GlintAct(0, Math.random);
  for (let move = 0; move < 200; move++) {
    const before = random.glint;
    random.step(1.2, false, aimed(random.point));
    assert.notEqual(random.glint, before);
    seen.add(random.glint);
  }
  assert.equal(seen.size, GLINT.points.length);
});

test('a strike aimed within 2.5 degrees of the glint counts double, one further counts one', () => {
  const act = new GlintAct(0, dice(0.5));
  const glinting = act.point;
  assert.deepEqual(act.step(0, true, aimed(glinting, 1.5, 1.9)), ['swing', 'clean']);
  assert.equal(act.points, 2);
  assert.ok(aimOff(aimed(glinting, 1.5, 1.9), glinting) < GLINT.onDeg);
  act.step(SWING_S, false, aimed(act.point));
  assert.deepEqual(act.step(0, true, aimed(act.point, 2.6)), ['swing']);
  assert.deepEqual([act.points, act.strikes, act.glints, act.lastClean], [3, 2, 1, false]);
});

test('one strike a swing: a press within 0.45 s of the last counts nothing', () => {
  const act = new GlintAct(0, dice(0.3));
  act.step(0, true, aimed(act.point));
  act.step(0.3, true, aimed(act.point));
  assert.equal(act.strikes, 1);
  act.step(SWING_S - 0.3 - 0.01, true, aimed(act.point));
  assert.equal(act.strikes, 1, 'still 0.01 s short');
  act.step(0.01, true, aimed(act.point));
  assert.equal(act.strikes, 2);
});

test('the vein breaks at five; every strike on the glint is the clean act, and the glint moves after each', () => {
  const act = new GlintAct(50, dice(0.1, 0.9, 0.5, 0.2));
  const struck: number[] = [];
  for (let strike = 0; strike < 3; strike++) {
    struck.push(act.glint);
    const beats = act.step(SWING_S, true, aimed(act.point));
    assert.ok(beats.includes('clean'));
  }
  assert.ok(struck[0] !== struck[1] && struck[1] !== struck[2], 'the glint moved after each strike');
  assert.deepEqual([act.points, act.done, act.clean], [6, true, true]);
  act.step(SWING_S, true, aimed(act.point));
  assert.equal(act.strikes, 3, 'a broken vein takes no more strikes');
  const missed = new GlintAct(0, dice(0));
  for (let strike = 0; strike < 5; strike++) missed.step(SWING_S, true, { yaw: 30, pitch: 0 });
  assert.deepEqual([missed.points, missed.done, missed.clean], [GLINT.need, true, false]);
});
