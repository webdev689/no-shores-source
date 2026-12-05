import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Square, Way } from '../city/plan.ts';
import type { LaidPath, NodeLayout } from '../layout/layouts.ts';
import { paintFormat } from '../terrain/groundColour.ts';
import { paintOfLayouts } from './groundPaint.ts';
import { townGround } from '../city/townGround.ts';
import type { CityPlan } from '../city/plan.ts';

const ring = [
  [-50, -50],
  [50, -50],
  [50, 50],
  [-50, 50],
] as const;
const layout = (paths: LaidPath[], ways: Way[] = [], squares: Square[] = []): NodeLayout =>
  ({ id: 'downs', ring, paths, ways, squares }) as unknown as NodeLayout;
/** A way of a kind and width along the east-west line at `y`, from x -20 to 20: a texel's middle on it. */
const way = (kind: Way['kind'], width: number, y = 0.5): Way => ({
  kind,
  width,
  points: [
    [-20, y, 0],
    [20, y, 0],
  ],
});
/** A square of a kind, 20 m a side about (x, y). */
const square = (kind: Square['kind'], x: number, y: number): Square => ({
  kind,
  ring: [
    [x - 10, y - 10],
    [x + 10, y - 10],
    [x + 10, y + 10],
    [x - 10, y + 10],
  ],
  level: 0,
});

/** A channel's distance from its edge at a world point, metres (positive inside), as the terrain reads it. */
function reachAt(paint: NonNullable<ReturnType<typeof paintOfLayouts>>, x: number, y: number, channel: number) {
  const [column, row] = [Math.floor((x - paint.west) / paint.texelM), Math.floor((y - paint.north) / paint.texelM)];
  return (paint.texels[(row * paint.width + column) * paint.channels + channel] - 128) / 32;
}

test('a path is painted to its width and not past it', () => {
  const path: LaidPath = {
    tier: 'footpath',
    points: [
      [-20, 0.5],
      [20, 0.5],
    ],
    heights: [0, 0],
    crossings: [],
  };
  const paint = paintOfLayouts([layout([path])], [0, 0], 2500, [0, 0]);
  assert.ok(paint);
  assert.ok(reachAt(paint, 0, 0.5, 0) > 1, 'its middle is well inside');
  assert.ok(Math.abs(reachAt(paint, 0, 1.5, 0) - 0.3) < 0.1, 'a metre off its middle, 0.3 m inside its 2.6 m');
  assert.ok(reachAt(paint, 0, 4.5, 0) < -2, 'past its edge it is outside');
  assert.ok(reachAt(paint, 0, 0.5, 1) <= -3.9, 'a path is not paving');
});

test('a slanting lane is painted texel for texel by its distance, as a level one is, out to the fade', () => {
  const lane = (from: [number, number], to: [number, number]): Way => ({
    kind: 'Lane',
    width: 4,
    points: [
      [...from, 0],
      [...to, 0],
    ],
  });
  const lanes = [lane([-20, -20], [20, 20]), lane([-20, -3], [20, 4]), lane([2, -20], [3, 20])];
  const paint = paintOfLayouts([layout([], lanes)], [0, 0], 2500, [0, 0]);
  assert.ok(paint);
  // A texel's byte, from its middle's distance to the nearest lane: 128 at the edge, 32 a metre, as the paint holds it.
  const off = ([x, y]: readonly number[], from: readonly number[], to: readonly number[]) => {
    const [spanX, spanY] = [to[0] - from[0], to[1] - from[1]];
    const along = Math.min(1, Math.max(0, ((x - from[0]) * spanX + (y - from[1]) * spanY) / (spanX ** 2 + spanY ** 2)));
    return Math.hypot(x - from[0] - spanX * along, y - from[1] - spanY * along);
  };
  let checked = 0;
  for (let y = -28; y <= 28; y += paint.texelM)
    for (let x = -28; x <= 28; x += paint.texelM) {
      const column: number = Math.floor((x - paint.west) / paint.texelM);
      const row: number = Math.floor((y - paint.north) / paint.texelM);
      const middle: readonly number[] = [
        paint.west + (column + 0.5) * paint.texelM,
        paint.north + (row + 0.5) * paint.texelM,
      ];
      const near: number = Math.min(...lanes.map(({ points }) => off(middle, points[0], points[1])));
      const byte = Math.max(0, Math.min(255, Math.round(128 + (2 - near) * 32)));
      assert.equal(paint.texels[(row * paint.width + column) * paint.channels], byte, `the texel at ${middle}`);
      checked += 1;
    }
  assert.ok(checked > 2000);
});

test("a village's street and lane are painted in earth to their widths, and are not paving", () => {
  const paint = paintOfLayouts([layout([], [way('Street', 6), way('Lane', 4, 30.5)])], [0, 0], 2500, [0, 0]);
  assert.ok(paint);
  assert.ok(reachAt(paint, 0, 0.5, 0) > 2, "the street's middle is well inside");
  assert.ok(Math.abs(reachAt(paint, 0, 2.5, 0) - 1) < 0.2, 'two metres off its middle, a metre inside its 6 m');
  assert.ok(reachAt(paint, 0, 5.5, 0) < -1, 'past its edge it is outside');
  assert.ok(reachAt(paint, 0, 0.5, 1) <= -3.9, 'a street is not paving');
  assert.ok(Math.abs(reachAt(paint, 0, 31, 0) - 1) < 0.2 && reachAt(paint, 0, 33.5, 0) < 0, 'a lane is 4 m wide');
});

test("a city's road in is paved and its streets earth, painted round them, and a town out of the window not at all", () => {
  const town = { ways: [way('Road', 16), way('Street', 6, 40.5)], squares: [] };
  const paint = paintOfLayouts([], [0, 0], 100, [0, 0], town);
  assert.ok(paint);
  assert.ok(reachAt(paint, 0, 0, 1) > 3 && reachAt(paint, 0, 0, 0) <= -3.9, 'the road is paving, not earth');
  // the texel's middle there, which the distance is measured at
  const middle = paint.north + (Math.floor((7.5 - paint.north) / paint.texelM) + 0.5) * paint.texelM;
  assert.ok(Math.abs(reachAt(paint, 0, 7.5, 1) - (8 - (middle - 0.5))) < 0.2, "inside the road's 16 m by its edge");
  assert.ok(reachAt(paint, 0, 40.5, 0) > 2 && reachAt(paint, 0, 40.5, 1) <= -3.9, 'the street is earth');
  assert.ok(paint.width < 80, `the paint reaches as far as the ways, ${paint.width} texels`);
  const away = {
    ways: [
      {
        ...way('Street', 6),
        points: [
          [5000, 0, 0],
          [5040, 0, 0],
        ] as Way['points'],
      },
    ],
    squares: [],
  };
  assert.equal(paintOfLayouts([], [0, 0], 100, [0, 0], away), null, 'a town past the window');
  assert.equal(paintOfLayouts([], [0, 0], 100, [0, 0], { ways: [], squares: [] }), null, 'a town of nothing');
});

test("a market square is paved and a field's earth ploughed, to their rings; a green keeps the land's ground", () => {
  const squares = [square('Market', 0, 0), square('Field', 40, 0), square('Green', -40, 0)];
  const paint = paintOfLayouts([layout([], [], squares)], [0, 0], 2500, [0, 0]);
  assert.ok(paint);
  assert.ok(reachAt(paint, 0, 0, 1) > 3, "the market's middle is paved");
  assert.ok(Math.abs(reachAt(paint, 9, 0, 1) - 0.5) < 0.2, 'half a metre inside its edge');
  assert.ok(reachAt(paint, 12, 0, 1) < -1, 'past it, not');
  assert.ok(reachAt(paint, 40, 0, 0) > 3 && reachAt(paint, 40, 0, 1) <= -3.9, 'the field is earth');
  assert.ok(reachAt(paint, -40, 0, 0) <= -3.9 && reachAt(paint, -40, 0, 1) <= -3.9, 'the green is neither');
});

test("a building run's floor is painted, a keep's paved and a mine's in earth, along its way and over its beats", () => {
  const run = (kind: string) => ({
    name: kind,
    kind,
    place: 'rock',
    mouth: [-30, 0] as [number, number],
    line: [
      [-30, 0],
      [0, 0],
    ] as [number, number][],
    beats: [{ at: [0, 0] as [number, number], radius: 15, level: 0 }],
    door: [20, 0] as [number, number],
  });
  const path: LaidPath = {
    tier: 'footpath',
    points: [
      [-40, 30],
      [40, 30],
    ],
    heights: [0, 0],
    crossings: [],
  };
  const paved = paintOfLayouts([{ ...layout([path]), runs: [run('keep')] }], [0, 0], 2500, [0, 0]);
  const earthen = paintOfLayouts([{ ...layout([path]), runs: [run('mine')] }], [0, 0], 2500, [0, 0]);
  assert.ok(paved && earthen);
  assert.ok(reachAt(paved, 8, 6, 1) > 1, "the keep's beat is paved off its line");
  assert.ok(reachAt(earthen, 8, 6, 0) > 1, "the mine's beat is earth off its line");
  assert.ok(reachAt(paved, 8, 6, 0) < 0, 'and the keep is not earth there');
});

/** A chalk layout whose claim is the square about the origin of half-side `half`, with `wings` carrying it out. */
const chalky = (half: number, wings: number[][] = [], middle: [number, number] = [0, 0]): NodeLayout =>
  ({
    ...layout([]),
    stone: 'chalk',
    sculpt: {
      claim: [
        [middle[0] - half, middle[1] - half],
        [middle[0] + half, middle[1] - half],
        [middle[0] + half, middle[1] + half],
        [middle[0] - half, middle[1] + half],
      ],
      wings,
    },
  }) as unknown as NodeLayout;

test('chalk paints its layout’s claim, its wings and the fade band past them, and no further', () => {
  const paint = paintOfLayouts([chalky(50, [[50, 0, 250, 0, 10]])], [0, 0], 2500, [0, 0]);
  assert.ok(paint);
  assert.ok(reachAt(paint, 0, 0, 2) > 3, 'its claim is deep inside');
  assert.ok(reachAt(paint, 200, 0, 2) > 3, 'a wing, out past the claim, is chalk too');
  assert.ok(reachAt(paint, 0, 100, 2) > 1, 'the fade band past the claim, where its cliffs stand, is chalk');
  assert.ok(reachAt(paint, 0, 195, 2) < -1, 'past the fade, the climate stone');
  assert.ok(reachAt(paint, 0, 0, 0) <= -3.9 && reachAt(paint, 0, 0, 1) <= -3.9, 'chalk is neither path nor paving');
  assert.equal(paintOfLayouts([layout([])], [0, 0], 2500, [0, 0]), null, 'a layout with nothing laid paints nothing');
});

test('chalk stops at another layout’s claim, lying inside its band', () => {
  const next = { ...chalky(50, [], [150, 0]), stone: undefined } as NodeLayout;
  const paint = paintOfLayouts([chalky(50), next], [0, 0], 2500, [0, 0]);
  assert.ok(paint);
  assert.ok(reachAt(paint, 75, 0, 2) > 1, 'the gap between the claims is chalk');
  assert.ok(reachAt(paint, 150, 0, 2) < -1, 'a neighbour’s claim is not');
});

test('a claim of over a thousand points is painted in about a second, whatever its points', () => {
  const circle = Array.from({ length: 1500 }, (_unused, k) => [
    600 * Math.cos((k / 1500) * 2 * Math.PI),
    600 * Math.sin((k / 1500) * 2 * Math.PI),
  ]);
  const round = { ...layout([]), ring: circle, stone: 'chalk', sculpt: { claim: circle, wings: [] } };
  const before = performance.now();
  const paint = paintOfLayouts([round as unknown as NodeLayout], [0, 0], 2500, [0, 0]);
  assert.ok(paint && reachAt(paint, 0, 0, 2) > 3);
  assert.ok(performance.now() - before < 2000, `took ${Math.round(performance.now() - before)} ms`);
});

test('the paint has two channels, and four only where a chalk layout is in it', () => {
  const plain = paintOfLayouts([layout([], [way('Lane', 4)])], [0, 0], 2500, [0, 0]);
  const white = paintOfLayouts([chalky(50)], [0, 0], 2500, [0, 0]);
  assert.ok(plain && white);
  assert.deepEqual([plain.channels, white.channels], [2, 4]);
  assert.deepEqual([paintFormat(plain.channels), paintFormat(white.channels)], ['rg8unorm', 'rgba8unorm']);
});

test('a chalk zone and its neighbours are painted in a few tens of milliseconds', () => {
  const oval = (middle: number, wide: number, high: number) =>
    Array.from({ length: 20 }, (_unused, k) => [
      middle + wide * Math.cos((k / 20) * 2 * Math.PI),
      high * Math.sin((k / 20) * 2 * Math.PI),
    ]);
  const zone = { ...chalky(1), sculpt: { claim: oval(0, 600, 500), wings: [[600, 0, 900, 100, 20]] } };
  const next = (middle: number) => ({
    ...chalky(1),
    stone: undefined,
    sculpt: { claim: oval(middle, 150, 150), wings: [] },
  });
  const layouts = [zone, next(-750), next(800)] as unknown as NodeLayout[];
  paintOfLayouts(layouts, [0, 0], 2500, [0, 0]);
  const before = performance.now();
  const paint = paintOfLayouts(layouts, [0, 0], 2500, [0, 0]);
  assert.ok(paint && reachAt(paint, 0, 0, 2) > 3 && reachAt(paint, -750, 0, 2) < -1);
  assert.ok(performance.now() - before < 150, `took ${Math.round(performance.now() - before)} ms`);
});

test('the paint has four channels only where a chalk zone meets its window', () => {
  const far = { ...chalky(50, [], [3000, 0]) } as NodeLayout;
  const plain = layout([], [way('Lane', 4)]);
  const [away, here] = [
    paintOfLayouts([plain, far], [0, 0], 2500, [0, 0]),
    paintOfLayouts([plain, chalky(50)], [0, 0], 2500, [0, 0]),
  ];
  assert.ok(away && here);
  assert.deepEqual([away.channels, here.channels], [2, 4]);
  assert.ok(away.width < 400, `the window stays about the lane, not out to the far zone: ${away.width}`);
});

test("in a city's dense middle a yard is earth, a street cobbled, a road flagged and a garden grass; past it the land's own", () => {
  // a city 1 km from its middle each way, its dense middle 700 m round it; a road in from the west and a street
  // across the middle, each running out past the dense middle; a garden north-east of the middle
  const rays = Array.from({ length: 24 }, (_unused, k) => {
    const turn = (k / 24) * 2 * Math.PI;
    return { direction: [Math.sin(turn), -Math.cos(turn)] as const, reach: 1000 };
  });
  const garden = [
    [500, -460],
    [540, -460],
    [540, -420],
    [500, -420],
  ] as const;
  const plan = {
    centre: [0, 0],
    footprint: { centre: [0, 0], rays },
    gardens: [garden],
    dense: 700,
    // a house at (200, 200), in the dense middle, and one past it
    pieces: [
      { model: 1, building: true, at: [200, 200, 0], yaw: 0 },
      { model: 1, building: true, at: [900, 200, 0], yaw: 0 },
    ],
    squares: [
      {
        kind: 'Market',
        ring: [
          [-400, -300],
          [-376, -300],
          [-376, -280],
          [-400, -280],
        ],
        level: 0,
      },
    ],
  } as unknown as CityPlan;
  const road = {
    kind: 'Road',
    width: 16,
    points: [
      [-1000, 300, 0],
      [-750, 300, 0],
      [0, 300, 0],
    ],
  } as Way;
  const street = {
    kind: 'Street',
    width: 6,
    points: [
      [0, -100, 0],
      [600, -100, 0],
      [900, -100, 0],
    ],
  } as Way;
  const ground = townGround(plan);
  const paint = paintOfLayouts([], [0, 0], 1100, [0, 0], { ways: [road, street], squares: [], ground });
  assert.ok(paint);
  assert.equal(paint.channels, 4);
  const [earth, paved] = [
    (x: number, y: number) => reachAt(paint, x, y, 0),
    (x: number, y: number) => reachAt(paint, x, y, 1),
  ];
  // the flags' channel is held inverted
  const flagged = (x: number, y: number) => -reachAt(paint, x, y, 3);
  assert.ok(
    earth(200, 208) > 3 && paved(200, 208) <= -3.9 && flagged(200, 208) < -3.8,
    "a house's yard, 8 m from its middle: packed earth",
  );
  assert.ok(earth(200, 225) <= -3.9, "past its yard: the land's own");
  assert.ok(earth(900, 208) <= -3.9, "a yard past the dense middle: the land's own");
  assert.ok(flagged(-500, 300) > 3 && paved(-500, 300) <= -3.9, 'the road in the dense middle: flags');
  assert.ok(flagged(-500, 300 + 8 + 3) > 0, 'its band of flags past its edge');
  assert.ok(paved(-800, 300) > 3 && flagged(-800, 300) < -3.8, 'the road past the dense middle: paving');
  assert.ok(paved(300, -100) > 2, 'the street in the dense middle: cobbles');
  assert.ok(earth(800, -100) > 2 && paved(800, -100) <= -3.9, 'the street past it: trodden earth');
  assert.ok(paved(-388, -290 - 10 - 6) > 0, 'the shops round a market: paved 12 m past it');
  assert.ok(earth(520, -440) <= -3.9 && paved(520, -440) <= -3.9 && flagged(520, -440) < -3.8, 'a garden: grass');
  assert.ok(earth(850, 0) <= -3.9 && paved(850, 0) <= -3.9, "past the dense middle, inside the wall: the land's own");
  const [outX, outY] = [999 * Math.sin(Math.PI / 24), -999 * Math.cos(Math.PI / 24)];
  assert.ok(earth(outX, outY) <= -3.9 && paved(outX, outY) <= -3.9, "past the wall: the land's own");
});
