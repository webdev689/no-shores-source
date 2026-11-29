import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { inkLog } from './inkForTests.ts';
import { PICTURE_KEYS, PICTURES } from './pictures/pictures.ts';
import { reelsOf } from './reel.ts';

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

for (const [key, drawer] of Object.entries(PICTURES))
  test(`the ${key} plate is the same for a seed, finite, and on its canvas`, () => {
    const [first, again, other] = [inkLog(WIDTH, HEIGHT), inkLog(WIDTH, HEIGHT), inkLog(WIDTH, HEIGHT)];
    drawer(first.context, WIDTH, HEIGHT, 4);
    drawer(again.context, WIDTH, HEIGHT, 4);
    drawer(other.context, WIDTH, HEIGHT, 5);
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
