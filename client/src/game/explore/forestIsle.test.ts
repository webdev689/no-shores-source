import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Point2 } from '../../islands/islePlan.ts';
import { type ForestTract, startForestDoors } from '../../rules/forestRules.ts';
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

test("a tract's meadow grows off its trail, out from under a cave's roof and clear of the arrival, the same each time", () => {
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
      for (const { at, reach } of tract.bare)
        assert.ok(Math.hypot(x - at[0], y - at[1]) >= reach, `${tract.stop.kind}: [${x}, ${y}] grows under a roof`);
    }
    assert.deepEqual(forestMeadow(tract, heights), meadow);
  }
});

test('a tract shows as an island of its own: its modules and meadow, its blocks and its arrival', () => {
  const ids = new Set<number>();
  for (const { tract, heights } of tracts) {
    const isle = tractIsle(tract, heights, [5, 7]);
    ids.add(isle.id);
    assert.ok(isle.id < 0, "none of the sea's islands' ids");
    assert.deepEqual(isle.at, [5, 7]);
    assert.equal(isle.plan.placements.length, tract.placements.length + forestMeadow(tract, heights).length);
    assert.equal(isle.plan.blocks, tract.blocks);
    assert.deepEqual(isle.plan.spawns, [tract.sites.arrive]);
    assert.ok(isle.ground, "its floor wears a grove's leaf litter");
  }
  assert.equal(ids.size, tracts.length, 'each depth its own island');
});
