import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerChecks, readHeights } from './roomAnswers.ts';

test('a ground’s heights read whole as a grid, a fault said in its door’s words, and no bytes no ground', () => {
  const { fail } = answerChecks("the forest's");
  assert.throws(
    () => readHeights(new Uint8Array(12), fail),
    /^Error: the forest's ground of 12 bytes is no whole count/,
  );
  const flat = new Float64Array([0, 0, 2, -1, -1, 0]);
  assert.throws(() => readHeights(new Uint8Array(flat.buffer), fail), /no grid/);
  const grid = new Float64Array([0, 0, 2, 2, 2, 1, 2, 3, 4]);
  assert.deepEqual([...(readHeights(new Uint8Array(grid.buffer), fail) ?? [])], [...grid]);
  assert.equal(readHeights(new Uint8Array(), fail), null);
});
