import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  groundPoint,
  lookAlong,
  nearestOnGround,
  rockContact,
  trunkContact,
  turnBetween,
  wrapDegrees,
} from './contact.ts';

const near = (actual: number, expected: number, epsilon = 1e-9) => Math.abs(actual - expected) <= epsilon;
const DEGREE = Math.PI / 180;

test('the look runs along its bearing from north and its tilt below the horizon', () => {
  const north = lookAlong(0, 0);
  assert.ok(near(north[0], 0) && near(north[1], -1) && near(north[2], 0));
  const east = lookAlong(Math.PI / 2, 0);
  assert.ok(near(east[0], 1) && near(east[1], 0));
  assert.ok(lookAlong(0, 0.3)[2] < 0, 'tilted down');
});

test("a look meets a trunk's near side where aimed; past it, over it or out of reach it misses, at the bark", () => {
  const foot = [0, -5, 0] as const;
  const trunk = { radius: 0.3, low: 0, high: 2.5, reach: 6 };
  const hit = trunkContact([0, 0, 1], [0, -1, 0], foot, trunk);
  assert.equal(hit.on, true);
  assert.ok(near(hit.point[1], -4.7) && near(hit.height, 1), 'its near side, a metre up');
  assert.ok(near(turnBetween(hit.bearing, Math.PI), 0), 'the side facing the eye, to the south');
  const side = trunkContact([0, 0, 1], [0.05, -1, 0], foot, trunk);
  assert.equal(side.on, true);
  assert.ok(side.point[0] > 0, 'a little round to the east');
  const past = trunkContact([0, 0, 1], [1, -1, 0], foot, trunk);
  assert.equal(past.on, false, 'a look past it');
  assert.ok(
    near(Math.hypot(past.point[0] - foot[0], past.point[1] - foot[1]), 0.3),
    "the trunk's point said, on the bark",
  );
  const high = trunkContact([0, 0, 1], [0, -1, 1.4], foot, trunk);
  assert.equal(high.on, false, 'over the top of the wood');
  assert.ok(high.height <= trunk.high, 'its height held to the wood');
  assert.equal(trunkContact([0, 10, 1], [0, -1, 0], foot, trunk).on, false, 'out of reach');
  const down = trunkContact([0, -4, 3], [0, 0, -1], foot, trunk);
  assert.equal(down.on, false, 'straight down misses a trunk it is not over');
  assert.ok(Number.isFinite(down.point[0]) && Number.isFinite(down.bearing));
});

test("a look is on a rock's face within its size as the eye sees it, and says how far off its heart", () => {
  const middle = [0, -3, 1.6] as const;
  const eye = [0, 0, 1.6] as const;
  const straight = rockContact(eye, lookAlong(0, 0), middle, 1);
  assert.equal(straight.on, true);
  assert.ok(near(straight.off, 0));
  const half = Math.atan2(1.1, 3) / DEGREE;
  assert.equal(rockContact(eye, lookAlong((half - 0.01) * DEGREE, 0), middle, 1).on, true);
  assert.equal(rockContact(eye, lookAlong((half + 0.01) * DEGREE, 0), middle, 1).on, false, 'past its edge');
  const farther = rockContact([0, 3, 1.6], lookAlong((half - 0.01) * DEGREE, 0), middle, 1);
  assert.equal(farther.on, false, 'the same angle farther off is off it');
  const off = rockContact(eye, lookAlong(3 * DEGREE, -4 * DEGREE), middle, 1);
  assert.ok(near(off.off, 5, 1e-6), 'three right and four up: five off the heart');
  assert.ok(near(straight.point[1], -2), 'struck on its face, its half-size short of its middle');
});

test('a look meets the ground ahead, below the eye or up a slope; one that never meets it stops at the reach', () => {
  const below = groundPoint([0, 0, 1.7], [0, -1, -0.5], 0.2, 6);
  assert.ok(near(below[1], -3) && near(below[2], 0.2), 'three metres ahead');
  assert.ok(near(groundPoint([0, 0, 1], [0, -1, 0.25], 2, 6)[1], -4), 'a patch up the slope, four metres ahead');
  assert.ok(
    near(groundPoint([0, 0, 1], [0, -1, -0.1], 2, 6)[1], -6),
    'looking down at ground above the eye: the reach',
  );
  const level = groundPoint([0, 0, 1], [1, 0, 0], 0, 4);
  assert.ok(near(level[0], 4) && near(level[1], 0), 'level: the reach, straight ahead');
  const feet = groundPoint([0, 0, 1.7], [0, -0.001, -1], 0, 6);
  assert.ok(feet[1] <= 0 && feet[1] > -0.01, 'straight down: at the feet');
  assert.ok(near(groundPoint([0, 0, 1.7], [0, -1, 1], 0, 5)[1], -5), 'the sky: the reach');
});

test('the nearest place along the ground skips one gone; turns go the short way round', () => {
  assert.equal(nearestOnGround([0, 0, 9], [[3, 0, 0], null, [1, 1, 5], [2, 2, 0]]), 2, 'by the ground alone');
  assert.equal(nearestOnGround([0, 0, 0], [null, null]), -1);
  assert.equal(nearestOnGround([0, 0, 0], [[3, 0, 0]], 1), -1, 'none within the most');
  assert.ok(near(turnBetween(Math.PI - 0.1, -Math.PI + 0.1), 0.2));
  assert.ok(near(turnBetween(0.3, -0.2), 0.5));
  assert.ok(near(turnBetween(5 * Math.PI, Math.PI), 0));
  assert.deepEqual([wrapDegrees(190), wrapDegrees(-180), wrapDegrees(540)], [-170, 180, 180]);
});
