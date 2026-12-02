import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fromEyeMatrix, type Shot } from './camera.ts';
import type { NodeLayout } from '../layout/layouts.ts';
import type { BuildingTable, PropTable } from '../models/tables.ts';
import { startLand } from '../rules/landRules.ts';
import { builders } from '../../../server/landForTests.ts';
import { buildCity, type CityData, detailRuns, runs } from '../city/cityBuild.ts';
import { CitySelector, solidsOf } from '../city/citySelect.ts';
import type { CityPlan } from '../city/plan.ts';

const content = (path: string) => readFile(new URL(`../../../content/${path}`, import.meta.url), 'utf8');
const LAND_WASM = new URL('../../../target/wasm32-unknown-unknown/release/land_wasm.wasm', import.meta.url);

/** What Overlook's frame drew from each view when the town blocks stood it: triangles and draw calls, counted as
 *  `frameOf` counts them. */
const BEFORE: Readonly<Record<string, readonly [number, number]>> = {
  'the plaza, looking north': [127_330, 180],
  'the plaza, looking east': [203_664, 293],
  'the plaza, looking south': [361_860, 198],
  'the plaza, looking west': [307_024, 223],
  'above the harbour': [222_044, 21],
};
/** How much more a view may draw than it did. */
const MOST_MORE = 1.25;

/** What a frame of the view draws from `shot`, as `CityView.drawInto` counts it: the plates, the near cells' models
 *  by instance, the solids and their detail, and the masses and hulls, each a draw call. */
function frameOf(data: CityData, shot: Shot): { triangles: number; draws: number } {
  const selector = new CitySelector();
  const eye = [shot.eye[0] - data.origin[0], shot.eye[1] - data.origin[1], shot.eye[2]] as const;
  const seen = selector.select(data, fromEyeMatrix(shot, 16 / 9), eye, null);
  let [triangles, draws] = [data.plates.tops.length / 6, 1];
  const instances = new Map<number, number>();
  for (const cell of seen.view.cells)
    for (const each of data.near.get(cell) ?? []) instances.set(each.model, (instances.get(each.model) ?? 0) + 1);
  for (const [model, count] of instances) {
    const entry = data.models.entries[model];
    if (!entry?.indexCount) continue;
    draws++;
    triangles += (entry.indexCount / 3) * count;
  }
  for (const listed of [runs(seen.view.chunks, solidsOf), detailRuns(seen.view.chunks, eye)])
    for (const run of listed) [draws, triangles] = [draws + 1, triangles + run.count / 3];
  for (const tier of selector.massRuns(seen.view.chunks, eye))
    for (const run of tier) [draws, triangles] = [draws + 1, triangles + run.count * 14];
  return { triangles, draws };
}

test("Overlook's grown town draws within a quarter more than its blocks did, and every building of it and of its villages is a plan the drawer reads", async () => {
  const land = await startLand(
    await readFile(LAND_WASM).catch(() => {
      throw new Error('land_wasm.wasm is not built: run `npm run wasm` first');
    }),
  );
  const [buildings, props] = await Promise.all([content('world/town/plans/plans.json'), content('forged/props.json')]);
  const tables = { buildings: JSON.parse(buildings) as BuildingTable, props: JSON.parse(props) as PropTable };
  const { buildersText } = await builders();
  land.open(
    await content('world/layout.json'),
    'continent-1',
    await content('world/land/continent-1.json'),
    true,
    buildersText,
  );
  const plan = JSON.parse(land.cityPlan() ?? 'null') as CityPlan;
  const data = buildCity(plan, { climate: 'temperate', season: 'summer' }, tables);

  // Every building the town and its villages stand is one of the plan library's, and its model is drawn whole.
  const layouts = JSON.parse(land.layouts()) as NodeLayout[];
  const standing = [
    ...(plan.pieces ?? []).filter((piece) => piece.building),
    ...layouts.flatMap((layout) => layout.buildings),
  ];
  assert.ok(standing.length > 10_000, `${standing.length} buildings`);
  const unread = standing.filter((piece) => !tables.buildings[piece.model]);
  assert.deepEqual([...new Set(unread.map((piece) => piece.model))], [], 'every building a plan');
  // the forged models, not the lamps' posts laid after them
  const drawn = [...data.near.values()].flat().filter((each) => each.model < data.firstFormation);
  assert.equal(drawn.length, plan.pieces?.length, 'every piece of the town stands near its cell');
  assert.ok(
    drawn.every((each) => (data.models.triangles[each.model] ?? 0) > 0),
    'every piece a model with faces',
  );

  const plaza = plan.social.bounds;
  const eye = [(plaza[0] + plaza[2]) / 2, (plaza[1] + plaza[3]) / 2, plan.social.level + 2] as const;
  const look = { pitch: 0.12, fov: 1, near: 0.5, far: 60_000 };
  const shots: Record<string, Shot> = {
    'the plaza, looking north': { eye, yaw: 0, ...look },
    'the plaza, looking east': { eye, yaw: Math.PI / 2, ...look },
    'the plaza, looking south': { eye, yaw: Math.PI, ...look },
    'the plaza, looking west': { eye, yaw: (3 * Math.PI) / 2, ...look },
    'above the harbour': { eye: [plan.centre[0], plan.centre[1] + 1500, 900], yaw: 0, ...look, pitch: 0.6 },
  };
  for (const [view, shot] of Object.entries(shots)) {
    const { triangles, draws } = frameOf(data, shot);
    const [triangleCap, drawCap] = (BEFORE[view] ?? [0, 0]).map((before) => before * MOST_MORE);
    assert.ok(triangles <= triangleCap && draws <= drawCap, `${view}: ${triangles} triangles, ${draws} draws`);
  }
});
