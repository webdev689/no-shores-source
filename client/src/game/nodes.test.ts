import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  arrivalFacing,
  bearingTo,
  type CityPlan,
  clearedBy,
  isCitySocial,
  isExploreHub,
  portOf,
  socialNode,
  windowRect,
} from './nodes.ts';

const plan: CityPlan = {
  id: 'overlook',
  name: 'Overlook',
  motif: 'beacon',
  centre: [1000, 1000],
  harbour: [1000, 2000],
  social: {
    bounds: [870, 1100, 1130, 1220],
    level: 75,
    ring: [
      [872, 1102],
      [1128, 1102],
      [1128, 1218],
      [872, 1218],
    ],
    spawns: [
      [940, 1112],
      [1060, 1112],
    ],
  },
  pads: [{ bounds: [870, 1100, 1130, 1220], level: 75 }],
};

test("a node's window reaches 100 m past its ring each way, as the bake cuts it", () => {
  assert.deepEqual(
    windowRect([
      [0, 200],
      [300, 200],
      [300, 400],
    ]),
    [-100, 100, 400, 500],
  );
});

test("a city's social space is a node named for the city, with the plaza's section and spawns", () => {
  const node = socialNode(plan, 'continent-1');
  assert.equal(node.id, 'overlook-social');
  assert.equal(node.kind, 'social');
  assert.equal(node.name, 'Overlook');
  assert.deepEqual(node.spawns[0], [940, 1112]);
  assert.deepEqual(node.centre, [1000, 1160]);
  assert.deepEqual(node.plazaBounds, [870, 1100, 1130, 1220], "the plaza the townsfolk walk is the plan's");
});

test('bearings are compass bearings: north 0, east a quarter turn, south half', () => {
  assert.equal(bearingTo([0, 0], [0, -10]), 0);
  assert.ok(Math.abs(bearingTo([0, 0], [10, 0]) - Math.PI / 2) < 1e-12);
  assert.ok(Math.abs(Math.abs(bearingTo([0, 0], [0, 10])) - Math.PI) < 1e-12);
});

test('arriving in the social space faces out from the landmark; elsewhere inland from the ship', () => {
  const social = socialNode(plan, 'continent-1');
  assert.ok(Math.abs(Math.abs(arrivalFacing(social, plan, null)) - Math.PI) < 1e-12, 'the plaza lies south');
  const reaching = {
    ...social,
    centre: [1400, 1300] as const,
    spawns: [
      [980, 1112],
      [1020, 1112],
    ] as const,
  };
  const facing = arrivalFacing(reaching, plan, null);
  assert.ok(Math.abs(Math.abs(facing) - Math.PI) < 1e-12, 'a ring reaching east still faces out over the spawns');
  const hollow = { ...social, id: 'hollow', kind: 'field' as const, spawns: [[5000, 5000]] as const };
  assert.ok(Math.abs(arrivalFacing(hollow, plan, [4000, 5000]) - Math.PI / 2) < 1e-12, 'ashore from the west');
  assert.equal(arrivalFacing(hollow, null, null), 0);
});

test('a town is a social space drawn on the land, and arriving in one faces in from its spawns to its middle', () => {
  const social = socialNode(plan, 'continent-1');
  const town = { ...social, id: 'underbough', spawns: [[4800, 5000]] as const, centre: [5000, 5000] as const };
  assert.deepEqual(
    [isExploreHub(town), isExploreHub(social), isExploreHub({ ...town, kind: 'field' })],
    [true, false, false],
  );
  const kinds = [town, social, { ...social, kind: 'outpost' }];
  assert.deepEqual(kinds.map(isCitySocial), [false, true, false], "a city's social space alone");
  const facing = arrivalFacing(town, plan, [9000, 5000]);
  assert.ok(Math.abs(facing - Math.PI / 2) < 1e-12, 'east, into the town, whatever the ship or the city');
});

test("the city's pads are cleared ground; the land beyond them is not", () => {
  const cleared = clearedBy(plan.pads);
  assert.equal(cleared(1000, 1150), true);
  assert.equal(cleared(1000, 1300), false);
});

test('a port city has a port where ships dock; a ruin, named as one, has none, and its plaza no station', () => {
  assert.deepEqual(portOf(plan), { name: 'Overlook', harbour: [1000, 2000] });
  const ruin: CityPlan = { ...plan, id: 'mistfall', name: 'Ruins of Mistfall', ruined: true };
  assert.equal(portOf(ruin), null);
  assert.equal(portOf(null), null);
  const node = socialNode({ ...ruin, social: { ...ruin.social, stations: [] } }, 'continent-6');
  assert.equal(node.id, 'mistfall-social');
  assert.equal(node.name, 'Ruins of Mistfall');
  assert.deepEqual(node.stations, []);
});
