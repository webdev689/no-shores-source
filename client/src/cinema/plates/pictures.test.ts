import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { type InkLog, inkLog } from './inkForTests.ts';
import { sealOf } from './pictures/orders.ts';
import { PICTURE_KEYS, PICTURES } from './pictures/pictures.ts';
import { DEPTH, framingAtDepth } from './plateView.ts';
import { OVERSCAN, reelsOf, viewRect } from './reel.ts';

const [WIDTH, HEIGHT] = [384, 216];

test('every plate the story names has a drawer, and the introduction names all nine', async () => {
  const story = JSON.parse(
    await readFile(new URL('../../../../content/story/underDowns.json', import.meta.url), 'utf8'),
  );
  const reels = reelsOf(story, PICTURE_KEYS);
  const named = Object.values(reels).flatMap((reel) => reel.plates.map((plate) => plate.picture));
  assert.ok(named.length > 0, 'the story holds a reel');
  for (const picture of named) assert.ok(PICTURES[picture], `a drawer draws ${picture}`);
  assert.deepEqual(
    reels.expanse?.plates.map((plate) => plate.picture),
    ['expanse', 'coast', 'burned', 'changed', 'charts', 'tithe', 'ledger', 'ports', 'overlook'],
  );
});

/** A plate's three layers drawn into one log, as one picture. */
const layered = (log: InkLog) => ({ far: log.context, middle: log.context, near: log.context });

for (const [key, { draw }] of Object.entries(PICTURES))
  test(`the ${key} plate is the same for a seed, finite, and on its canvas`, () => {
    const [first, again, other] = [inkLog(WIDTH, HEIGHT), inkLog(WIDTH, HEIGHT), inkLog(WIDTH, HEIGHT)];
    draw(layered(first), WIDTH, HEIGHT, 4);
    draw(layered(again), WIDTH, HEIGHT, 4);
    draw(layered(other), WIDTH, HEIGHT, 5);
    assert.deepEqual(first.numbers, again.numbers, 'a seed draws the same plate');
    assert.notDeepEqual(first.numbers, other.numbers, 'another seed another');
    assert.ok(first.calls() > 300, `${key} is drawn in many marks`);
    for (const number of first.numbers) assert.ok(Number.isFinite(number), `${number} is a number`);
    // What stands at a plate's edge is cut by it, as a near wall or a hull runs out of a frame, but nothing is drawn
    // far past it: every mark within a fifth of the plate of its edge.
    const [left, right, top, bottom] = [-WIDTH * 0.2, WIDTH * 1.2, -HEIGHT * 0.2, HEIGHT * 1.2];
    for (const [x, y] of first.points)
      assert.ok(x >= left && x <= right && y >= top && y <= bottom, `${key}: ${x}, ${y}`);
  });

for (const [key, { draw }] of Object.entries(PICTURES))
  test(`the ${key} plate is drawn in depth, far, middle and near`, () => {
    // The far drawn as the game draws it: on a canvas half the plate's size, scaled to the plate's measures.
    const [far, middle, near] = [inkLog(WIDTH / 2, HEIGHT / 2), inkLog(WIDTH, HEIGHT), inkLog(WIDTH, HEIGHT)];
    far.context.scale(0.5, 0.5);
    draw({ far: far.context, middle: middle.context, near: near.context }, WIDTH, HEIGHT, 4);
    for (const [x, y] of far.points)
      assert.ok(
        x >= -WIDTH * 0.1 && x <= WIDTH * 0.6 && y >= -HEIGHT * 0.1 && y <= HEIGHT * 0.6,
        `${key} far: ${x}, ${y}`,
      );
    for (const [layer, log] of Object.entries({ far, middle, near }))
      assert.ok(log.points.length > 0, `${key} draws something on its ${layer} layer`);
  });

test("Thule's broken seal lies wholly between the reel's bars all through the orders' pan", async () => {
  const story = JSON.parse(
    await readFile(new URL('../../../../content/story/underDowns.json', import.meta.url), 'utf8'),
  );
  const plate = reelsOf(story, PICTURE_KEYS).orders?.plates[0];
  assert.ok(plate, 'the orders reel has its plate');
  const [width, height] = [1920, 1080];
  const { middle, size } = sealOf(width, height);
  // The wax runs out to about 0.63 of its size from its middle.
  const reach = size * 0.65;
  for (let share = 0; share <= 1; share += 0.1) {
    const framing = plate.from.map((from, index) => from + ((plate.to[index] ?? from) - from) * share) as [
      number,
      number,
      number,
    ];
    const [left, top, wide, tall] = viewRect(framingAtDepth(framing, DEPTH.middle), OVERSCAN, 16 / 9, 16 / 9);
    // The screen's bars each take 0.11 of the view's height.
    const [shownTop, shownFoot] = [top + tall * 0.11, top + tall * 0.89];
    assert.ok(middle[0] - reach >= left * width && middle[0] + reach <= (left + wide) * width, `across at ${share}`);
    assert.ok(middle[1] - reach >= shownTop * height && middle[1] + reach <= shownFoot * height, `down at ${share}`);
  }
});
