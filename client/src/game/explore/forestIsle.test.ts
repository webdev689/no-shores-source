import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groundHeight } from '../../islands/isleGround.ts';
import { roleOf } from '../../islands/isleModules.ts';
import { gridOf, type Point2 } from '../../islands/islePlan.ts';
import { type ForestTract, startForestDoors } from '../../rules/forestRules.ts';
import { isleNodeLook } from '../skills/nodeShapes.ts';
import { forestMeadow, tractIsle } from './forestIsle.ts';

const doors = startForestDoors(
  new WebAssembly.Module(
    readFileSync(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)),
  ),
);

const [HUB, WEEK] = ['underbough', 2_900];

/** Every tract of a round of the trip, with its heights. */
const tracts = [1, 2, 3, 4, 5, 6, 7].map((depth) => {
  const [tract, heights] = [doors.tract(HUB, WEEK, depth), doors.heights(HUB, WEEK, depth)];
  assert.ok(tract && heights);
  return { tract, heights };
});

/** How far a point lies from a tract's trail, metres. */
function offTrail({ trail }: ForestTract, [x, y]: Point2): number {
  return Math.min(
    ...trail.slice(1).map(([toX, toY], turn) => {
      const [fromX, fromY] = trail[turn] ?? [toX, toY];
      const [east, south] = [toX - fromX, toY - fromY];
      const share = Math.min(1, Math.max(0, ((x - fromX) * east + (y - fromY) * south) / (east ** 2 + south ** 2)));
      return Math.hypot(x - fromX - east * share, y - fromY - south * share);
    }),
  );
}

/** How far the ground rises over the 2 m across a point, the steeper way: east to west or north to south. */
function rise(heights: Float64Array, [x, y]: Point2): number {
  const grid = gridOf(heights);
  const height = (east: number, south: number) => groundHeight(grid, x + east, y + south) ?? NaN;
  return Math.max(Math.abs(height(1, 0) - height(-1, 0)), Math.abs(height(0, 1) - height(0, -1)));
}

/** The islands' mesh over a grid at (x, y): a vertex at each cell's middle, each square split from its north-east
 *  corner to its south-west (`groundMesh`). */
function meshHeight(grid: ReturnType<typeof gridOf>, x: number, y: number): number {
  const [along, onward] = [(x - grid.west) / grid.cell - 0.5, (y - grid.north) / grid.cell - 0.5];
  const [column, row] = [Math.floor(along), Math.floor(onward)];
  const [east, south] = [along - column, onward - row];
  const cellAt = (across: number, down: number) => grid.heights[(row + down) * grid.columns + column + across] ?? NaN;
  // Over the north-west triangle (east + south < 1), else the south-east one.
  return east + south < 1
    ? cellAt(0, 0) + (cellAt(1, 0) - cellAt(0, 0)) * east + (cellAt(0, 1) - cellAt(0, 0)) * south
    : cellAt(1, 1) + (cellAt(0, 1) - cellAt(1, 1)) * (1 - east) + (cellAt(1, 0) - cellAt(1, 1)) * (1 - south);
}

test("a tract's meadow grows off its trail and its banks' rock, out from under a cave's roof and clear of the arrival, the same each time", () => {
  assert.ok(
    tracts.some(({ tract }) => tract.bare.length > 0),
    "a cave's roof bares the ground under it",
  );
  for (const { tract, heights } of tracts) {
    const meadow = forestMeadow(tract, heights);
    assert.ok(meadow.length > 1_000, `${tract.stop.kind}: its floor grows`);
    for (const [, x, y] of meadow) {
      assert.ok(offTrail(tract, [x, y]) > tract.trailHalf, `${tract.stop.kind}: [${x}, ${y}] grows on the trail`);
      assert.ok(Math.hypot(x - tract.sites.arrive[0], y - tract.sites.arrive[1]) >= 3, 'clear of the arrival');
      assert.ok(rise(heights, [x, y]) < 1.1, `${tract.stop.kind}: [${x}, ${y}] grows on a bank's rock`);
      for (const { at, reach } of tract.bare)
        assert.ok(Math.hypot(x - at[0], y - at[1]) >= reach, `${tract.stop.kind}: [${x}, ${y}] grows under a roof`);
    }
    assert.deepEqual(forestMeadow(tract, heights), meadow);
  }
});

test("a tract shows as an island of its own: its modules, its dungeon's door and meadow, their blocks and its arrival", () => {
  const ids = new Set<number>();
  for (const { tract, heights } of tracts) {
    const isle = tractIsle(tract, heights, [5, 7]);
    ids.add(isle.id);
    assert.ok(isle.id < 0, "none of the sea's islands' ids");
    assert.deepEqual(isle.at, [5, 7]);
    const door = tract.door?.module ? 1 : 0;
    assert.equal(isle.plan.placements.length, tract.placements.length + door + forestMeadow(tract, heights).length);
    assert.deepEqual(isle.plan.blocks, [...tract.blocks, ...(tract.door?.blocks ?? [])], "its dungeon's door's too");
    assert.deepEqual(isle.plan.spawns, [tract.sites.arrive]);
    assert.ok(isle.ground, "its floor wears a grove's leaf litter");
  }
  assert.equal(ids.size, tracts.length, 'each depth its own island');
});

test("a tract's island lists its nodes, each one of its trees or ferns, worked as the tree or fern it is", () => {
  for (const { tract, heights } of tracts) {
    const isle = tractIsle(tract, heights, [5, 7]);
    assert.deepEqual(isle.plan.nodes, tract.nodes, `${tract.stop.kind}: in the room's order`);
    tract.nodes.forEach(([placement, growth], node) => {
      const look = isleNodeLook(isle, node);
      assert.equal(look?.skill, growth === 0 ? 'forestry' : 'gathering', `${tract.stop.kind}: node ${node}`);
      const [module = NaN, x = NaN, y = NaN] = tract.placements[placement] ?? [];
      assert.equal(roleOf(module), growth === 0 ? 'tree' : 'shrub', `${tract.stop.kind}: the piece it says it is`);
      const shape = look?.shape;
      const foot = shape?.kind === 'tree' ? shape.foot : shape?.kind === 'patch' ? shape.plants[0] : undefined;
      assert.ok(
        foot && Math.hypot(foot[0] - x - 5, foot[1] - y - 7) < 3,
        `${tract.stop.kind}: node ${node} at its piece`,
      );
    });
  }
});

test("a block's meadow grows out of its pond, and its ground is drawn at half its cells, a quarter as far off the room's", () => {
  assert.ok(tracts.some(({ tract }) => tract.pond));
  for (const { tract, heights } of tracts) {
    const { pond } = tract;
    const shown = gridOf(tractIsle(tract, heights).heights);
    assert.equal(shown.cell, pond ? 1 : 2, `${tract.stop.kind}: drawn finer only with a pond`);
    if (!pond) continue;
    for (const [, x, y] of forestMeadow(tract, heights))
      assert.ok(Math.hypot(x - pond.at[0], y - pond.at[1]) >= pond.reach, `[${x}, ${y}] grows in the pond`);
    // The room's blend at every point, and the mesh drawn on it a quarter as far off as one at the room's own cells.
    const room = gridOf(heights);
    let [fine, coarse] = [0, 0];
    for (let x = -4; x <= 4; x += 0.25)
      for (let y = -4; y <= 4; y += 0.25) {
        const [east, south] = [pond.at[0] + x, pond.at[1] + y];
        const blended = groundHeight(room, east, south) ?? NaN;
        assert.ok(Math.abs((groundHeight(shown, east, south) ?? NaN) - blended) < 1e-9, `[${x}, ${y}]`);
        fine = Math.max(fine, Math.abs(meshHeight(shown, east, south) - blended));
        coarse = Math.max(coarse, Math.abs(meshHeight(room, east, south) - blended));
      }
    assert.ok(fine <= coarse / 4 + 1e-9 && fine < 0.1, `${fine} m off where the room's cells would be ${coarse} m`);
  }
});
