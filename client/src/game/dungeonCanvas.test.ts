import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { meshBuilder } from '../models/model.ts';
import { canvas } from './dungeonCanvas.ts';
import { digOf } from './dungeonDig.ts';
import { askLayout } from './dungeonLayout.ts';
import { COLOUR } from './dungeonMesh.ts';
import { LADDER_IN_M } from './dungeonPitMesh.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

type Point = readonly [number, number, number];

/** Whether the segment from `from` to `to` passes through a triangle (Möller and Trumbore). */
function crosses(from: Point, to: Point, [one, two, three]: readonly [Point, Point, Point]): boolean {
  const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a: Point, b: Point): Point => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const way = sub(to, from);
  const [edgeOne, edgeTwo] = [sub(two, one), sub(three, one)];
  const across = cross(way, edgeTwo);
  const det = dot(edgeOne, across);
  if (Math.abs(det) < 1e-12) return false;
  const off = sub(from, one);
  const first = dot(off, across) / det;
  if (first < 0 || first > 1) return false;
  const turned = cross(off, edgeOne);
  const second = dot(way, turned) / det;
  if (second < 0 || first + second > 1) return false;
  const along = dot(edgeTwo, turned) / det;
  return along > 0 && along < 1;
}

test("the canvas's slipped corner shows the hollow and its ladder from the kerb beside it; elsewhere the cloth hides it", (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const pit = digOf(layout)!.storeys.find((each) => each.pit)!.pit!;
  const mesh = meshBuilder();
  canvas(mesh, pit, [67, 0]);
  const model = mesh.model();
  const cloth = model.parts.find((part) => part.archive === COLOUR.canvas)!;
  const triangles: [Point, Point, Point][] = [];
  for (let nth = cloth.start; nth < cloth.start + cloth.count; nth += 3) {
    const corner = (k: number): Point => {
      const start = model.indices[nth + k]! * 3;
      return [model.positions[start]!, model.positions[start + 1]!, model.positions[start + 2]!];
    };
    triangles.push([corner(0), corner(1), corner(2)]);
  }
  const seen = (from: Point, to: Point) => !triangles.some((triangle) => crosses(from, to, triangle));
  const [x, y] = pit.at;
  const [halfX, halfY] = pit.half;
  // Standing outside the edge across the gap from the ladder's wall, at a head's height, looking at the ladder going
  // down that wall: east and south signs as given, from the floor's own height (0).
  const view = ([signX, signY]: readonly [number, number]) => {
    const wall = x + signX * halfX;
    const along = y + signY * (halfY - LADDER_IN_M);
    const eye: Point = [wall - signX * 1.2, y + signY * (halfY + 0.4), 1.6];
    return [0.1, -0.4, -0.9].map((down) => seen(eye, [wall - signX * 0.2, along, down]));
  };
  assert.deepEqual(view(pit.slipped), [true, true, true], 'the ladder seen going down through the gap');
  for (const corner of [
    [-pit.slipped[0], pit.slipped[1]],
    [pit.slipped[0], -pit.slipped[1]],
    [-pit.slipped[0], -pit.slipped[1]],
  ] as const)
    assert.deepEqual(view(corner), [false, false, false], `the cloth hides the hollow at the corner ${corner}`);
  // The cloth is cloth: its heights vary across each sheet, sagging and creased, never a flat board.
  const heights = triangles.map(([one]) => one[2]);
  const spread = Math.max(...heights) - Math.min(...heights);
  assert.ok(spread > 0.5, `drawn up and sagging: ${spread}`);
  const hem = triangles.flatMap((triangle) => triangle.map((corner) => corner[2])).filter((up) => up < pit.kerb - 0.1);
  assert.ok(hem.length > 0 && Math.min(...hem) > 0, 'its hem hangs down over the kerb, short of the floor or on it');
});
