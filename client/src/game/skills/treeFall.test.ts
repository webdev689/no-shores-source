import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Vec3 } from './contact.ts';
import { pieceAt } from './flight.ts';
import {
  DEBRIS,
  FALL,
  SHUDDER,
  breakApart,
  cutPoint,
  fallAngle,
  fallWay,
  logTaken,
  shudderAt,
  shudderWay,
} from './treeFall.ts';

const near = (actual: number, expected: number, epsilon = 1e-9) => Math.abs(actual - expected) <= epsilon;

/** The same random numbers every run. */
function seeded(seed = 11): () => number {
  let state = seed;
  return () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
}

test('a blow shudders the crown away first, then back, settling to still within its time; the root never moves', () => {
  assert.equal(shudderAt(0), 0);
  const quarter = 1 / (4 * SHUDDER.hertz);
  assert.ok(shudderAt(quarter) > 0, 'away first');
  assert.ok(shudderAt(3 * quarter) < 0, 'then back');
  assert.ok(Math.abs(shudderAt(5 * quarter)) < shudderAt(quarter), 'settling');
  assert.ok(shudderAt(quarter) <= SHUDDER.lean);
  assert.equal(shudderAt(SHUDDER.seconds), 0, 'still at its end');
  assert.equal(shudderAt(-0.1), 0);
});

test("a tree leans across the striker's view and a little away, and falls away from them", () => {
  const foot: Vec3 = [0, -3, 0];
  const eye: Vec3 = [0, 0, 1.6];
  assert.deepEqual(fallWay(foot, eye), [0, -1], 'struck from the south: it falls north');
  const [east, south] = shudderWay(foot, eye);
  assert.ok(near(Math.hypot(east, south), 1));
  assert.ok(east > 0.8, "across the view, to the striker's right");
  assert.ok(south < 0, 'and a little away');
  assert.deepEqual(fallWay(foot, [0, -3, 1.6]), [0, -1], 'from straight over it: still a way');
});

test('a felled tree turns slowly and then all at once, lying once it strikes the ground', () => {
  assert.equal(fallAngle(0), 0);
  const early = fallAngle(FALL.seconds / 4);
  const late = fallAngle((3 * FALL.seconds) / 4) - fallAngle(FALL.seconds / 2);
  assert.ok(late > early * 3, 'faster as it goes');
  assert.equal(fallAngle(FALL.seconds), FALL.lie);
  assert.equal(fallAngle(FALL.seconds * 3), FALL.lie, 'lying');
  assert.ok(FALL.lie < Math.PI / 2, 'resting on its crown, a little off the flat');
});

test('the cut stands proud of the bark where it opened', () => {
  const point = cutPoint([2, 2, 1], { height: 1.2, bearing: Math.PI / 2 }, 0.3);
  assert.ok(near(point[0], 2.33) && near(point[1], 2) && near(point[2], 2.2), 'the east side, a metre two up');
});

test('a felled tree breaks into logs on its line, crown clumps and branches, dust and splinters, then is gone', () => {
  const foot: Vec3 = [0, 0, 0];
  const pieces = breakApart(foot, [0, -1], 10, seeded());
  const count = (kind: string) => pieces.filter((piece) => piece.kind === kind).length;
  assert.equal(count('log'), 5, 'a log about every two metres of a ten-metre tree');
  assert.deepEqual([count('leaves'), count('branch'), count('dust'), count('chip')], [6, 3, 4, 6]);
  for (const log of pieces.filter((piece) => piece.kind === 'log')) {
    assert.ok(log.from[1] < -0.8 && log.from[1] > -6.3, 'along the line it fell, north');
    assert.ok(Math.abs(log.from[0]) <= 0.25, 'on its line');
    assert.ok(log.velocity[2] >= 1, 'a hop');
    assert.ok(pieceAt(log, log.lands + DEBRIS.logLieS - 1), 'a log lies long');
  }
  const crown = pieces.filter((piece) => piece.kind === 'leaves' || piece.kind === 'branch');
  assert.ok(
    crown.every((clump) => clump.from[1] < -6),
    'the crown where it struck',
  );
  const last = Math.max(...pieces.map((piece) => piece.lands + piece.lieS + piece.sinkS));
  assert.ok(
    pieces.every((piece) => pieceAt(piece, last + 3) === null),
    'and then only the stump',
  );
  assert.equal(
    breakApart(foot, [1, 0], 3, seeded()).filter((piece) => piece.kind === 'log').length,
    3,
    'three at least',
  );
  assert.equal(logTaken([1, 0, 0], [0, 0.5, 1]), true);
  assert.equal(logTaken([2, 0, 0], [0, 0, 0]), false);
});

test("a felled tree's pieces leave from over the ground under them and lie on it where they come down", () => {
  const floor = (east: number) => 2 + 0.3 * east;
  const pieces = breakApart([0, 0, 1.9], [1, 0], 10, seeded(), floor);
  for (const log of pieces.filter((piece) => piece.kind === 'log')) {
    assert.ok(near(log.from[2], floor(log.from[0]) + 0.35), 'a log leaves from over the ground uphill');
    assert.ok(near(log.floor, floor(log.from[0])), 'and lies on it, hopping only across the slope');
  }
  for (const piece of pieces.filter((each) => each.kind === 'leaves' || each.kind === 'branch')) {
    const down = pieceAt(piece, piece.lands);
    assert.ok(down && Math.abs(piece.floor - floor(down.at[0])) < 0.25, 'a clump lies near the ground it fell on');
  }
  const level = breakApart([0, 0, 1.9], [1, 0], 10, seeded());
  assert.ok(
    level.every((piece) => piece.kind === 'dust' || piece.floor === 1.9),
    "with no ground known, the foot's",
  );
});
