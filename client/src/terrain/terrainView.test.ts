import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countingGpu } from '../gpuForTests.ts';
import { CLIPMAP_LEVELS, clipmapLevels } from './clipmap.ts';
import { TerrainView } from './terrainView.ts';

test('a view with no ground read yet draws every ring whole, culling none', () => {
  const { gpu } = countingGpu();
  const none = new Float32Array(0);
  const cells = { width: 0, height: 0, cellM: 1000, marks: new Uint8Array(0) };
  const view = new TerrainView(gpu, { ...cells, heights: none, coast: none, across: none, lakes: none });
  const fromEye = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const levels = clipmapLevels(0, 0, 1);
  view.prepare(
    { fromEye, eye: [0, 0, 100], time: 0, rings: levels, far: 5000, pixelAngle: 0.001 },
    { exaggeration: 1, brush: null },
  );
  const drawn: { readonly rings: number; readonly first: number }[] = [];
  const pass = {
    setPipeline: () => undefined,
    setBindGroup: () => undefined,
    draw: (_vertices: number, rings: number, _firstVertex: number, first: number) => drawn.push({ rings, first }),
  };
  view.drawInto(pass as unknown as GPURenderPassEncoder);
  assert.deepEqual(drawn, [{ rings: CLIPMAP_LEVELS, first: 0 }]);
});
