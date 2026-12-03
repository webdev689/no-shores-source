import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { BuildingTable, PropTable } from '../models/tables.ts';
import { buildCity, cityBuildSteps, detailRuns, retaining, runs } from './cityBuild.ts';
import { clearedGround, groundPlates, PAVED_TILE, plateSkirts, sideOf, TILES } from './cityGround.ts';
import { MASS_BUILDING, MASS_FLOATS, MASS_RUIN, toWorld } from './cityMasses.ts';
import { MODEL_FLOATS } from './cityModels.ts';
import { FOOTING_M, wallsOf } from './footings.ts';
import { emptyMesh } from './mesh.ts';
import { PANE_LAYER, PICTURE_LAYERS } from './pictures.ts';
import { FORMATIONS } from './crystalFormations.ts';
import { chunkDraws, withinMiddle } from './crystalInstances.ts';
import { CELL_M, type CityPlan, type PlanCell, type Piece, type Solid } from './plan.ts';
import { stepWithin } from './steps.ts';

const content = (path: string): string => readFileSync(new URL(`../../../content/${path}`, import.meta.url), 'utf8');

const TABLES = {
  buildings: JSON.parse(content('world/town/plans.json')) as BuildingTable,
  props: JSON.parse(content('forged/props.json')) as PropTable,
};
const TEMPERATE = { climate: 'temperate', season: 'summer' } as const;

/** A town's building where it stands and the footing the town crate stands it on: a stone block under its walls,
 *  from 3 m under the lowest ground (`low`) to its floor, turned with it. */
function standing(model: number, foot: readonly [number, number, number], yaw: number, low: number) {
  const walls = wallsOf(TABLES.buildings, model);
  assert.ok(walls, `${model} is a plan`);
  const turn = (yaw * Math.PI) / 180;
  const middle = toWorld({ east: foot[0], south: foot[1], up: foot[2], yaw: turn }, [
    (walls[0] + walls[2]) / 2,
    0,
    (walls[1] + walls[3]) / 2,
  ]);
  const footing: Solid = {
    shape: 'block',
    at: [middle[0], middle[1], low - 3],
    size: [walls[2] - walls[0], walls[3] - walls[1], foot[2] - (low - 3)],
    turn,
    lean: 0,
    roll: 0,
    material: 'stone',
  };
  return { piece: { model, building: true, at: foot, yaw } satisfies Piece, footing };
}

/** A made-up city of five cells a side round (10 000, 20 000): the landmark's cell and a forecourt beside it, both
 *  levelled; two town cells, a terrace lower, with houses turned to their street on their footings (one a podium) and
 *  a yard's barrel; a road in and a street, a market square; and a quay out on the shore. */
function madePlan(): CityPlan {
  const centre: [number, number] = [10_000, 20_000];
  const west = centre[0] - 2.5 * CELL_M,
    north = centre[1] - 2.5 * CELL_M;
  const cells: PlanCell[] = [
    { column: 2, row: 2, ground: 'level', level: 30, use: 'landmark' },
    { column: 1, row: 2, ground: 'level', level: 30, use: 'forecourt' },
    { column: 2, row: 1, ground: 'level', level: 29, use: 'town', district: 'harbour' },
    { column: 3, row: 1, ground: 'level', level: 24, use: 'town', district: 'residential' },
    { column: 2, row: 0, ground: 'shore', use: 'open' },
  ];
  const quay: Solid = {
    shape: 'block',
    at: [centre[0], north + 20, -4],
    size: [8, 60, 7],
    turn: Math.PI / 2,
    lean: 0,
    roll: 0,
    material: 'stone',
  };
  const houses = [
    standing(1100000216, [centre[0] - 20, north + 1.5 * CELL_M, 29.4], 30, 29),
    standing(1100000026, [centre[0] + 5, north + 1.5 * CELL_M, 29.2], 210, 28.7),
    // on a podium over ground falling 2 m
    standing(1100000000, [centre[0] + CELL_M, north + 1.4 * CELL_M, 24.3], 95, 22.3),
    // a row across the street, two of which fall in a ruin
    ...[0, 1, 2, 3].map((k) =>
      standing(1100000216, [centre[0] - 6 + 14 * k, north + 1.5 * CELL_M + 30, 29], 180, 28.6),
    ),
  ];
  const barrel: Piece = {
    model: 41002,
    building: false,
    at: [centre[0] + CELL_M + 8, north + 1.6 * CELL_M, 24],
    yaw: 0,
  };
  const pads = cells.flatMap((cell) =>
    cell.use !== 'landmark' && cell.use !== 'forecourt'
      ? []
      : [
          {
            bounds: [
              west + cell.column * CELL_M,
              north + cell.row * CELL_M,
              west + (cell.column + 1) * CELL_M,
              north + (cell.row + 1) * CELL_M,
            ] as const,
            level: cell.level ?? 0,
          },
        ],
  );
  const street = north + 1.5 * CELL_M + 12;
  return {
    id: 'made',
    name: 'Made',
    motif: 'beacon',
    centre,
    grid: { west, north },
    cells,
    gates: [],
    harbour: [centre[0], north + 10],
    landmark: [
      {
        shape: 'column',
        sides: 12,
        top: 0.8,
        at: [centre[0], centre[1], 30],
        size: [20, 20, 120],
        turn: 0,
        lean: 0,
        roll: 0,
        material: 'stone',
      },
    ],
    works: [quay, ...houses.map((house) => house.footing)],
    social: {
      bounds: [centre[0] - 30, centre[1] - 10, centre[0] + 30, centre[1] + 10],
      level: 30,
      ring: [],
      spawns: [],
      solids: [],
    },
    pads,
    pieces: [...houses.map((house) => house.piece), barrel],
    ways: [
      {
        kind: 'Road',
        width: 16,
        points: [
          [west, centre[1], 30],
          [west + CELL_M, centre[1], 30],
        ],
      },
      {
        kind: 'Street',
        width: 6,
        points: [
          [centre[0] - 60, street, 29],
          [centre[0] + CELL_M + 40, street, 24],
        ],
      },
    ],
    squares: [
      {
        kind: 'Market',
        ring: [
          [centre[0] - 40, street + 4],
          [centre[0] - 16, street + 4],
          [centre[0] - 16, street + 24],
          [centre[0] - 40, street + 24],
        ],
        level: 29,
      },
    ],
  };
}

test('nature keeps off the pads, the quay, the footings and the ways, and grows past them', () => {
  const plan = madePlan();
  const cleared = clearedGround(plan);
  const street = plan.grid.north + 1.5 * CELL_M + 12;
  assert.ok(cleared(plan.centre[0] + 10, plan.centre[1] + 10), "the landmark's cell");
  assert.ok(cleared(plan.centre[0] + 25, plan.grid.north + 20), 'on the quay, which runs east and west');
  assert.ok(!cleared(plan.centre[0], plan.grid.north + 40), 'the shore beside the quay');
  assert.ok(cleared(plan.centre[0] - 20, street), 'on the street');
  assert.ok(cleared(plan.centre[0] - 28, street + 14), 'on the market square');
  assert.ok(cleared(plan.centre[0] + 10, street + 3.9), "a metre past the street's edge");
  assert.ok(!cleared(plan.centre[0] + 10, street + 4.2), 'past that');
  const [footing] = plan.works.slice(1);
  assert.ok(cleared(footing.at[0], footing.at[1]), "a house's footing");
  assert.ok(!cleared(plan.centre[0] + 2 * CELL_M, plan.centre[1] + 2 * CELL_M), 'past the city');
});

test('only the cells the city keeps level get a plate, paved whole; the town stands on the land', () => {
  const plan = madePlan();
  const plates = groundPlates(plan, 7);
  assert.equal(plates.tops.length, 2 * 18, "the landmark's cell and the forecourt");
  assert.equal(plates.width, sideOf(plan) * TILES);
  const tile = (column: number, row: number, k: number): number[] => {
    const slot = ((row * TILES + k) * plates.width + column * TILES + k) * 2;
    return [plates.tiles[slot], plates.tiles[slot + 1]];
  };
  assert.deepEqual(tile(1, 2, 3), [7, PAVED_TILE], 'the forecourt is paved');
  assert.deepEqual(tile(2, 2, 9), [7, PAVED_TILE], "the landmark's cell is paved");
  assert.deepEqual(tile(2, 1, 3), [0, 0], 'a town cell has no plate');
});

test('a plan of placed pieces alone has no plates and a one-texel tile map', () => {
  const plan = madePlan();
  const pieces = plan.cells.map((cell): PlanCell => ({ ...cell, use: 'pieces' }));
  const plates = groundPlates({ ...plan, cells: pieces }, 7);
  assert.equal(plates.tops.length, 0);
  assert.equal(plates.width, 1);
  assert.equal(plates.tiles.length, 2);
});

test("a plate's skirt hangs only on the sides with nothing as high beside it", () => {
  const plan = madePlan();
  const skirts = emptyMesh();
  plateSkirts(plan, 3, { width: 64, height: 128 }, () => skirts);
  // two plates have eight sides: the one they share at one level hangs nothing
  assert.equal(skirts.indices.length / 6, 8 - 2);
  assert.ok(skirts.layers.every((layer) => layer === 3));
});

test('a made-up city is built: every piece of its town placed near, its masses and hulls, its solids', () => {
  const plan = madePlan();
  const data = buildCity(plan, TEMPERATE, TABLES);
  assert.equal(
    [...data.near.values()].reduce((sum, list) => sum + list.length, 0),
    plan.pieces?.length,
  );
  const hulls = data.chunks.reduce((sum, chunk) => sum + chunk.hulls.count, 0);
  const masses = data.chunks.reduce((sum, chunk) => sum + chunk.masses.count, 0);
  assert.ok(hulls > 0 && masses >= hulls, `${masses} masses, ${hulls} hulls`);
  assert.ok(data.solids.indices.length > 0);
  for (const list of data.near.values())
    for (const instance of list)
      assert.ok(Math.abs(instance.at[0]) < 3 * CELL_M && Math.abs(instance.at[1]) < 3 * CELL_M);
  assert.ok(data.book.pictures.length > 10 && data.book.pictures.length <= PICTURE_LAYERS);
});

test("a window's pane is drawn in its own layer, glass the shader lights as the lamps come on, not as glowing coals", () => {
  const plan = madePlan();
  const pane: Solid = {
    shape: 'block',
    at: [5, 5, 1],
    size: [1, 0.075, 1.2],
    turn: 0,
    lean: 0,
    roll: 0,
    material: 'glow',
  };
  const data = buildCity(
    { ...plan, social: { ...plan.social, solids: [...plan.social.solids, pane] } },
    TEMPERATE,
    TABLES,
  );
  const whole = new Uint32Array(data.solids.vertices);
  const layers = new Set<number>();
  for (let vertex = 0; vertex < whole.length / MODEL_FLOATS; vertex++)
    layers.add(whole[vertex * MODEL_FLOATS + 8] & 0xffff);
  assert.ok(layers.has(PANE_LAYER), 'its glass in the pane layer');
  assert.ok(!layers.has(data.book.materials.glow), 'and none in the glow');
});

test("a house's footing is drawn with it: stone walls under its model and a stone mass, not a solid of its own", () => {
  const plan = madePlan();
  const footed = buildCity(plan, TEMPERATE, TABLES);
  // the same houses with their footings left out of the works, which the drawing then cannot hang on them
  const bare = buildCity({ ...plan, works: plan.works.slice(0, 1) }, TEMPERATE, TABLES);
  assert.equal(footed.solids.indices.length, bare.solids.indices.length, 'no footing among the solids');
  assert.equal(footed.models.entries.length, bare.models.entries.length, 'a model a house still');
  const triangles = (data: typeof footed) => data.models.triangles.slice(0, 3).reduce((sum, count) => sum + count, 0);
  assert.equal(triangles(footed), triangles(bare) + 3 * 10, 'four walls and a top under each of its three plans');
  // its walls hang from its floor past the deepest footing, in the city's stone
  const [floats, whole] = [new Float32Array(footed.models.vertices), new Uint32Array(footed.models.vertices)];
  const stone = footed.book.materials.stone;
  let [lowest, stoneVertices] = [0, 0];
  for (let vertex = 0; vertex < floats.length / MODEL_FLOATS; vertex++) {
    if ((whole[vertex * MODEL_FLOATS + 8] & 0xffff) !== stone) continue;
    stoneVertices++;
    lowest = Math.min(lowest, floats[vertex * MODEL_FLOATS + 1]);
  }
  assert.ok(stoneVertices === 3 * 20 && Math.abs(lowest + FOOTING_M) < 1e-6, `${stoneVertices} at ${lowest}`);
  const count = (data: typeof footed) =>
    data.chunks.reduce((sum, chunk) => sum + chunk.masses.count + chunk.hulls.count, 0);
  assert.equal(count(footed), count(bare) + 2, "a stone mass under the podium's house, among its masses and its hull");
});

test('a footing showing more than half a metre over its lowest ground stands among the masses and hulls', () => {
  const plan = madePlan();
  const count = (data: ReturnType<typeof buildCity>) =>
    data.chunks.reduce((sum, chunk) => sum + chunk.masses.count + chunk.hulls.count, 0);
  // the second house's footing run 0.4 m deeper, so it shows 0.9 m over its lowest ground
  const works = plan.works.map((solid, k): Solid =>
    k === 2
      ? {
          ...solid,
          at: [solid.at[0], solid.at[1], solid.at[2] - 0.4],
          size: [solid.size[0], solid.size[1], solid.size[2] + 0.4],
        }
      : solid,
  );
  const shallow = count(buildCity(plan, TEMPERATE, TABLES));
  assert.equal(count(buildCity({ ...plan, works }, TEMPERATE, TABLES)), shallow + 2, 'a stone mass and its hull');
});

test("a house on snowy ground wears its roof's snowed twin; one under the snow line its own", () => {
  const plan = madePlan();
  const roofs = (snowM: number) => {
    const data = buildCity(plan, { ...TEMPERATE, snowM }, TABLES);
    const worn = data.book.pictures.map(({ archive }) => archive);
    return worn.filter((archive) => archive === 1069 || archive === 1569).sort();
  };
  // far off too: every building's masses roofed in the snowed twin's picture (each plan's roof is record 0)
  const snowed = buildCity(plan, { ...TEMPERATE, snowM: 0 }, TABLES);
  const whole = new Uint32Array(snowed.masses);
  const roofs0 = Array.from({ length: whole.length / MASS_FLOATS }, (_unused, k) => k)
    .filter((k) => whole[k * MASS_FLOATS + 11] & MASS_BUILDING)
    .map((k) => whole[k * MASS_FLOATS + 9]);
  assert.ok(roofs0.length > 0);
  assert.deepEqual([...new Set(roofs0)], [snowed.book.layerOf(1569, 0)]);
  assert.deepEqual(roofs(2300), [1069], 'all three under the snow');
  assert.deepEqual(roofs(127), [1069, 1569], 'the lower terrace bare, the upper two snowed');
  assert.deepEqual(roofs(0), [1569], 'all three snowed');
});

test('ranges laid end to end join into one draw', () => {
  assert.deepEqual(
    runs(
      [
        { first: 0, count: 4 },
        { first: 4, count: 2 },
        { first: 9, count: 1 },
        { first: 10, count: 0 },
      ],
      (range) => range,
    ),
    [
      { first: 0, count: 6 },
      { first: 9, count: 1 },
    ],
  );
});

test("a terrace's retaining wall is told from the landmark's platform and the harbour's works", () => {
  const wall = (size: [number, number, number], material: Solid['material'] = 'stone'): Solid => ({
    shape: 'block',
    at: [0, 0, 0],
    size,
    turn: 0,
    lean: 0,
    roll: 0,
    material,
  });
  assert.ok(retaining(wall([CELL_M, 1.2, 9])));
  assert.ok(retaining(wall([1.2, CELL_M, 4])));
  assert.ok(!retaining(wall([CELL_M, 1.2, 52])), 'the platform under the plaza');
  assert.ok(!retaining(wall([10, 180, 7], 'timber')), 'a pier');
  assert.ok(!retaining(wall([6, 29, 18])), 'a length of the city wall');
});

/** FNV-1a over what a city's drawing holds: its masses and hulls, its solids' corners and every near model's place. */
function drawingFingerprint(data: ReturnType<typeof buildCity>): string {
  const near = [...data.near.entries()].flatMap(([cell, list]) =>
    list.flatMap((each) => [cell, each.model, ...each.at]),
  );
  const laid = new Float32Array(data.solids.vertices);
  const corners = new Float32Array((laid.length / MODEL_FLOATS) * 3);
  for (let vertex = 0; vertex < laid.length / MODEL_FLOATS; vertex++)
    corners.set(laid.subarray(vertex * MODEL_FLOATS, vertex * MODEL_FLOATS + 3), vertex * 3);
  const bytes = [
    new Uint8Array(data.masses),
    new Uint8Array(corners.buffer),
    new Uint8Array(new Float32Array(near).buffer),
  ];
  let hash = 0x811c9dc5;
  for (const each of bytes) for (const byte of each) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return hash.toString(16);
}

test('a city built a few steps a frame, at any budget, is the very city built in one go', () => {
  const plan = { ...madePlan(), ruined: true };
  const whole = buildCity(plan, TEMPERATE, TABLES);
  // Each step takes a millisecond on this clock, so a budget of one takes a step a frame.
  for (const budget of [1, 7, 40]) {
    const clock = { now: 0 };
    const steps = cityBuildSteps(plan, TEMPERATE, TABLES);
    let [frames, built] = [0, stepWithin(steps, budget, () => clock.now++)];
    for (; !built; frames++) built = stepWithin(steps, budget, () => clock.now++);
    if (budget === 1) assert.ok(frames > 50, `${frames} frames`);
    assert.equal(drawingFingerprint(built.made), drawingFingerprint(whole));
    // What answers questions is asked them; the rest is compared whole.
    const {
      cleared,
      book: { layerOf, ...book },
      ...sliced
    } = built.made;
    const {
      cleared: wholeCleared,
      book: { layerOf: wholeLayerOf, ...wholeBook },
      ...inOne
    } = whole;
    assert.deepEqual({ ...sliced, book }, { ...inOne, book: wholeBook }, `the same, a budget of ${budget} a frame`);
    for (const [x, y] of [plan.centre, [plan.grid.west + 5, plan.grid.north + 5], [0, 0]] as const)
      assert.equal(cleared(x, y), wholeCleared(x, y));
    for (const { archive, record } of book.pictures)
      assert.equal(layerOf(archive, record), wholeLayerOf(archive, record));
  }
});

test("a port city's drawing is pinned: its town's models, masses and solids", () => {
  const port = buildCity({ ...madePlan(), ruined: false, wrecks: [] }, TEMPERATE, TABLES);
  assert.equal(drawingFingerprint(port), '339b4750');
  assert.ok(!port.ruined && [...port.near.values()].flat().every((each) => each.cut === 0));
});

test('a ruin breaks every building the same every time: some fallen to heaps, the rest roofless and lower', () => {
  const port = buildCity(madePlan(), TEMPERATE, TABLES);
  const ruin = buildCity({ ...madePlan(), ruined: true }, TEMPERATE, TABLES);
  assert.ok(ruin.ruined);
  assert.equal(
    drawingFingerprint(ruin),
    drawingFingerprint(buildCity({ ...madePlan(), ruined: true }, TEMPERATE, TABLES)),
  );
  // the forged models it stands, not the crystal's formations laid after them
  const forged = ruin.models.entries.length - FORMATIONS.length;
  const near = [...ruin.near.values()].flat().filter((each) => each.model < forged);
  const broken = near.filter((each) => each.cut > 0);
  assert.ok(broken.length > 0, 'its standing buildings are broken off');
  // a fallen building stands only its footing, a model of ten triangles
  const footingsAlone = near.filter((each) => ruin.models.triangles[each.model] === 10);
  assert.ok(
    footingsAlone.length > 0 && footingsAlone.every((each) => each.cut === 0),
    'a fallen building stands its footing',
  );
  assert.equal(near.length, [...port.near.values()].flat().length);
  // A fallen building's heap is among the solids; every mass is lower and flat-topped, and marked a ruin's.
  assert.ok(ruin.solids.indices.length > port.solids.indices.length, 'the heaps are meshed');
  const tops = (data: typeof ruin): number => {
    const [floats, whole] = [new Float32Array(data.masses), new Uint32Array(data.masses)];
    let highest = -Infinity;
    for (let k = 0; k < floats.length / MASS_FLOATS; k++) {
      highest = Math.max(highest, floats[k * MASS_FLOATS + 6] + floats[k * MASS_FLOATS + 7]);
      if (data === ruin) {
        assert.equal(floats[k * MASS_FLOATS + 7], 0, 'roofless');
        assert.ok(whole[k * MASS_FLOATS + 11] & MASS_RUIN);
      }
    }
    return highest;
  };
  assert.ok(tops(ruin) < tops(port), `${tops(ruin)} under ${tops(port)}`);
});

/** The crystal's vertices in a drawing's solids, from the city's middle, inside some ranges of its indices. */
function crystalCorners(data: ReturnType<typeof buildCity>, ranges: readonly { first: number; count: number }[]) {
  const crystal = data.book.materials.crystal;
  const [floats, whole] = [new Float32Array(data.solids.vertices), new Uint32Array(data.solids.vertices)];
  const corners: [number, number, number][] = [];
  for (const { first, count } of ranges)
    for (let k = first; k < first + count; k++) {
      const laid = data.solids.indices[k] * MODEL_FLOATS;
      if (whole[laid + 8] !== crystal) continue;
      corners.push([floats[laid], floats[laid + 1], floats[laid + 2]]);
    }
  return corners;
}

test("a ruin is overtaken: great formations drawn far, the buildings' crystal in the middle distance and near", () => {
  const port = buildCity({ ...madePlan(), ruined: false, wrecks: [] }, TEMPERATE, TABLES);
  const ruin = buildCity({ ...madePlan(), ruined: true }, TEMPERATE, TABLES);
  const everything = (data: typeof ruin) => data.chunks.flatMap((chunk) => [chunk.solids, chunk.detail]);
  /** The near instances of the crystal's formations, laid after the forged models. */
  const formations = (data: typeof ruin) => {
    const first = data.models.entries.length - (data.ruined ? FORMATIONS.length : 0);
    return [...data.near.values()].flat().filter((each) => each.model >= first);
  };
  assert.equal(crystalCorners(port, everything(port)).length, 0, 'a port city is untouched');
  assert.equal(formations(port).length + port.lamps.length, 0);
  // Nothing the page lays stands over the plaza (the made plan's), nor any of the works' crystal in its window, 110 m
  // round; the buildings in that window are overtaken as any other.
  const [west, north, east, south] = madePlan().social.bounds.map((bound, k) => bound - madePlan().centre[k % 2]);
  const within =
    (margin: number) =>
    ([x, y]: readonly number[]) =>
      x > west - margin && x < east + margin && y > north - margin && y < south + margin;
  for (const corner of crystalCorners(ruin, everything(ruin)))
    assert.ok(!within(110)(corner), `${corner} in the window`);
  for (const each of formations(ruin)) assert.ok(!within(0)(each.at), `${each.at} over the plaza`);
  assert.ok(
    formations(ruin).some((each) => within(110)(each.at)),
    'a building round the plaza is overtaken',
  );
  // With its plaza far off, every building of the made city is overtaken as its seed says; a shard of the crate's
  // crust on its rubble is small, drawn near.
  const plan = madePlan();
  const crust: Solid = {
    ...plan.landmark[0],
    shape: 'column',
    sides: 6,
    top: 0,
    size: [0.3, 0.3, 1],
    material: 'crystal',
  };
  const tower: Solid = {
    shape: 'column',
    sides: 16,
    top: 1,
    size: [16, 16, 12],
    at: [0, 0, 30],
    turn: 0,
    lean: 0,
    roll: 0,
    material: 'stone',
  };
  const away = {
    ...plan,
    ruined: true,
    works: [
      ...plan.works,
      { ...crust, at: [plan.centre[0] + 150, plan.centre[1], 30] as const },
      { ...tower, at: [plan.centre[0] - 150, plan.centre[1], 30] as const },
    ],
    social: { ...plan.social, bounds: [0, 0, 10, 10] as const },
    // a street of twenty houses more, some of which the crystal overtakes heavily
    pieces: [
      ...(plan.pieces ?? []),
      ...Array.from({ length: 20 }, (_unused, k) => ({
        model: 1100000216,
        building: true,
        at: [
          plan.centre[0] - 200 + 18 * (k % 10),
          plan.grid.north + 1.2 * CELL_M + 24 * Math.floor(k / 10),
          29,
        ] as const,
        yaw: 0,
      })),
    ],
  };
  const overtaken = buildCity(away, TEMPERATE, TABLES);
  assert.ok(
    crystalCorners(
      overtaken,
      overtaken.chunks.map((chunk) => chunk.detail),
    ).length > 0,
    'the crust, near',
  );
  assert.ok(formations(overtaken).length > 2 * 3, `${formations(overtaken).length} formations near`);
  // The great formations (the tower's among them) at every distance, each lighting the night; the middle distance's
  // only within MIDDLE_M of the eye.
  const greats = overtaken.crystal.great.flat().reduce((sum, range) => sum + range.count, 0);
  assert.ok(greats >= 1 && overtaken.lamps.length >= greats, `${greats} great`);
  const [first] = overtaken.chunks;
  const eyeAt = (away: number) => [first.middlesLow[0] + away, first.middlesLow[1], 50];
  const middle = (away: number) =>
    chunkDraws(
      overtaken.chunks.filter((chunk) => withinMiddle(chunk, eyeAt(away))),
      overtaken.crystal.middle,
      overtaken.firstFormation,
      [],
    ).length;
  // Each draw runs over the instances of the chunks it was asked for, whichever chunks of the grid those are.
  for (const chunk of overtaken.chunks) {
    const runs = chunkDraws([chunk], overtaken.crystal.great, overtaken.firstFormation, []);
    const counted = runs.reduce((sum, run) => sum + run.count, 0);
    assert.equal(
      counted,
      overtaken.crystal.great[chunk.index].reduce((sum, range) => sum + range.count, 0),
    );
  }
  assert.ok(middle(0) > 0 && middle(9000) === 0, `${middle(0)} near, ${middle(9000)} far`);
  assert.equal([...port.crystal.great, ...port.crystal.middle].flat().filter((range) => range.count).length, 0);
  // The crust's chunk draws it near, not far.
  const chunk = overtaken.chunks.find((each) => each.detail.count > 0);
  assert.ok(chunk);
  assert.equal(detailRuns([chunk], [chunk.middlesLow[0], chunk.middlesLow[1], 50]).length, 1);
  assert.equal(detailRuns([chunk], [chunk.middlesLow[0] + 5000, chunk.middlesLow[1], 50]).length, 0);
});

test("a lit city's drawing holds its lights at night: posts by instance, glowing points and a light map; an unlit one none", () => {
  const plan = { ...madePlan(), ruined: false, wrecks: [] };
  const quayLantern = { at: [plan.centre[0], plan.grid.north + 20, 3] as const, kind: 'lantern' as const };
  const streetLamp = { at: [plan.centre[0], plan.grid.north + 1.5 * CELL_M + 17, 29] as const, kind: 'lamp' as const };
  const lit = buildCity({ ...plan, lights: [quayLantern, streetLamp] }, TEMPERATE, TABLES);
  const dark = buildCity(plan, TEMPERATE, TABLES);
  assert.deepEqual([dark.night.glows.length, dark.night.pools], [0, null]);
  // the plan's lantern and its street's lamp, the plan's alone
  assert.equal(lit.night.glows.length, 2);
  assert.ok(lit.night.pools && lit.night.pools.texels.some((texel) => texel > 0));
  const posts = lit.models.entries.length - 3;
  const standing = [...lit.near.values()].flat().filter((each) => each.model >= posts);
  assert.equal(standing.length, lit.night.glows.length, 'a post under every light');
  assert.equal(dark.models.entries.length, lit.models.entries.length, 'the posts are laid either way');
  assert.ok(
    [...dark.near.values()].flat().every((each) => each.model < posts),
    'and stood only in a lit city',
  );
  // the cell table numbers each cell's district, for its windows at night
  const districtOf = (column: number, row: number) => lit.cells[(row * lit.side + column) * 4 + 3];
  assert.deepEqual([districtOf(2, 1), districtOf(3, 1), districtOf(1, 2)], [6, 7, 1]);
});

test("in a city's dense middle the wild grows only in its gardens, a crown wholly inside one; past it, anywhere", () => {
  const plan = madePlan();
  // a ring 200 m out round the middle, and a garden 20 m square north-west of it
  const rays = Array.from({ length: 16 }, (_unused, k) => {
    const turn = (k / 16) * 2 * Math.PI;
    return { direction: [Math.sin(turn), -Math.cos(turn)] as const, reach: 200 };
  });
  const [east, south] = [plan.centre[0] - 150, plan.centre[1] + 100];
  const garden = [
    [east, south],
    [east, south + 20],
    [east + 20, south + 20],
    [east + 20, south],
  ] as const;
  // the dense middle reaches 190 m: the garden stands in it
  const cleared = clearedGround({ ...plan, footprint: { centre: plan.centre, rays }, gardens: [garden], dense: 190 });
  assert.ok(cleared(plan.centre[0] + 150, plan.centre[1] - 50), 'a yard in the dense middle');
  assert.ok(!cleared(east + 10, south + 10), "the garden's middle");
  assert.ok(!cleared(east + 10, south + 10, 6), 'a crown of 6 m standing wholly in it');
  assert.ok(cleared(east + 10, south + 10, 12), 'a crown of 12 m reaching past it');
  assert.ok(!cleared(plan.centre[0] + 195, plan.centre[1]), 'past the dense middle, inside the wall');
  assert.ok(!cleared(plan.centre[0] + 250, plan.centre[1]), 'past the wall');
  assert.ok(!clearedGround(plan)(plan.centre[0] + 150, plan.centre[1] - 50), 'a plan with no wall keeps it as before');
});
