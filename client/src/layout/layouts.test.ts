import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { laidNodes, layoutFollower, type NodeLayout, placesOf } from './layouts.ts';

/** A layout whose section is a 100 m square round a point. */
function square(id: string, x: number, y: number): NodeLayout {
  const ring = [
    [x - 50, y - 50],
    [x + 50, y - 50],
    [x + 50, y + 50],
    [x - 50, y + 50],
  ] as const;
  return {
    id,
    kind: 'patrol',
    name: id,
    theme: '',
    ring,
    spawns: [],
    areas: [],
    paths: [],
    sites: [],
    buildings: [],
    props: [],
    ways: [],
    squares: [],
    solids: [],
    rooms: [],
    pads: [],
  };
}

test('the ground is painted again each time the eye moves on, and the city built only when its layouts change', () => {
  const layouts = [square('a', 0, 0), square('b', 3000, 0), square('c', 9000, 0)];
  const moves: string[] = [];
  const builds: string[] = [];
  const names = (near: readonly NodeLayout[]) => near.map((layout) => layout.id).join(',');
  const follow = layoutFollower(
    layouts,
    4000,
    1500,
    (near, spot) => moves.push(`${names(near)}@${spot[0]}`),
    (near) => builds.push(names(near)),
  );
  follow([0, 0], false);
  assert.deepEqual(moves, ['a,b@0'], 'gathered at once');
  assert.deepEqual(builds, [], 'nothing built before its tables come');
  follow([200, 0], true);
  assert.deepEqual(moves, ['a,b@0'], 'not moved far enough to gather again');
  assert.deepEqual(builds, ['a,b'], 'built once ready');
  follow([3500, 0], true);
  assert.deepEqual(moves, ['a,b@0', 'a,b@3500'], 'painted again round the new eye with the same layouts');
  assert.deepEqual(builds, ['a,b'], 'the same layouts are not built again');
  follow([6000, 0], true);
  assert.deepEqual(builds, ['a,b', 'b,c'], 'built again when the layouts near change');
});

test("a layout's places are its areas at their reach, and its node takes them", () => {
  const laid: NodeLayout = {
    ...square('saltgrass-downs', 0, 0),
    spawns: [[0, 0]],
    areas: [{ kind: 'tower', name: 'The Old Beacon', at: [10, -20], radius: 30 }],
  };
  const places = [{ name: 'The Old Beacon', at: [10, -20], radius: 30 }];
  assert.deepEqual(placesOf(laid), places);
  const drawn: Parameters<typeof laidNodes>[0][number] = {
    id: 'saltgrass-downs',
    ring: [],
    spawns: [],
    centre: [0, 0],
  };
  assert.deepEqual(laidNodes([drawn], [laid])[0]?.places, places);
  assert.equal(laidNodes([{ ...drawn, id: 'unlaid' }], [laid])[0]?.places, undefined, 'a node not laid names none');
  // Its ways too, each its points, where its room lays the fallen's respawns as the bake's file gives them.
  const way = {
    tier: 'track',
    points: [
      [0, 0],
      [60, 0],
    ],
    heights: [0, 0],
    crossings: [],
  } as const;
  assert.deepEqual(laidNodes([drawn], [{ ...laid, paths: [way] }])[0]?.paths, [
    [
      [0, 0],
      [60, 0],
    ],
  ]);
});

test("an explore hub's node takes its town's keepers, its townsfolk's ways and posts, its plaza, its houses' doors and its gate, as a city's does", () => {
  const stations = [{ kind: 'mage', keeper: [3, 0], counter: [2, 0] }] as const;
  const ways = { points: [{ at: [0, 0], name: 'counter:mage' }], links: [] } as const;
  const posts = [{ task: 'hold', at: [1, 0], facing: 0, keep: 'kept', reached_from: 0 }] as const;
  const hub = {
    bounds: [-95, -95, 95, 95],
    level: 3,
    stations,
    ways,
    posts,
    plants: [],
    areas: [],
    grains: [],
    verges: [],
    forest: [60, 0],
    pathway: [50, 0, -Math.PI / 2],
    homes: [{ key: 'villa-1', door: [4, 5], stand: [4, 6.2], facing: 0 }],
  } as const;
  const laid: NodeLayout = { ...square('underbough', 0, 0), kind: 'social', spawns: [[-40, 0]], hub };
  const drawn: Parameters<typeof laidNodes>[0][number] = { id: 'underbough', ring: [], spawns: [], centre: [0, 0] };
  const [node] = laidNodes([drawn], [laid]);
  assert.deepEqual(
    [node?.stations, node?.ways, node?.posts, node?.visitorSpots, node?.plazaBounds, node?.forest, node?.homes],
    [stations, ways, posts, [], [-95, -95, 95, 95], [60, 0], hub.homes],
  );
  assert.deepEqual(node?.pathway, hub.pathway, 'its Pathway Gate, where its missions are begun');
  const [bare] = laidNodes([drawn], [{ ...laid, hub: undefined }]);
  assert.equal(bare?.stations, undefined, 'a layout with no town gives its node no keepers');
  const ring = [
    [-95, -95],
    [95, -95],
    [95, -10],
    [2000, -10],
    [2000, 10],
    [95, 10],
    [95, 95],
    [-95, 95],
  ] as const;
  const [ridden] = laidNodes([drawn], [{ ...laid, ring }]);
  assert.deepEqual(ridden?.centre, [0, 0], "its middle is its town's, though its section runs on along a ride");
});
