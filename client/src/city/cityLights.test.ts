import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startLand } from '../rules/landRules.ts';
import { glowLights } from './cityLights.ts';
import { MODEL_SHADER } from './cityShaders.ts';
import { loadModules, moduleHeight, moduleNumber, moduleShape } from './modules.ts';
import { COLOUR_LAYERS, PANE_LAYER, PICTURE_LAYERS } from './pictures.ts';
import type { CityPlan, Solid, SolidShape } from './plan.ts';
import { solidFaces } from './solidMesh.ts';

const solid = (
  material: Solid['material'],
  middle: [number, number, number],
  size: [number, number, number],
  shape: SolidShape = { shape: 'block' },
): Solid => ({
  ...shape,
  at: middle,
  size,
  turn: 0,
  lean: 0,
  roll: 0,
  material,
});

const plan = (landmark: Solid[], works: Solid[], social: Solid[]): CityPlan => ({
  id: 'made',
  name: 'Made',
  motif: 'beacon',
  centre: [0, 0],
  grid: { west: 0, north: 0 },
  cells: [],
  gates: [],
  harbour: null,
  landmark,
  works,
  social: { bounds: [0, 0, 1, 1], level: 0, ring: [], spawns: [], solids: social },
  pads: [],
});

const column = { shape: 'column', sides: 12, top: 1 } as const;

test('a lantern shows no flame, its glass glowing, its light at the lantern', () => {
  const { lamps, fires } = glowLights(
    plan([solid('stone', [0, 0, 0], [5, 5, 5])], [], [solid('glow', [5, 6, 2], [0.5, 0.5, 0.6])]),
  );
  assert.equal(lamps.length, 1);
  assert.equal(fires.length, 0);
  const lamp = lamps[0];
  assert.deepEqual(lamp?.at, [5, 6, 2.3]);
  assert.equal(lamp?.motion, 'lantern');
  assert.ok((lamp?.reachM ?? 0) >= 9 && (lamp?.reachM ?? 0) < 12, `a lantern reaches ${lamp?.reachM} m`);
});

test("a brazier's, a hoop's and a camp's coals are not drawn: the game's fire fills their bowl, casting its own light", () => {
  const brazier = solid('glow', [0, 0, 1.6], [1.1, 0.35, 0.7], column);
  const camp = solid('glow', [10, 0, 0], [0.4, 0.4, 0.35], { shape: 'pyramid', top: 0.2 });
  const tower = solid('glow', [20, 0, 5], [1.2, 1.2, 1.4]);
  const glass = solid('glow', [30, 0, 5], [0.5, 0.5, 0.6]);
  const { lamps, fires } = glowLights(plan([], [camp, tower], [brazier]));
  assert.equal(lamps.length, 0);
  assert.equal(fires.length, 3);
  assert.ok(fires.every((fire) => fire.casts && fire.sizeM >= 0.5 && fire.sizeM <= 4));
  // The plaza's brazier: its fire stands at its coals' foot and burns as high as it did on them.
  const inBowl = fires[2];
  assert.equal(inBowl?.at[2], 1.6, "at the coals' foot, down in the bowl");
  assert.ok(
    Math.abs((inBowl?.at[2] ?? 0) + (inBowl?.sizeM ?? 0) - (1.6 + 0.7 * 0.8 + 1.1 * 1.2)) < 1e-9,
    'its top as before',
  );
  const surface = { width: 1, height: 1 } as Parameters<typeof solidFaces>[1];
  for (const coals of [brazier, camp, tower])
    assert.equal(solidFaces(coals, surface).length, 0, 'the coals are not drawn');
  assert.ok(solidFaces(glass, surface).length > 0, "a lantern's glass still is");
});

test("a window's pane, a glow thin as glass, burns no fire and lights no lamp: dark glass by day, lit at night", () => {
  // As wide as a brazier's coals, but 7.5 cm thick: Underbough's houses' windows.
  const pane = solid('glow', [0, 0, 1], [1, 0.075, 1.2]);
  const turned = { ...solid('glow', [10, 0, 1], [0.075, 0.9, 1.05]), turn: Math.PI / 2 };
  assert.deepEqual(glowLights(plan([], [pane, turned], [])), { lamps: [], fires: [] });
  const surface = { width: 1, height: 1 } as Parameters<typeof solidFaces>[1];
  assert.ok(solidFaces(pane, surface).length > 0, 'its glass is drawn');
  // its own plain colour, glass the shader lights as the lamps come on
  assert.ok(PANE_LAYER >= PICTURE_LAYERS && !Object.values(COLOUR_LAYERS).includes(PANE_LAYER as never));
  assert.match(
    MODEL_SHADER,
    /if layer == PANE \{\s+return mix\(shown, WINDOW_LIGHT, lamps_lit\(sky_state\.sun\.w\)\);/,
  );
});

test("the Beacon's fire burns round the foot of its glass, its light one great lamp; a sunstone breathes", () => {
  const beacon = solid('glow', [100, 200, 40], [22, 22, 24], column);
  const sunstone = solid('glow', [0, 0, 0], [0.4, 0.34, 0.3], { shape: 'dome', sides: 6 });
  const lighthouse = solid('glow', [50, 0, 20], [3, 3, 2.6], column);
  const { lamps, fires } = glowLights(plan([beacon], [sunstone, lighthouse], []));
  assert.equal(fires.length, 8);
  assert.ok(fires.every((fire) => fire.along && !fire.casts && fire.at[2] === 40));
  assert.equal(new Set(fires.map((fire) => fire.seed)).size, 8, 'its sides not in step');
  assert.deepEqual(lamps[0]?.at, [100, 200, 52]);
  assert.ok((lamps[0]?.reachM ?? 0) > 40 && (lamps[0]?.reachM ?? 0) <= 60);
  assert.equal(lamps[0]?.seed, fires[0]?.seed);
  assert.deepEqual(
    lamps.slice(1).map((lamp) => lamp.motion),
    ['stone', 'lantern'],
  );
});

test('a city with no glowing solid lights nothing', () => {
  assert.deepEqual(glowLights(plan([solid('stone', [0, 0, 0], [5, 5, 5])], [], [])), { lamps: [], fires: [] });
});

const moduleSolid = (name: string, place: [number, number, number], material: Solid['material'] = 'glow') =>
  solid(material, place, [1, 1, moduleHeight(moduleNumber(name))], {
    shape: 'module',
    module: moduleNumber(name),
    group: moduleShape(moduleNumber(name)).materials.indexOf(material),
  });

test('a module whose meshes have not come lights a lantern at its middle and burns no fire yet', () => {
  for (const name of ['lamp-post', 'sconce', 'war-table']) {
    const { fires, lamps } = glowLights(plan([], [moduleSolid(name, [0, 0, 0])], []));
    assert.deepEqual([fires.length, lamps.length], [0, 1], name);
  }
});

const content = (path: string) => readFile(new URL(`../../../content/${path}`, import.meta.url), 'utf8');
const LAND_WASM = new URL('../../../target/wasm32-unknown-unknown/release/land_wasm.wasm', import.meta.url);

/** A continent's city plan as the land's worker plans it, from the repository's files. */
async function planOf(continent: string): Promise<CityPlan> {
  const land = await startLand(
    await readFile(LAND_WASM).catch(() => {
      throw new Error('land_wasm.wasm is not built: run `npm run wasm` first');
    }),
  );
  const layout = await content('world/layout.json');
  land.open(layout, continent, await content(`world/land/${continent}.json`), true, '');
  return JSON.parse(land.cityPlan() ?? 'null') as CityPlan;
}

test("Overlook's lights stand in WebAssembly where the city crate places them natively", async () => {
  const plan = await planOf('continent-1');
  const lights = plan.lights ?? [];
  // the city crate's lights_tests.rs `digest`: each light's place to the centimetre, weighted by axis
  const sum = lights.reduce(
    (total, { at }) => total + Math.round(at[0] * 100) * 3 + Math.round(at[1] * 100) * 5 + Math.round(at[2] * 100) * 7,
    0,
  );
  assert.deepEqual([lights.length, sum], [10795, 15_586_330_534_520]);
});

/** A mesh file (modules.ts `readModuleMesh`) of `points` (x, y, z) and the triangles through them. */
function meshFile(points: readonly (readonly number[])[], triangles: readonly number[]): ArrayBuffer {
  const bytes = new ArrayBuffer(8 + points.length * 16 + triangles.length * 4);
  const view = new DataView(bytes);
  view.setUint32(0, points.length, true);
  view.setUint32(4, triangles.length / 3, true);
  points.forEach((point, corner) =>
    point.forEach((value, axis) => view.setFloat32(8 + corner * 16 + axis * 4, value, true)),
  );
  triangles.forEach((index, k) => view.setUint32(8 + points.length * 16 + k * 4, index, true));
  return bytes;
}

/** A square-based point, as a candle's flame: four sides and a foot, six triangles, from its first corner `first`. */
const flamePoint = (x: number, first: number) => ({
  points: [
    [x - 0.02, -0.02, 1],
    [x + 0.02, -0.02, 1],
    [x + 0.02, 0.02, 1],
    [x - 0.02, 0.02, 1],
    [x, 0, 1.07],
  ],
  triangles: [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 0, 1, 2, 0, 2, 3].map((corner) => corner + first),
});

/** A box, as a lantern's glass: twelve triangles, from its first corner `first`. */
const glassBox = (first: number) => ({
  points: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? 2.2 : 2, k & 2 ? 0.1 : -0.1, k & 4 ? 1.26 : 1]),
  triangles: [
    0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 3, 7, 1, 7, 5,
  ].map((corner) => corner + first),
});

test("each candle's flame burns the game's fire in place of its glowing shape, lit by one lamp; a lantern's glass stays, a lantern's light", async (context) => {
  // Every module's every group stands in as two candles' flames a metre apart and a lantern's glass.
  const parts = [flamePoint(0, 0), flamePoint(1, 5), glassBox(10)];
  const mesh = meshFile(
    parts.flatMap((part) => part.points),
    parts.flatMap((part) => part.triangles),
  );
  context.mock.method(globalThis, 'fetch', async () => new Response(mesh.slice(0)));
  await loadModules(0);
  const surface = { layer: 0, width: 64, height: 64 };
  const faces = (name: string, material: Solid['material']) =>
    solidFaces(moduleSolid(name, [0, 0, 0], material), surface).length;
  assert.equal(faces('war-table', 'glow'), 12, "the lantern's glass alone of its glow");
  assert.equal(faces('wall-brazier', 'iron'), 2 * 6 + 12, 'its ironwork whole');
  const { fires, lamps } = glowLights(plan([], [moduleSolid('war-table', [10, 0, 0])], []));
  assert.deepEqual(
    fires.map((fire) => [fire.at.map((part) => Math.round(part * 1000) / 1000), Math.round(fire.sizeM * 1000) / 1000]),
    [
      [[10, 0, 1], 0.07],
      [[11, 0, 1], 0.07],
    ],
  );
  assert.ok(fires.every((fire) => !fire.casts));
  const [candles, glass] = [...lamps].sort((one, other) => one.at[0] - other.at[0]);
  assert.equal(lamps.length, 2, "a row of candles is one light, the lantern's glass by them another");
  assert.deepEqual([candles?.motion, glass?.motion], ['fire', 'lantern'], 'an enclosed light flickers as a lantern');
  assert.ok(Math.abs((candles?.at[0] ?? NaN) - 10.5) < 1e-6, "the candles' light at their middle");
  assert.ok(
    fires.some((fire) => fire.seed === candles?.seed),
    'flickering with a flame of it',
  );
});
