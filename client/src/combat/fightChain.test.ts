import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAIN, chained, strokesReaching } from './fightChain.ts';

test('a swing rolls among the strokes that reach its target, and among all six when none does or none is locked', () => {
  const reach = (stroke: number) => (stroke === 6 ? 2.8 : stroke === 1 ? 2.4 : 2.2);
  assert.deepEqual(strokesReaching(2.6, reach), [6]);
  assert.deepEqual(strokesReaching(2.3, reach), [1, 6]);
  assert.deepEqual(strokesReaching(3, reach), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(strokesReaching(null, reach), [1, 2, 3, 4, 5, 6]);
});

test('the chain goes side cut, overhead, thrust and round, passing over a stroke that does not reach', () => {
  const all = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(CHAIN, [3, 1, 6]);
  assert.equal(chained(null, all), 3, 'it starts with the side cut');
  assert.equal(chained(3, all), 1);
  assert.equal(chained(1, all), 6);
  assert.equal(chained(6, all), 3, 'and goes round');
  assert.equal(chained(6, [1, 2, 5, 6]), 1, 'past the side cut, which reaches least');
  assert.equal(chained(1, [6]), 6);
  assert.equal(chained(6, [6]), 6, 'the thrust again where only it reaches');
});
