import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inkLog } from './inkForTests.ts';
import {
  contour,
  courses,
  fillWithin,
  follow,
  lay,
  lightPool,
  planks,
  rim,
  rowsBetween,
  stipple,
  tiles,
} from './inkForm.ts';
import { type Point, randomOf } from './inkKit.ts';

const SQUARE: Point[] = [
  [100, 60],
  [300, 60],
  [300, 200],
  [100, 200],
];

test('rows between two edges run from the first to the second, as many as asked', () => {
  const rows = rowsBetween(
    [
      [0, 0],
      [100, 0],
    ],
    [
      [0, 50],
      [100, 50],
    ],
    6,
    10,
  );
  assert.equal(rows.length, 6);
  assert.deepEqual(rows[0]?.[0], [0, 0]);
  assert.deepEqual(rows.at(-1)?.at(-1), [100, 50]);
  for (const row of rows) assert.equal(row.length, 11);
});

test('a box is filled only as far as it lies on the sheet', () => {
  const log = inkLog();
  fillWithin(log.context, [-50, -50, 400, 400], [0, 0, 200, 100]);
  assert.deepEqual(log.points, [
    [0, 0],
    [200, 100],
  ]);
  const none = inkLog();
  fillWithin(none.context, [300, 300, 400, 400], [0, 0, 200, 100]);
  assert.equal(none.points.length, 0, 'a box wholly off the sheet lays nothing');
});

test('a light pool on a sheet lays nothing past its edges', () => {
  const log = inkLog(320, 180);
  lightPool(log.context, [10, 10], 500, [255, 200, 120], 0.8, 0.5);
  for (const [x, y] of log.points) assert.ok(x >= -1 && x <= 321 && y >= -1 && y <= 181, `${x}, ${y}`);
});

test('the textures and hatching stay inside their shape, and a seed draws them the same', () => {
  const drawn = (seed: number) => {
    const log = inkLog();
    const random = randomOf(seed);
    lay(log.context, SQUARE, random, { angle: 0.6, spacing: 4, cross: [2.2], density: (x) => x / 300 });
    follow(log.context, rowsBetween(SQUARE.slice(0, 2), SQUARE.slice(2).reverse(), 8), random, { width: 1 });
    courses(log.context, SQUARE, 12, random);
    planks(log.context, SQUARE, 9, 0.3, random);
    tiles(log.context, SQUARE, 8, 0.4, random);
    stipple(log.context, SQUARE, 200, 1, random);
    return log;
  };
  const [first, again] = [drawn(3), drawn(3)];
  assert.deepEqual(first.numbers, again.numbers);
  // Marks may start a stroke's length past the shape (they are clipped to it), never farther.
  for (const [x, y] of first.points) assert.ok(x >= 40 && x <= 360 && y >= 0 && y <= 260, `${x}, ${y}`);
});

test('a contour is drawn round its shape and a rim only on the side toward the light', () => {
  const log = inkLog();
  contour(log.context, SQUARE, 2, [0, 0], randomOf(4));
  assert.ok(log.points.length > 0);
  const lit = inkLog();
  rim(lit.context, SQUARE, 2, [1000, 130], [255, 255, 255]);
  assert.ok(lit.points.length > 0, 'the side toward the light is lit');
  for (const [x] of lit.points) assert.ok(x >= 299, `only the right side, the light's, is lit: ${x}`);
});
