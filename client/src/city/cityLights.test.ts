import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startLand } from '../rules/landRules.ts';
import { glowLights } from './cityLights.ts';
import { loadModules, moduleHeight, moduleNumber, moduleShape, OPEN_MODULE_FLAMES } from './modules.ts';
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

test("a brazier's, a hoop's and a camp's coals burn a fire on them that casts its own light", () => {
  const brazier = solid('glow', [0, 0, 1.6], [1.1, 0.35, 0.7], column);
  const camp = solid('glow', [10, 0, 0], [0.4, 0.4, 0.35], { shape: 'pyramid', top: 0.2 });
  const tower = solid('glow', [20, 0, 5], [1.2, 1.2, 1.4]);
  const { lamps, fires } = glowLights(plan([], [camp, tower], [brazier]));
  assert.equal(lamps.length, 0);
  assert.equal(fires.length, 3);
  assert.ok(fires.every((fire) => fire.casts && fire.sizeM >= 0.5 && fire.sizeM <= 4));
  assert.ok(Math.abs((fires[1]?.at[2] ?? 0) - (5 + 1.4 * 0.8)) < 1e-9, 'on its coals');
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

test("a lamp post's lantern shows no flame; a sconce's and a wall brazier's open flames burn the game's fire", () => {
  const module = (name: string, place: [number, number, number]) =>
    solid('glow', place, [1, 1, moduleHeight(moduleNumber(name))], {
      shape: 'module',
      module: moduleNumber(name),
      group: 0,
    });
  const lights = (name: string) => glowLights(plan([], [module(name, [0, 0, 0])], []));
  assert.deepEqual(lights('lamp-post').fires, [], 'an enclosed light');
  for (const name of OPEN_MODULE_FLAMES.keys()) {
    const { fires, lamps } = lights(name);
    assert.equal(fires.length, 1, name);
    assert.equal(fires[0]?.seed, lamps[0]?.seed);
    assert.equal(lamps[0]?.motion, 'fire');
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
  const townText = await content('world/town/index.json');
  const layout = await content('world/layout.json');
  land.open(layout, continent, await content(`world/land/${continent}.json`), true, townText, '');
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
  assert.deepEqual([lights.length, sum], [13754, 19_859_280_938_087]);
});

test("an open flame's glowing shape is not drawn, as its drawn fire burns there; a lantern's glass and the rest are", async (context) => {
  // One triangle for every module's every group, as the published meshes stand in for here.
  const triangle = new ArrayBuffer(8 + 3 * 16 + 12);
  const view = new DataView(triangle);
  view.setUint32(0, 3, true);
  view.setUint32(4, 1, true);
  [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 1],
  ].forEach((point, vertex) =>
    point.forEach((value, axis) => view.setFloat32(8 + vertex * 16 + axis * 4, value, true)),
  );
  [0, 1, 2].forEach((index, corner) => view.setUint32(8 + 48 + corner * 4, index, true));
  context.mock.method(globalThis, 'fetch', async () => new Response(triangle.slice(0)));
  await loadModules(0);
  const faces = (name: string, material: Solid['material'], group: number) =>
    solidFaces(solid(material, [0, 0, 0], [1, 1, 1], { shape: 'module', module: moduleNumber(name), group }), {
      layer: 0,
      width: 64,
      height: 64,
    }).length;
  const glowOf = (name: string) => moduleShape(moduleNumber(name)).materials.indexOf('glow');
  assert.deepEqual(
    [...OPEN_MODULE_FLAMES.keys()].map((name) => [name, faces(name, 'glow', glowOf(name))]),
    [...OPEN_MODULE_FLAMES.keys()].map((name) => [name, 0]),
    'their flames',
  );
  assert.deepEqual([faces('sconce', 'iron', 1), faces('wall-brazier', 'iron', 1)], [1, 1], 'their ironwork');
  assert.equal(faces('lamp-post', 'glow', 2), 1, "a lamp post's glass");
});
