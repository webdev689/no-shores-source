import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { FarStorms, GRID_CELL_M, GRID_CELLS, MAP_REACH_M, TOWERS_MOST, stormsNear, stormsOf } from './farStorms.ts';
import { startSkyLaw } from './skyLaw.ts';
import { AFTERNOON, skyNumbers } from './skyUniform.ts';
import { worldSeconds } from './worldClock.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/land_wasm.wasm', import.meta.url);
/** A moment of 2026 and a point of the open sea a storm stands over then (crates/room/src/sea_storms_tests.rs). */
const MOMENT_S = worldSeconds(1_790_000_123.25 * 1000);
const STORM = [2_263_040.125, 1_638_400.75] as const;

test('a patch of the grid past the threshold is one storm, its middle weighted to its heart', () => {
  const cells = new Float64Array(GRID_CELLS * GRID_CELLS);
  for (const [column, row, storm] of [
    [4, 4, 0.9],
    [5, 4, 0.6],
    [4, 5, 0.6],
    [20, 20, 0.7],
  ] as const)
    cells[row * GRID_CELLS + column] = storm;
  const storms = stormsOf(cells, [0, 0], 0.5);
  assert.equal(storms.length, 2);
  const [first] = storms;
  assert.equal(first?.cells, 3);
  assert.equal(first?.peak, 0.9);
  assert.ok((first?.x ?? 0) > 4 * GRID_CELL_M && (first?.x ?? 0) < 5 * GRID_CELL_M, 'nearer its heart');
});

test('the far storm is sampled where the rules’ field runs high, drawn as a tower, and shaded on the map', async () => {
  const law = await startSkyLaw(await readFile(MODULE));
  const eye = [STORM[0] - 14_000, STORM[1]] as const;
  const far = new FarStorms();
  far.sample(law, eye, MOMENT_S);
  const towers = far.towers(eye, MOMENT_S, [], () => 0);
  const tower = towers.find((each) => Math.hypot(each.east - 14_000, each.south) < 6_000);
  assert.ok(tower, `a tower stands where the storm is: ${JSON.stringify(towers)}`);
  assert.ok(tower.strength > 0.8 && tower.radiusM >= GRID_CELL_M / 2, JSON.stringify(tower));
  // Each cell of the grid is the rules' own storm.
  const grid = law.seaStorms(STORM[0] - 1_000, STORM[1] - 1_000, 2_000, 1, 1, MOMENT_S);
  assert.ok(grid && (grid.cells[0] ?? 0) > grid.threshold);
  const shaded = stormsNear(far.grid, eye);
  assert.ok(shaded.some((storm) => Math.hypot(storm.at[0] - STORM[0], storm.at[1] - STORM[1]) < 6_000));
  assert.ok(
    shaded.every((storm) => Math.hypot(storm.at[0] - eye[0], storm.at[1] - eye[1]) - storm.radiusM <= MAP_REACH_M),
  );
  // Written for the sky's shader: the count, then its middle from the eye, radius and strength.
  const numbers = skyNumbers({ ...AFTERNOON, towers }, []);
  const row = numbers.length - (1 + TOWERS_MOST * 2) * 4;
  assert.equal(numbers[row], towers.length);
  assert.equal(numbers[row + 4], Math.fround(towers[0]?.east ?? 0));
});

test('a storm drifts from where it stood to where it stands over the seconds between samples', () => {
  const lawWith = (column: number) => ({ seaStorms: () => ({ threshold: 0.5, cells: cellsWith(column) }) });
  const far = new FarStorms();
  far.sample(lawWith(10), [0, 0], 100);
  far.sample(lawWith(11), [0, 0], 103);
  const [half] = far.now(104.5);
  const [whole] = far.now(106);
  assert.ok(half && whole && half.x < whole.x && half.x > whole.x - GRID_CELL_M, `${half?.x} ${whole?.x}`);
});

/** A grid holding one storm cell at column `column` of its middle row. */
function cellsWith(column: number): Float64Array {
  const cells = new Float64Array(GRID_CELLS * GRID_CELLS);
  cells[(GRID_CELLS / 2) * GRID_CELLS + column] = 0.9;
  return cells;
}
