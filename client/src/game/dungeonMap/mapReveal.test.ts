import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DungeonLayout } from '../dungeonLayout.ts';
import { Reveal, REVEAL } from './mapReveal.ts';
import { STOREYED } from './mapStoreys.test.ts';
import { cellIndex, readStoreys } from './mapStoreys.ts';

/** A row of twelve cells (38.4 m): a room of three, a corridor of eight, rock at the far end, and rock under it. */
const row = {
  cell: 3.2,
  columns: 12,
  rows: 2,
  cells: [0, 0, 0, -1, -1, -1, -1, -1, -1, -1, -1, -2, ...Array<number>(12).fill(-2)],
  ceilings: Array<number>(24).fill(3.2),
  boxes: [],
} as unknown as DungeonLayout;

const revealOf = (layout: DungeonLayout) => new Reveal(layout, readStoreys(layout));

test('a room is drawn whole once a foot is set in it, and nothing is drawn by sight alone', () => {
  const reveal = revealOf(row);
  assert.equal(reveal.tick([1.6, 1.6, 0], REVEAL.everyS), true);
  assert.deepEqual(
    [...reveal.cells].sort((a, b) => a - b),
    [0, 1, 2],
    'the room walked into, every cell of it',
  );
  assert.ok(!reveal.cells.has(3), 'not the corridor seen from its doorway');
});

test('a corridor is drawn cell by cell as it is walked, and rock never', () => {
  const reveal = revealOf(row);
  reveal.tick([14.4, 1.6, 0], REVEAL.everyS);
  assert.deepEqual([...reveal.cells], [4], 'the corridor cell walked, not those either side of it');
  reveal.tick([35.2, 1.6, 0], REVEAL.everyS);
  assert.ok(!reveal.cells.has(11), 'rock');
});

test('the feet are read five times a second, and a point already walked draws nothing new', () => {
  const reveal = revealOf(row);
  assert.equal(reveal.tick([1.6, 1.6, 0], REVEAL.everyS / 2), false, 'too soon');
  assert.equal(reveal.tick([1.6, 1.6, 0], REVEAL.everyS / 2), true);
  assert.equal(reveal.tick([1.7, 1.6, 0], REVEAL.everyS), false, 'the same metre');
});

test('a step between two reads is walked through, and the cells it crosses are walked', () => {
  const reveal = revealOf(row);
  reveal.tick([25, 1.6, 0], REVEAL.everyS);
  reveal.tick([27.5, 1.6, 0], REVEAL.everyS);
  assert.ok(reveal.walked.has('26,1,0'), 'the metre between the two reads');
  reveal.tick([5, 1.6, 0], REVEAL.everyS);
  assert.ok(!reveal.walked.has('15,1,0'), 'a jump of more than 3 m is a carry, not a walk');
});

test('a flight walked is drawn on both the storeys it joins, and the storey under only once walked', () => {
  const storeys = readStoreys(STOREYED);
  const reveal = new Reveal(STOREYED, storeys);
  reveal.tick([1.6, 1.6, 0], REVEAL.everyS);
  assert.deepEqual([...reveal.cells], [cellIndex(STOREYED, 0, 0, 0)], 'the room at the head, not the flight beside it');
  reveal.tick([4.8, 1.6, -1], REVEAL.everyS);
  assert.ok(reveal.cells.has(cellIndex(STOREYED, 0, 1, 0)) && reveal.cells.has(cellIndex(STOREYED, 1, 1, 0)));
  assert.ok(!reveal.cells.has(cellIndex(STOREYED, 1, 5, 0)), 'not the room at its foot, not yet walked');
  reveal.tick([17.6, 1.6, -8], REVEAL.everyS);
  assert.ok(reveal.cells.has(cellIndex(STOREYED, 1, 5, 0)), 'walked into');
});

test('a step cut across a corner between two reads never draws the room beyond it, which only a foot set in it does', () => {
  // A corridor bending round a room's corner (a hidden vault, walled off): the room at the lower left.
  const bend = {
    cell: 3.2,
    columns: 2,
    rows: 2,
    cells: [-1, -1, 0, -1],
    ceilings: Array<number>(4).fill(3.2),
    boxes: [],
  } as unknown as DungeonLayout;
  const reveal = revealOf(bend);
  reveal.tick([2.5, 2.8, 0], REVEAL.everyS);
  reveal.tick([3.6, 4, 0], REVEAL.everyS);
  assert.ok(!reveal.cells.has(2), 'the line between the two reads crosses the room, the feet never did');
  reveal.tick([1.6, 4.8, 0], REVEAL.everyS);
  assert.ok(reveal.cells.has(2), 'walked into');
});
