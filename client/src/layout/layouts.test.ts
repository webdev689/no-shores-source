import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  RUN_REACH_M,
  findsOf,
  headingsOf,
  laidNodes,
  landingsOf,
  layoutFollower,
  type NodeLayout,
  placesOf,
} from './layouts.ts';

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

test("a layout's places are its areas at their reach and its runs at their mouth, and its node takes them", () => {
  const laid: NodeLayout = {
    ...square('saltgrass-downs', 0, 0),
    spawns: [[0, 0]],
    areas: [{ kind: 'tower', name: 'The Old Beacon', at: [10, -20], radius: 30 }],
    runs: [{ name: 'The Chalk Adit', kind: 'mine', place: 'rock', mouth: [40, 5], line: [], beats: [], door: [60, 5] }],
  };
  const places = [
    { name: 'The Old Beacon', at: [10, -20], radius: 30 },
    { name: 'The Chalk Adit', at: [40, 5], radius: RUN_REACH_M },
  ];
  assert.deepEqual(placesOf(laid), places);
  assert.equal(RUN_REACH_M, 25);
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

test("a laid node's foes' sites are every one it lays, its territories, as the bake writes them for its room", () => {
  const foes = (point: readonly [number, number], holds?: string) => ({
    kind: 'foes' as const,
    at: point,
    radius: 10,
    holds,
  });
  const laid: NodeLayout = {
    ...square('saltgrass-downs', 0, 0),
    spawns: [[0, 0]],
    areas: [
      { kind: 'coven', name: 'The Hollow', at: [10, -20], radius: 30 },
      { kind: 'camp', name: 'The Camp', at: [50, 50], radius: 30 },
    ],
    sites: [
      foes([10, -20], 'The Hollow'),
      foes([50, 50], 'The Camp'),
      foes([70, 5]),
      { kind: 'objective', at: [90, 5], radius: 20, holds: 'The Chalk Adit' },
    ],
  };
  const drawn: Parameters<typeof laidNodes>[0][number] = {
    id: 'saltgrass-downs',
    ring: [],
    spawns: [],
    centre: [0, 0],
  };
  assert.deepEqual(laidNodes([drawn], [laid])[0]?.foes, [
    [10, -20],
    [50, 50],
    [70, 5],
  ]);
});

test("a run's way in reads from its mouth along its line's first leg, as the bake's headings_of reads it", () => {
  const run = (name: string, mouth: [number, number], line: [number, number][], door: [number, number]) => ({
    ...{ name, kind: 'keep' as const, place: 'beyond' as const, mouth, line, beats: [], door },
  });
  const laid: NodeLayout = {
    ...square('saltgrass-downs', 0, 0),
    areas: [{ kind: 'keep', name: 'Moorhold', at: [10, 10], radius: 40 }],
    runs: [
      run(
        'The Tithe Barns',
        [40, 5],
        [
          [40, 5],
          [70, 5],
          [70, 60],
        ],
        [70, 90],
      ),
      run('The Beacon Stair', [0, 0], [], [0, -30]),
      run('Moorhold', [60, 10], [], [90, 10]),
    ],
  };
  const headings = headingsOf(laid);
  assert.deepEqual(Object.keys(headings), ['The Tithe Barns', 'The Beacon Stair'], "an area's name is the area's");
  assert.ok(Math.abs((headings['The Tithe Barns'] ?? 0) - Math.PI / 2) < 1e-12, 'east, along its first leg');
  assert.ok(Math.abs(headings['The Beacon Stair'] ?? 1) < 1e-12, 'north, toward its door with no line');
  const drawn: Parameters<typeof laidNodes>[0][number] = {
    id: 'saltgrass-downs',
    ring: [],
    spawns: [],
    centre: [0, 0],
  };
  const [laidNode] = laidNodes(
    [drawn],
    [
      {
        ...laid,
        ring: [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
        spawns: [[0, 0]],
      },
    ],
  );
  assert.deepEqual(laidNode?.headings, headings, 'the laid node carries them to its room');
});

test('a run whose name an area has already is left to the area, as the bake leaves it', () => {
  const moors: NodeLayout = {
    ...square('moors', 0, 0),
    areas: [{ kind: 'keep', name: 'Moorhold', at: [10, 10], radius: 40 }],
    runs: [
      { name: 'Moorhold', kind: 'keep', place: 'beyond', mouth: [60, 10], line: [], beats: [], door: [90, 10] },
      { name: 'The Wreck Stair', kind: 'ledge', place: 'rock', mouth: [-30, 0], line: [], beats: [], door: [-60, 0] },
    ],
  };
  assert.deepEqual(placesOf(moors), [
    { name: 'Moorhold', at: [10, 10], radius: 40 },
    { name: 'The Wreck Stair', at: [-30, 0], radius: RUN_REACH_M },
  ]);
});

test("a patrol's chest places and its props that may hold things go to a room playing alone, as the bake writes them", () => {
  const seated = (model: number, x: number) => ({
    model,
    at: [x, 0, 3] as const,
    yaw: 0,
    building: false,
    footprint: [x - 0.4, -0.4, x + 0.4, 0.4] as const,
    open: false,
  });
  const laid = {
    sites: [
      { kind: 'chest', at: [5, 6], radius: 0.5, facing: Math.PI },
      { kind: 'beacon', at: [9, 9], radius: 3 },
    ],
    props: [seated(41816, 0), seated(41704, 10), seated(41003, 20)],
  } as unknown as NodeLayout;
  const finds = findsOf(laid);
  assert.deepEqual(finds.chests, [[5, 6, Math.PI]]);
  assert.deepEqual(
    finds.holderProps,
    [
      [41816, -0.4, -0.4, 0.4, 0.4, 3],
      [41704, 9.6, -0.4, 10.4, 0.4, 3],
      [41003, 19.6, -0.4, 20.4, 0.4, 3],
    ],
    'every prop: the room keeps the crate and the wardrobe, as the bake does',
  );
});

test('each landing zone is named for the place nearest it, never a gate, as the bake names it', () => {
  const areas = [
    { kind: 'landing', name: 'Shingle Landing', at: [0, 0], radius: 48 },
    { kind: 'gate', name: '', at: [-90, -95], radius: 40 },
    { kind: 'breach', name: 'The Sunken Gate', at: [-300, -400], radius: 48 },
  ] as const;
  const landings = [
    [1, 2],
    [-100, -100],
    [-280, -380],
  ] as const;
  assert.deepEqual(
    landingsOf({ areas, landings }).map((zone) => zone.name),
    ['Shingle Landing', 'Shingle Landing', 'The Sunken Gate'],
  );
  assert.deepEqual(landingsOf({ areas }), [], 'none for a layout with none');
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
