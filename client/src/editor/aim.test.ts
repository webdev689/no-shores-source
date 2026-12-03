import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aimLook, fireWay, lookBearing, lookReach, sideForBearing } from './aim.ts';

const near = (actual: number, wanted: number, within = 1e-9) => Math.abs(actual - wanted) <= within;

test('a look down onto the water lays where it meets it, and past the dip on at 30 m a degree', () => {
  const dip = (10 * Math.PI) / 180;
  assert.ok(near(lookReach(-dip, 5.5), 5.5 / Math.tan(dip)));
  const flat = lookReach(0, 5.5);
  const raised = lookReach((1 * Math.PI) / 180, 5.5);
  assert.ok(near(raised - flat, 30, 1e-6), `${raised - flat}`);
  assert.ok(near(lookReach(-dip, 0.1), 0.5 / Math.tan(dip)), 'an eye under half a metre is reckoned at half a metre');
});

test('a look bears off its bow in degrees, starboard positive', () => {
  assert.ok(near(lookBearing(Math.PI / 2, 0), 90));
  assert.ok(near(lookBearing(0, Math.PI / 2), -90));
  assert.ok(near(lookBearing(0.1, 2 * Math.PI - 0.1), (0.2 * 180) / Math.PI));
  assert.ok(near(lookBearing(Math.PI, 0), 180));
});

test('a look bears on the bow guns within 35 degrees of the bow, the fire barrels from 140 off it, else a broadside', () => {
  const bearings = [0, 35, -35, 35.1, 90, 139.9, 140, 180, -140, -139.9, -90, -35.1];
  assert.deepEqual(bearings.map(sideForBearing), [
    'bow',
    'bow',
    'bow',
    'starboard',
    'starboard',
    'starboard',
    'stern',
    'stern',
    'stern',
    'port',
    'port',
    'port',
  ]);
});

test('each battery fires its own way: the bow guns ahead, the fire barrels astern, a broadside square off its side', () => {
  const flat = (side: Parameters<typeof fireWay>[0], heading: number) =>
    fireWay(side, heading).map((value) => Math.round(value) + 0);
  // Heading north, ahead is south negative and starboard is east.
  assert.deepEqual(
    (['bow', 'stern', 'starboard', 'port'] as const).map((side) => flat(side, 0)),
    [
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
    ],
  );
  assert.deepEqual(flat('starboard', Math.PI / 2), [0, 1], 'heading east, starboard is south');
  assert.deepEqual(flat('bow', Math.PI / 2), [1, 0]);
});

test('the look lays from the eye where its middle meets the water, its range out along the battery it bears on', () => {
  const ship = { x: 100, y: 200, heading: 0, heave: 0.5 };
  const pitch = Math.atan(7 / 50);
  // From an eye 7 m over the waterline, 7 m off the starboard side, looking east and down onto the water 50 m out.
  const look = aimLook(ship, [107, 200, 7.5], Math.PI / 2, pitch);
  assert.ok(near(look.bearing, 90));
  assert.ok(near(look.range, 57, 1e-6), `${look.range}`);
  const [eyeX, eyeY, eyeZ, east, south, up] = look.ray ?? [];
  assert.deepEqual([eyeX, eyeY, eyeZ], [107, 200, 7.5]);
  assert.ok(
    near(east ?? 0, Math.cos(pitch)) && near(south ?? 1, 0) && near(up ?? 0, -Math.sin(pitch)),
    'along the view',
  );
  // Looking astern from over the stern, the fire barrels' way.
  const astern = aimLook(ship, [100, 210, 7.5], Math.PI, pitch);
  assert.ok(near(astern.bearing, 180) && near(astern.range, 60, 1e-6), `${astern.range}`);
});

test("a look over the horizon still lays, farther; one whose point falls behind the battery's middle lays at none", () => {
  const ship = { x: 0, y: 0, heading: 0, heave: 0 };
  const level = aimLook(ship, [4, 0, 6], Math.PI / 2, 0).range;
  const raised = aimLook(ship, [4, 0, 6], Math.PI / 2, -0.05).range;
  assert.ok(raised > level && level > 100, `${level} then ${raised}`);
  // Looking straight down from over the port side while bearing to starboard: its point is on the other side.
  assert.equal(aimLook(ship, [-10, 0, 6], Math.PI / 2, 1.5).range, 0);
});
