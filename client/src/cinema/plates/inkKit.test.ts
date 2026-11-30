import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inkLog } from './inkForTests.ts';
import { blot, dryBrush, hatch, pen, randomOf, resample, spatter, wash, WASH, wobble } from './inkKit.ts';
import { paper, tornEdge } from './inkPaper.ts';

const [WIDTH, HEIGHT] = [480, 270];
const SQUARE = [
  [100, 60],
  [300, 60],
  [300, 200],
  [100, 200],
] as const;

/** Every mark the kit makes, drawn with `seed`. */
function drawAll(seed: number) {
  const log = inkLog();
  const random = randomOf(seed);
  paper(log.context, WIDTH, HEIGHT, random, { rings: 1 });
  dryBrush(
    log.context,
    [
      [40, 40],
      [200, 90],
      [420, 60],
    ],
    14,
    random,
    { dryness: 0.6 },
  );
  pen(
    log.context,
    [
      [20, 250],
      [460, 240],
    ],
    1.4,
    random,
  );
  hatch(log.context, SQUARE, random, { angle: 0.8, spacing: 6, cross: -0.7 });
  wash(log.context, SQUARE, WASH.sea, random, {
    fade: [
      [0, 60],
      [0, 200],
    ],
  });
  blot(log.context, [240, 130], 20, random);
  spatter(log.context, WIDTH, HEIGHT, random);
  tornEdge(log.context, WIDTH, HEIGHT, random, 12, [10, 8, 6]);
  return log;
}

test('a seed draws the same marks every time, and another seed other marks', () => {
  const [first, again, other] = [drawAll(5), drawAll(5), drawAll(6)];
  assert.deepEqual(first.numbers, again.numbers);
  assert.notDeepEqual(first.numbers, other.numbers);
  assert.ok(first.calls() > 500, 'a picture is many marks');
});

test('every mark is finite and on the sheet', () => {
  const log = drawAll(11);
  for (const number of log.numbers) assert.ok(Number.isFinite(number), `${number} is a number`);
  for (const [x, y] of log.points)
    assert.ok(x >= -WIDTH * 0.02 && x <= WIDTH * 1.02 && y >= -HEIGHT * 0.02 && y <= HEIGHT * 1.02, `${x}, ${y}`);
});

test('hatching stays inside its shape, and lays more where the shadow is deeper', () => {
  const count = (density: () => number) => {
    const log = inkLog();
    hatch(log.context, SQUARE, randomOf(3), { angle: 0.5, spacing: 5, density });
    return log.points;
  };
  const full = count(() => 1);
  const light = count(() => 0.2);
  assert.ok(light.length < full.length * 0.5, `${light.length} strokes under light shade, ${full.length} under full`);
  // Strokes start or end within a stroke's reach of the shape; the clip holds the rest inside it.
  for (const [x, y] of full) assert.ok(x > 60 && x < 340 && y > 20 && y < 240, `${x}, ${y} near the shape`);
});

test('a line is laid evenly along its length, and a wobble keeps near it', () => {
  const laid = resample(
    [
      [0, 0],
      [100, 0],
    ],
    10,
  );
  assert.equal(laid.length, 11);
  const shaken = wobble(
    [
      [0, 50],
      [200, 50],
    ],
    4,
    40,
    9,
  );
  for (const [, y] of shaken) assert.ok(Math.abs(y - 50) <= 4 + 1e-9);
  assert.ok(
    shaken.some(([, y]) => Math.abs(y - 50) > 0.5),
    'it does tremble',
  );
});
