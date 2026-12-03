import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startLand } from '../rules/landRules.ts';
import { paintOfLayouts } from './groundPaint.ts';
import type { CityPlan } from '../city/plan.ts';
import { clearedGround } from '../city/cityGround.ts';
import { inDense, inRing, townGround } from '../city/townGround.ts';
import { castOf } from '../nature/cast.ts';
import { PLANTED_FLOATS, scatterTile, TILE_M } from '../nature/scatter.ts';

const content = (path: string) => readFile(new URL(`../../../content/${path}`, import.meta.url), 'utf8');
const LAND_WASM = new URL('../../../target/wasm32-unknown-unknown/release/land_wasm.wasm', import.meta.url);

test("Overlook's dense middle as the land's worker plans it: its yards earth, its streets cobbled, its roads flagged", async () => {
  const land = await startLand(
    await readFile(LAND_WASM).catch(() => {
      throw new Error('land_wasm.wasm is not built: run `npm run wasm` first');
    }),
  );
  land.open(await content('world/layout.json'), 'continent-1', await content('world/land/continent-1.json'), true, '');
  const plan = JSON.parse(land.cityPlan() ?? 'null') as CityPlan;
  const ground = townGround(plan);
  assert.ok(ground && ground.dense.radius > 500, 'a dense middle');
  assert.ok(ground.yards.length > 2000, `${ground.yards.length} yards`);
  assert.ok((plan.terraces ?? []).length > 500, `${plan.terraces?.length} terraces`);
  // a window round a building some 300 m north of the landmark, painted as the terrain is
  const near = (point: readonly number[]) => Math.hypot(point[0] - plan.centre[0], point[1] - (plan.centre[1] - 300));
  const house = (plan.pieces ?? []).filter((piece) => piece.building).sort((a, b) => near(a.at) - near(b.at))[0];
  const ways = plan.ways ?? [];
  const paint = paintOfLayouts([], [house.at[0], house.at[1]], 250, [0, 0], { ways, squares: [], ground });
  assert.ok(paint && paint.channels === 4);
  const reach = (x: number, y: number, channel: number) => {
    const [column, row] = [Math.floor((x - paint.west) / paint.texelM), Math.floor((y - paint.north) / paint.texelM)];
    return (paint.texels[(row * paint.width + column) * paint.channels + channel] - 128) / 32;
  };
  assert.ok(reach(house.at[0], house.at[1], 0) > 3, "a building's ground: its yard's earth");
  // the middle of each length of a way within the window and the dense middle
  const middles = (kind: string) =>
    ways
      .filter((way) => way.kind === kind)
      .flatMap((way) =>
        way.points.slice(1).map((to, k) => [(way.points[k][0] + to[0]) / 2, (way.points[k][1] + to[1]) / 2]),
      )
      .filter(
        (point) =>
          Math.max(Math.abs(point[0] - house.at[0]), Math.abs(point[1] - house.at[1])) < 200 && inDense(point, ground),
      );
  const streets = middles('Street');
  assert.ok(streets.length > 10, `${streets.length} street lengths`);
  for (const [x, y] of streets) assert.ok(reach(x, y, 1) > 2, `a street at ${x}, ${y}: cobbles`);
  // the flags' channel is held inverted
  for (const [x, y] of middles('Road')) assert.ok(-reach(x, y, 3) > 3, `a road at ${x}, ${y}: flags`);
});

test("Overlook's wild grows on the open land past its dense middle, inside the wall and out, and in its dense middle only in its gardens", async () => {
  const land = await startLand(await readFile(LAND_WASM));
  land.open(await content('world/layout.json'), 'continent-1', await content('world/land/continent-1.json'), true, '');
  const plan = JSON.parse(land.cityPlan() ?? 'null') as CityPlan;
  const ground = townGround(plan);
  assert.ok(ground);
  const cleared = clearedGround(plan);
  const cast = castOf('temperate-coast');
  // the land marks only its edits' towns (editor/marks.ts), and none stands at Overlook, so its ground is unmarked
  const edits = JSON.parse(await content('world/land/continent-1.json')) as { towns?: unknown[] };
  assert.equal((edits.towns ?? []).length, 0, "Overlook's land marks no town");
  const sample = () => ({ height: 20, slope: 0.05, water: 'dry', mark: 0 }) as const;
  /** The tall plants scattered over a square `half` metres each way round a point, on the city's ground or, `bare`,
   *  on land nothing keeps them off. */
  const plants = (middle: readonly number[], half: number, bare = false) => {
    const sampled = { sample, cleared: bare ? () => false : cleared, snowM: 2300 };
    const found: [number, number][] = [];
    for (let tileY = Math.floor((middle[1] - half) / TILE_M); tileY <= Math.floor((middle[1] + half) / TILE_M); tileY++)
      for (
        let tileX = Math.floor((middle[0] - half) / TILE_M);
        tileX <= Math.floor((middle[0] + half) / TILE_M);
        tileX++
      ) {
        const planted = scatterTile(cast, 'tall', tileX, tileY, sampled);
        for (let start = 0; start < planted.length; start += PLANTED_FLOATS)
          found.push([tileX * TILE_M + planted[start + 1], tileY * TILE_M + planted[start + 2]]);
      }
    return found.filter(([x, y]) => Math.abs(x - middle[0]) <= half && Math.abs(y - middle[1]) <= half);
  };
  // landward (south): the open ground between the dense middle's edge and the wall farthest from any way or house,
  // and a little past the wall
  const wall = Math.max(
    ...(plan.footprint?.rays ?? []).filter((ray) => ray.direction[1] > 0.9).map((ray) => ray.reach),
  );
  // how far a point stands from every way's line and every house's middle
  const lengths = (plan.ways ?? []).flatMap((way) => way.points.slice(1).map((to, k) => [way.points[k], to] as const));
  const houses = (plan.pieces ?? []).filter((piece) => piece.building).map((piece) => piece.at);
  const clearOf = (point: readonly number[]) => {
    let nearest = Infinity;
    for (const [from, to] of lengths) {
      const [spanX, spanY] = [to[0] - from[0], to[1] - from[1]];
      const span = spanX * spanX + spanY * spanY;
      const along =
        span > 0 ? Math.min(1, Math.max(0, ((point[0] - from[0]) * spanX + (point[1] - from[1]) * spanY) / span)) : 0;
      nearest = Math.min(nearest, Math.hypot(point[0] - from[0] - spanX * along, point[1] - from[1] - spanY * along));
    }
    for (const house of houses) nearest = Math.min(nearest, Math.hypot(house[0] - point[0], house[1] - point[1]));
    return nearest;
  };
  const candidates = Array.from({ length: 21 * 21 }, (_unused, k) => [
    plan.centre[0] + ((k % 21) - 10) * 60,
    plan.centre[1] + ground.dense.radius + 60 + Math.floor(k / 21) * ((wall - ground.dense.radius - 120) / 20),
  ]);
  const clearance = candidates.map(clearOf);
  const open = candidates[clearance.indexOf(Math.max(...clearance))];
  for (const spot of [open, [plan.centre[0], plan.centre[1] + wall + 60]]) {
    const [grown, bare] = [plants(spot, 25).length, plants(spot, 25, true).length];
    assert.ok(bare > 0 && grown * 2 > bare, `${grown} wild plants at ${spot.map(Math.round)}, of ${bare} on bare land`);
  }
  // round the dense middle's buildings, no wild plant but in a garden, where bare land would grow many
  const north = [plan.centre[0], plan.centre[1] - 300];
  assert.ok(plants(north, 80, true).filter(([x, y]) => inDense([x, y], ground)).length > 20, 'bare land grows there');
  for (const [x, y] of plants(north, 80).filter(([x, y]) => inDense([x, y], ground)))
    assert.ok(
      ground.gardens.some((garden) => inRing([x, y], garden)),
      `a wild plant at ${x.toFixed(0)}, ${y.toFixed(0)} out of the gardens`,
    );
});
