import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { crackSeed, heartOf, seamOpen } from './veinCrack.ts';

test('the crack opens from the heart first and spreads to the rim as the rock is worked; unworked, it is whole', () => {
  assert.equal(heartOf(0.5, 0.5), 0);
  assert.ok(heartOf(0, 0.5) > 0.75 && heartOf(0, 0) > 1);
  assert.equal(seamOpen(0, 0, 0), false, 'unworked');
  assert.equal(seamOpen(0.25, 0.5, heartOf(0.5, 0.55)), true, 'the first blow: a star at the middle');
  assert.equal(seamOpen(0.25, 0.5, heartOf(0.1, 0.5)), false, 'not yet at the rim');
  assert.equal(seamOpen(1, 1, heartOf(0.05, 0.5)), true, 'all of it by the end');
  const rim = heartOf(0.1, 0.5);
  const open = [0.25, 0.5, 0.75, 1].map((share) => seamOpen(share, 0.4, rim));
  assert.deepEqual(open, [false, false, true, true], 'once open, it stays open');
});

test('a rock cracks the same way every time, and two rocks differently', () => {
  assert.equal(crackSeed('12'), crackSeed('12'));
  assert.notEqual(crackSeed('12'), crackSeed('13'));
  for (const key of ['', '0', 'rock', '999']) assert.ok(crackSeed(key) >= 0 && crackSeed(key) < 1);
});
