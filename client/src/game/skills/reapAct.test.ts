import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { REAP, ReapAct } from './reapAct.ts';

const standing = (yaw = 0, pitch = 0, place: readonly [number, number] = [10, 20]) => ({ at: place, yaw, pitch });

test('Use held still for 2.5 s reaps it clean', () => {
  const act = new ReapAct();
  for (let frame = 0; frame < 149; frame++) assert.deepEqual(act.step(1 / 60, true, standing()), []);
  assert.equal(act.done, false);
  assert.deepEqual(act.step(1 / 60 + 1e-9, true, standing()), ['done']);
  assert.deepEqual([act.done, act.clean, act.bruised], [true, true, false]);
  assert.equal(REAP.holdS, 2.5);
});

test('turning the view more than 3 degrees either way, or tilting it, bruises the reap', () => {
  const turned = (yaw: number, pitch: number) => {
    const act = new ReapAct();
    act.step(0.5, true, standing(358, 10));
    act.step(0.5, true, standing(yaw, pitch));
    return act.bruised;
  };
  assert.equal(turned(1, 10), false, '3 degrees round past north');
  assert.equal(turned(1.5, 10), true, '3.5 degrees round past north');
  assert.equal(turned(354.9, 10), true);
  assert.equal(turned(358, 13.5), true, 'tilted');
  assert.equal(turned(358, 7.5), false);
});

test('moving more than a quarter metre bruises the reap; a bruised reap still ends, not clean', () => {
  const act = new ReapAct();
  act.step(0.5, true, standing(0, 0, [10, 20]));
  assert.deepEqual(act.step(0.5, true, standing(0, 0, [10.2, 20])), []);
  assert.deepEqual(act.step(0.5, true, standing(0, 0, [10.2, 20.2])), ['bruise']);
  assert.deepEqual(act.step(0.5, true, standing(0, 0, [10, 20])), [], 'bruised once, and it stays');
  assert.deepEqual(act.step(0.5, true, standing()), ['done']);
  assert.deepEqual([act.done, act.clean, act.bruised], [true, false, true]);
});

test('letting go before the end stops the reap with nothing done', () => {
  const act = new ReapAct();
  act.step(1, true, standing());
  assert.deepEqual(act.step(0.1, false, standing()), []);
  assert.deepEqual([act.letGo, act.done, act.clean], [true, false, false]);
  act.step(2, true, standing());
  assert.equal(act.held, 1, 'a reap let go of does not take up again');
});
