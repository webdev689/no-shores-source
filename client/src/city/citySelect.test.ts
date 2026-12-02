import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Chunk } from './cityBuild.ts';
import { CitySelector } from './citySelect.ts';
import { MODEL_SHADER } from './cityShaders.ts';
import { NEAR_M } from './tiers.ts';

/** A camera looking east along the ground, its depth reversed, as the game's: for points measured from the eye. */
function lookingEast(): Float32Array {
  const [near, far, focal, aspect] = [0.25, 60_000, 1 / Math.tan(Math.PI / 6), 16 / 9];
  const [forward, right, up] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const [depthScale, depthOffset] = [near / (far - near), (near * far) / (far - near)];
  const rows = [
    [...right.map((value) => (value * focal) / aspect), 0],
    [...up.map((value) => value * focal), 0],
    [...forward.map((value) => -value * depthScale), depthOffset],
    [...forward, 0],
  ];
  return Float32Array.from({ length: 16 }, (unused, index) => rows[index % 4]?.[Math.floor(index / 4)] ?? 0);
}

/** One cell `east` metres east of the eye, its chunk's box round it. */
function oneCell(east: number) {
  const range = { first: 0, count: 0 };
  const chunk: Chunk = {
    index: 0,
    low: [east - 60, -60, -5],
    high: [east + 60, 60, 40],
    middlesLow: [east, 0, 0],
    middlesHigh: [east, 0, 0],
    cells: [0],
    masses: { first: 0, count: 6 },
    hulls: { first: 0, count: 6 },
    solids: range,
    detail: range,
  };
  return { cells: Float32Array.of(east, 0, 0, 1), chunks: [chunk] } as unknown as Parameters<CitySelector['select']>[0];
}

test("a city drawn at twice the tiers' distances stands its pieces whole twice as far, its masses only past that", () => {
  const data = oneCell(NEAR_M * 1.5);
  const eye = [0, 0, 0];
  const port = new CitySelector();
  const layouts = new CitySelector(2);
  assert.deepEqual(port.select(data, lookingEast(), eye, null).view.cells, [], 'a port city: past its whole tier');
  assert.deepEqual(layouts.select(data, lookingEast(), eye, null).view.cells, [0], 'the layouts: still whole');
  const [portMasses] = port.massRuns(data.chunks, [0, 0, 0]);
  const [layoutMasses] = layouts.massRuns(data.chunks, [0, 0, 0]);
  assert.equal(portMasses.length, 1, "a port city's building is its masses there");
  assert.equal(layoutMasses.length, 0, "the layouts' is whole");
  assert.deepEqual(new CitySelector(2).select(oneCell(NEAR_M * 2.1), lookingEast(), eye, null).view.cells, []);
});

test("the city's shader fades its tiers by the same scale, a view that writes none at the port city's", () => {
  assert.match(MODEL_SHADER, /\/ select\(1\.0, view\.night\.z, view\.night\.z > 0\.0\)/);
});
