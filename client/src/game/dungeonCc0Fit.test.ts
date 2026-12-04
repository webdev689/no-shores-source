// A pick is fitted so every point of it lies in its box before `cc0Point`'s clamp, which only takes off rounding: a fit
// scaled past its box would be squashed flat by the clamp, unseen by every test that reads its points through it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cc0Fit, cc0Ways, type Point } from './dungeonCc0.ts';
import type { Box } from './dungeonLayout.ts';
import type { ModuleMesh } from './dungeonModules.ts';

/** A point of the block from `low` to `high`: each axis's low or high end by `corner`'s bits. */
const cornerOf = (low: Point, high: Point, corner: number): Point => [
  corner & 1 ? high[0] : low[0],
  corner & 2 ? high[1] : low[1],
  corner & 4 ? high[2] : low[2],
];

/** A module whose bounds are the block from `low` to `high`, in its own metres. */
function blockModule(low: Point, high: Point): ModuleMesh {
  const positions = new Float32Array([0, 1, 2, 3, 4, 5, 6, 7].flatMap((corner) => cornerOf(low, high, corner)));
  return {
    name: 'cc0.block',
    positions,
    normals: new Float32Array(24),
    uvs: new Float32Array(16),
    parts: new Uint8Array(8),
    indices: new Uint32Array([0, 1, 2]),
    bounds: [low[0], low[1], low[2], high[0], high[1], high[2]],
  };
}

test('a pick is scaled whole into its box, every point in it before the clamp, filling it the way it is tightest', () => {
  const box: Box = [10, 20, 13, 21, 0, 2.5];
  const [low, high] = [
    [lowOf(box, 0), lowOf(box, 1), lowOf(box, 2)],
    [highOf(box, 0), highOf(box, 1), highOf(box, 2)],
  ];
  const blocks: readonly (readonly [Point, Point])[] = [
    [
      [-0.5, -0.2, 0],
      [0.5, 0.2, 1.4],
    ],
    [
      [-2, -3, -1],
      [4, 1, 9],
    ],
    [
      [0, 0, 0],
      [0.1, 6, 0.3],
    ],
  ];
  const facings: readonly Point[] = [
    [0, -1, 0],
    [1, 0, 0],
    [0, 1, 0],
    [-1, 0, 0],
  ];
  for (const [from, to] of blocks)
    for (const facing of facings) {
      const piece = cc0Fit(blockModule(from, to), box, cc0Ways(facing));
      const lengths = piece.axes.map((axis) => Math.hypot(...axis));
      assert.ok(
        lengths.every((length) => Math.abs(length - lengths[0]!) < 1e-9),
        'scaled whole',
      );
      const points = [0, 1, 2, 3, 4, 5, 6, 7].map((corner) => {
        const [x, y, z] = cornerOf(from, to, corner);
        const [alongX, alongY, alongZ] = piece.axes;
        return [0, 1, 2].map((axis) => piece.origin[axis]! + alongX[axis]! * x + alongY[axis]! * y + alongZ[axis]! * z);
      });
      for (const point of points)
        point.forEach((value, axis) =>
          assert.ok(value > low[axis]! - 1e-9 && value < high[axis]! + 1e-9, `${String(point)} in ${String(box)}`),
        );
      const fills = [0, 1, 2].some((axis) => {
        const reach = points.map((point) => point[axis]!);
        return Math.max(...reach) - Math.min(...reach) > high[axis]! - low[axis]! - 1e-9;
      });
      assert.ok(fills, `filling ${String(box)} one way facing ${String(facing)}`);
    }
});

/** A box's least and greatest along an axis: x, y, then z from its bottom to its top. */
function lowOf(box: Box, axis: number): number {
  return axis === 2 ? box[4] : box[axis]!;
}
function highOf(box: Box, axis: number): number {
  return axis === 2 ? box[5] : box[axis + 2]!;
}
