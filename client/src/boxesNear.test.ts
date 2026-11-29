import assert from 'node:assert/strict';
import test from 'node:test';
import { boxesNear } from './boxesNear.ts';
import type { Block } from './rules/movementRules.ts';

/** A seeded spread of boxes over a square `size` metres across, as a patrol area's stand among its buildings. */
function boxesOver(count: number, size: number, seed = 7): Block[] {
  let state = seed;
  const next = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: count }, () => {
    const [x, y] = [1_297_000 + next() * size, 2_951_000 + next() * size];
    const [wide, deep] = [0.5 + next() * 20, 0.5 + next() * 20];
    return { minX: x, minY: y, maxX: x + wide, maxY: y + deep, bottom: 0, top: 1 + next() * 12 };
  });
}

/** Whether a box's plan meets a plan, edges included, as the readers' own tests pass a box over. */
const meets = (block: Block, [west, north, east, south]: readonly number[]) =>
  !(block.maxX < (west ?? 0) || block.minX > (east ?? 0) || block.maxY < (north ?? 0) || block.minY > (south ?? 0));

/** The answer once the list has been asked about often enough to be binned. */
function binnedNear(blocks: readonly Block[], plan: readonly [number, number, number, number]): readonly Block[] {
  for (let asked = 0; asked < 10; asked++) boxesNear(blocks, ...plan);
  return boxesNear(blocks, ...plan);
}

test('every box a plan meets is answered, once each and in the list order, and few that it does not', () => {
  const blocks = boxesOver(5000, 1200);
  let state = 11;
  const next = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let question = 0; question < 400; question++) {
    const [x, y] = [1_296_990 + next() * 1220, 2_950_990 + next() * 1220];
    const reach = question % 4 === 0 ? next() * 40 : next() * 4;
    const plan = [x, y, x + reach, y + next() * reach] as const;
    const answered = binnedNear(blocks, plan);
    const wanted = blocks.filter((block) => meets(block, plan));
    assert.deepEqual(
      answered.filter((block) => meets(block, plan)),
      wanted,
      `question ${question}`,
    );
    assert.equal(new Set(answered).size, answered.length, 'each once');
    const places = answered.map((block) => blocks.indexOf(block));
    assert.deepEqual(
      places,
      [...places].sort((one, two) => one - two),
      'in the list order',
    );
    assert.ok(answered.length < 200, `a small part of the list, not ${answered.length}`);
  }
});

test('a box on a square edge, a floor wider than the grid holds and a box not finite are all found', () => {
  const blocks = boxesOver(300, 400);
  const edge: Block = { minX: 1_297_008, minY: 2_951_008, maxX: 1_297_016, maxY: 2_951_016, bottom: 0, top: 1 };
  const floor: Block = { minX: 1_296_000, minY: 2_950_000, maxX: 1_299_000, maxY: 2_953_000, bottom: -1, top: 0 };
  const lost: Block = { minX: Number.NaN, minY: 0, maxX: 1, maxY: 1, bottom: 0, top: 1 };
  const all = [...blocks, edge, floor, lost];
  assert.ok(binnedNear(all, [1_297_016, 2_951_016, 1_297_016, 2_951_016]).includes(edge), 'met at its corner');
  assert.ok(binnedNear(all, [1_297_000, 2_951_000, 1_297_001, 2_951_001]).includes(floor), 'the wide floor');
  assert.ok(binnedNear(all, [1_297_200, 2_951_200, 1_297_201, 2_951_201]).includes(lost), 'not finite, kept');
});

test('a short list, a list seldom asked about and a plan not finite are answered whole', () => {
  const few = boxesOver(20, 100);
  assert.equal(binnedNear(few, [1_297_000, 2_951_000, 1_297_001, 2_951_001]), few);
  const many = boxesOver(1000, 800);
  assert.equal(boxesNear(many, 1_297_000, 2_951_000, 1_297_001, 2_951_001), many, 'asked once');
  assert.equal(binnedNear(many, [1_297_000, 2_951_000, Number.NaN, 2_951_001]), many);
});

test('a list made anew in place is binned again', () => {
  const blocks = boxesOver(1000, 800);
  const plan = [1_297_100, 2_951_100, 1_297_104, 2_951_104] as const;
  binnedNear(blocks, plan);
  const moved: Block = { minX: 1_297_101, minY: 2_951_101, maxX: 1_297_102, maxY: 2_951_102, bottom: 0, top: 1 };
  blocks.splice(0, blocks.length, ...boxesOver(1000, 800, 99), moved);
  assert.ok(binnedNear(blocks, plan).includes(moved), 'the new box is found');
});
