import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readForestTract, startForestDoors } from './forestRules.ts';

const built = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const doors = (() => {
  try {
    return startForestDoors(new WebAssembly.Module(readFileSync(built)));
  } catch {
    throw new Error('room_wasm.wasm is not built with the forest: run `npm run wasm` first');
  }
})();

const REGION = 'The Beacon Shore';
const WEEK = 2_900;

test('a tract of the forest reads whole, its ground a grid holding where a body arrives', () => {
  const tract = doors.tract(REGION, WEEK, 1);
  assert.ok(tract);
  assert.equal(tract.stop.depth, 1);
  assert.equal(tract.climate, 'temperate-coast');
  assert.ok(tract.placements.length > 500);
  assert.equal(tract.ring.length, 4);
  const heights = doors.heights(REGION, WEEK, 1);
  assert.ok(heights);
  const [west = NaN, north = NaN, cell = NaN, columns = NaN, rows = NaN] = heights;
  const [x, y] = tract.sites.arrive;
  assert.ok(x > west && x < west + cell * columns && y > north && y < north + cell * rows);
});

test('the next depth stands another tract, and a region with none answers nothing', () => {
  const [first, second] = [doors.tract(REGION, WEEK, 1), doors.tract(REGION, WEEK, 2)];
  assert.notEqual(first?.stop.kind, second?.stop.kind);
  assert.equal(doors.tract('Nowhere', WEEK, 1), null);
  assert.equal(doors.heights('Nowhere', WEEK, 1), null);
});

test('a tract that is not one is refused', () => {
  assert.throws(() => readForestTract('{"stop":{}}'), /the forest's/);
  assert.equal(readForestTract(''), null);
});
