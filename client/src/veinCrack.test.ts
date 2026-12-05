import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { crackSeed, rockCrackSeed } from './veinCrack.ts';

test('a rock cracks the same way every time, and two rocks differently', () => {
  assert.equal(crackSeed('12'), crackSeed('12'));
  assert.notEqual(crackSeed('12'), crackSeed('13'));
  for (const key of ['', '0', 'rock', '999']) assert.ok(crackSeed(key) >= 0 && crackSeed(key) < 1);
  assert.equal(rockCrackSeed([4, 5, 1]), rockCrackSeed([4, 5, 2]), 'by where it stands, however high');
  assert.notEqual(rockCrackSeed([4, 5, 1]), rockCrackSeed([4, 6, 1]));
});
