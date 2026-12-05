import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { groundHeight } from '../../islands/isleGround.ts';
import { gridOf } from '../../islands/islePlan.ts';
import { startForestDoors } from '../../rules/forestRules.ts';
import { FRESH_SINK_M, type ShoreField, waterUnder } from '../../water/shore.ts';
import { pondField } from './forestPond.ts';

const doors = startForestDoors(
  new WebAssembly.Module(
    readFileSync(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)),
  ),
);

const HUB = 'underbough';

/** What water the field's drawing holds at a point (`waterUnder`, the GPU's still water mirrored), with no sea. */
const under = (field: ShoreField, x: number, y: number) => waterUnder(field, undefined, { x, y }, 0);

/** The blocks of a few weeks' trips that hold a pond, with their ground. */
const ponds = [2_900, 2_901, 2_902].flatMap((week) =>
  [1, 2, 3, 4, 5, 6, 7].flatMap((depth) => {
    const [tract, heights] = [doors.tract(HUB, week, depth), doors.heights(HUB, week, depth)];
    return tract?.pond && heights ? [{ pond: tract.pond, heights }] : [];
  }),
);

test("a pond's water stands in its bowl at its level, over its bed, and wherever its ground lies under it there", () => {
  assert.ok(ponds.length >= 3, `${ponds.length} ponds`);
  for (const { pond, heights } of ponds) {
    const field = pondField(pond, heights);
    const grid = gridOf(heights);
    const middle = under(field, pond.at[0], pond.at[1]);
    assert.equal(middle?.kind, 'fresh', 'water at its middle');
    assert.ok(Math.abs((middle?.surface ?? NaN) - (pond.level - FRESH_SINK_M)) < 1e-6, 'at its level');
    assert.ok(Math.abs((middle?.bed ?? NaN) - pond.bed) < 0.05, 'over its bed');
    for (let x = -3; x <= 3; x += 0.25)
      for (let y = -3; y <= 3; y += 0.25) {
        const ground = groundHeight(grid, pond.at[0] + x, pond.at[1] + y) ?? NaN;
        const kind = under(field, pond.at[0] + x, pond.at[1] + y)?.kind;
        // Off the waterline by a hand's breadth, where the field's samples and the ground's blend agree.
        if (ground < pond.level - FRESH_SINK_M - 0.1) assert.equal(kind, 'fresh', `wet at [${x}, ${y}]`);
        if (ground > pond.level) assert.equal(kind, 'dry', `dry at [${x}, ${y}]`);
      }
  }
});

test('no water stands past its bowl, though the ground there lie under its level, and none of it is the sea', () => {
  for (const { pond, heights } of ponds) {
    const field = pondField(pond, heights);
    for (let row = 0; row < field.height; row++)
      for (let column = 0; column < field.width; column++) {
        const [x, y] = [field.left + column * field.step, field.top + row * field.step];
        const kind = under(field, x, y)?.kind;
        assert.notEqual(kind, 'sea');
        if (Math.max(Math.abs(x - pond.at[0]), Math.abs(y - pond.at[1])) > 3) assert.notEqual(kind, 'fresh');
      }
  }
  // A bowl in ground that falls away past it, lower than its water: none stands there.
  const columns = 8;
  const cells = Array.from({ length: columns * columns }, (unused, cell): number => (cell % columns === 0 ? 1 : 6));
  for (const cell of [27, 28, 35, 36]) cells[cell] = 4.4;
  const heights = Float64Array.from([-8, -8, 2, columns, columns, ...cells]);
  const field = pondField({ at: [0, 0], level: 5, bed: 4.4, reach: 7.5 }, heights);
  assert.equal(under(field, 0, 0)?.kind, 'fresh');
  assert.equal(under(field, -7, 0)?.kind, 'dry', 'the low ground past it is dry');
});
