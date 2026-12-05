import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawnHeights } from './openGround.ts';

test('open ground is drawn with its rim where its ground ends for a body, its walked heights kept', () => {
  // A grid of three by two: the west column holds heights, the rest none, past a wall's lip.
  const heights = Float64Array.from([0, 0, 2, 3, 2, 5, Number.NaN, Number.NaN, 7, Number.NaN, Number.NaN]);
  const drawn = drawnHeights(heights);
  assert.deepEqual([...drawn.slice(5)], [5, 5, 5, 7, 7, 7], 'each drawn at its nearest held height');
  assert.ok(Number.isNaN(heights[6] ?? 0), 'the heights the body walks keep their walls');
});
