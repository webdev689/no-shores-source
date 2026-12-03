import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { planOfLayouts, plantedOf } from './layoutPlan.ts';
import type { NodeLayout } from './layouts.ts';

test('nothing wild grows on a run: its beats and its way are cleared', () => {
  const laid = {
    id: 'downs',
    kind: 'patrol',
    name: 'Downs',
    theme: '',
    ring: [],
    spawns: [],
    areas: [],
    paths: [],
    buildings: [],
    props: [{ model: 1, at: [0, 0, 0], yaw: 0, building: false, footprint: [0, 0, 1, 1], open: false }],
    ways: [],
    squares: [],
    solids: [],
    rooms: [],
    pads: [],
    runs: [
      {
        name: 'The Chalk Adit',
        kind: 'mine',
        place: 'rock',
        line: [
          [0, 0],
          [40, 0],
        ],
        beats: [{ at: [40, 0], radius: 20, level: 0 }],
        door: [64, 0],
      },
    ],
  } as unknown as NodeLayout;
  const clearings = planOfLayouts([laid])?.clearings ?? [];
  const covers = (x: number, y: number) =>
    clearings.some((clearing) => Math.hypot(x - clearing.at[0], y - clearing.at[1]) <= clearing.radius);
  assert.ok(covers(40, 15), "the beat's floor");
  assert.ok(covers(12, 4) && covers(27, -4), 'the way along its line');
  assert.ok(!covers(20, 30), 'not the rock beside it');
});

test('nothing wild grows on a path: a track and a footpath are cleared as wide as the land paints them', () => {
  const laid = {
    id: 'downs',
    kind: 'patrol',
    name: 'Downs',
    theme: '',
    ring: [],
    spawns: [],
    areas: [],
    paths: [
      {
        tier: 'track',
        points: [
          [0, 0],
          [30, 40],
        ],
        heights: [0, 0],
        crossings: [],
      },
      {
        tier: 'footpath',
        points: [
          [100, 0],
          [100, 25],
        ],
        heights: [0, 0],
        crossings: [],
      },
    ],
    buildings: [],
    props: [{ model: 1, at: [0, 0, 0], yaw: 0, building: false, footprint: [0, 0, 1, 1], open: false }],
    ways: [],
    squares: [],
    solids: [],
    rooms: [],
    pads: [],
  } as unknown as NodeLayout;
  const clearings = planOfLayouts([laid])?.clearings ?? [];
  const covers = (x: number, y: number) =>
    clearings.some((clearing) => Math.hypot(x - clearing.at[0], y - clearing.at[1]) <= clearing.radius);
  assert.ok(covers(15, 20) && covers(16.5, 19), "the track's middle and a metre to its side");
  assert.ok(covers(100, 12) && covers(100.9, 12), "the footpath's middle and its side");
  assert.ok(!covers(20, 10) && !covers(104, 12), 'not the grass beside them');
});

test("a chalk zone's rubble is chalk, and its other solids are as they were", () => {
  const solid = (material: string) => ({
    shape: 'block',
    at: [0, 0, 0],
    size: [1, 1, 1],
    turn: 0,
    lean: 0,
    roll: 0,
    material,
  });
  const laid = (stone?: string) =>
    ({
      id: 'z',
      ring: [],
      buildings: [],
      props: [],
      ways: [],
      squares: [],
      rooms: [],
      pads: [],
      areas: [],
      paths: [],
      stone,
      solids: [solid('rubble'), solid('stone')],
    }) as unknown as NodeLayout;
  assert.deepEqual(
    planOfLayouts([laid('chalk')])?.works.map((each) => each.material),
    ['chalk', 'stone'],
  );
  assert.deepEqual(
    planOfLayouts([laid()])?.works.map((each) => each.material),
    ['rubble', 'stone'],
  );
});

test("a layout's plantings reach nature as placed instances", () => {
  const laid = (plantings?: unknown) => ({ id: 'vale', plantings }) as unknown as NodeLayout;
  const planted = plantedOf(
    [
      laid([
        {
          kind: 'oak',
          points: [
            [130, 70],
            [139, 70],
          ],
        },
        { kind: 'gorse', points: [[10, -200]] },
        { kind: 'oak', points: [[-30, 5]], scale: 1.7 },
      ]),
      laid(),
    ],
    64,
  );
  assert.deepEqual(planted(2, 1), [
    { kind: 'oak', at: [130, 70] },
    { kind: 'oak', at: [139, 70] },
  ]);
  assert.deepEqual(planted(0, -4), [{ kind: 'gorse', at: [10, -200] }]);
  assert.deepEqual(planted(-1, 0), [{ kind: 'oak', at: [-30, 5], scale: 1.7 }], 'a great tree grown as it was laid');
  assert.deepEqual(planted(1, 1), [], 'none where nothing is planted');
});

test("nothing wild grows on a village's ways, to a metre past their edges, nor on its squares", () => {
  const laid = {
    id: 'downs',
    kind: 'patrol',
    name: 'Downs',
    theme: '',
    ring: [],
    spawns: [],
    areas: [],
    paths: [],
    buildings: [],
    props: [{ model: 1, at: [0, 0, 0], yaw: 0, building: false, footprint: [0, 0, 1, 1], open: false }],
    ways: [
      {
        kind: 'Street',
        width: 6,
        points: [
          [0, 0, 3],
          [40, 0, 4],
        ],
      },
    ],
    squares: [
      {
        kind: 'Green',
        ring: [
          [50, -10],
          [70, -10],
          [70, 10],
          [50, 10],
        ],
        level: 4,
      },
    ],
    solids: [],
    rooms: [],
    pads: [],
  } as unknown as NodeLayout;
  const plan = planOfLayouts([laid]);
  assert.ok(plan);
  const covers = (x: number, y: number) =>
    (plan.clearings ?? []).some((clearing) => Math.hypot(x - clearing.at[0], y - clearing.at[1]) <= clearing.radius);
  assert.ok(covers(20, 0) && covers(20, 3.9) && covers(6, -3), 'the street, to a metre past its 6 m by its clearings');
  assert.ok(!covers(20, 6), 'past that the wild grows');
  const squared = plan.pads.some(
    ({ bounds: [west, north, east, south] }) => west === 50 && north === -10 && east === 70 && south === 10,
  );
  assert.ok(squared, 'the green is kept clear to its ring');
});

test("an explore hub's town stands as a city's social space, its walks' flagstones in their grain", () => {
  const solid = (x: number, material: string) => ({ shape: 'block', at: [x, 0, 0], size: [1, 1, 1], material });
  const [paving, house, rubble] = [solid(0, 'paving'), solid(5, 'timber'), solid(90, 'rubble')];
  const grain = { solid: 0, turn: 0.5, middle: [0, 0], width: 3 };
  const layout = (id: string, solids: unknown[], hub?: unknown) =>
    ({
      id,
      buildings: [],
      props: [],
      solids,
      rooms: [],
      pads: [],
      squares: [],
      areas: [],
      paths: [],
      ways: [],
      hub,
    }) as unknown as NodeLayout;
  const town = layout('underbough', [paving, house], { grains: [grain] });
  const plan = planOfLayouts([layout('downs', [rubble]), town]);
  assert.deepEqual(plan?.social.solids, [paving, house], 'its solids, in the order its grains name them');
  assert.deepEqual(plan?.social.grains, [grain]);
  assert.deepEqual(plan?.works, [rubble], "the other layouts' among the works");
  assert.deepEqual(planOfLayouts([layout('downs', [rubble])])?.social.solids, [], 'none with no town near');
});
