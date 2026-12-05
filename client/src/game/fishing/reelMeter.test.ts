import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACT_NUMBERS } from '../../rules/fishingRules.ts';
import { actView } from './fishAct.ts';
import { meterNode, meterOf } from './reelMeter.ts';

const act = (phase: number, set: Record<number, number> = {}) => {
  const numbers = new Float64Array(ACT_NUMBERS);
  numbers[0] = phase;
  for (const [index, value] of Object.entries(set)) numbers[Number(index)] = value;
  return actView(numbers);
};

test('the meter shows nothing while the rod draws back or the line flies, or once it ends', () => {
  for (const phase of [0, 1, 5]) assert.equal(meterOf(act(phase)), null);
  assert.equal(meterNode(null), null);
});

test('while the float waits it dips with each nibble, and at the bite the meter says strike', () => {
  assert.deepEqual(meterOf(act(2, { 16: 0.5 })), { kind: 'float', dip: 0.5 });
  assert.equal(meterOf(act(3))?.kind, 'strike');
  const words = JSON.stringify(meterNode(act(3))?.children);
  assert.ok(words.includes('Strike!'));
});

test("in the fight the fish's mark runs along the arc by its bearing off the look, the zone about the look", () => {
  // The fish 10 degrees right of the cast, the look 10 right too: on the fish, its mark at the arc's top.
  const held = meterOf(act(4, { 12: 5, 23: 1, 24: 10, 28: 10, 29: 1, 32: 0.3, 40: 0.6 }));
  if (held?.kind !== 'fight') return assert.fail('a fight');
  assert.deepEqual(held.fish, [0, -74]);
  assert.equal(held.onFish, true);
  assert.deepEqual([held.strain, held.tiring], [0.3, 0.6]);
  assert.ok(
    held.zone.every(([x]) => Math.abs(x) < 15),
    'the zone is narrow about the look',
  );
  // Far off it, the mark holds at the arc's end.
  const off = meterOf(act(4, { 23: 1, 24: -28, 28: 40 }));
  if (off?.kind !== 'fight') return assert.fail('a fight');
  assert.deepEqual(off.fish, [-61, -41], 'at the left end, 56 degrees round the arc');
  assert.equal(meterOf(act(4, { 40: 0.4 }))?.kind, 'reel', 'a small fish only reels in');
});

test("the zone is as wide as the act says, which the angler's Fishing widens", () => {
  const widest = (zone: number) => {
    const shape = meterOf(act(4, { 12: zone, 23: 1 }));
    if (shape?.kind !== 'fight') return assert.fail('a fight');
    return Math.max(...shape.zone.map(([x]) => Math.abs(x)));
  };
  assert.ok(widest(8) > widest(5), 'level 100 against level 0');
});
