// A test rig for what a sight line in the Tithe's dig meets: the canvas over the pit as drawn (`dungeonCanvas.ts`),
// its triangles read back out of the mesh, and whether a segment passes through one. Shared by the tests of the
// canvas, the look across the pit and the camera, so each asks the cloth the page really draws.
import { meshBuilder } from '../models/model.ts';
import { canvas } from './dungeonCanvas.ts';
import type { Pit } from './dungeonDig.ts';
import { COLOUR } from './dungeonMesh.ts';

export type Point = readonly [number, number, number];
export type Triangle = readonly [Point, Point, Point];

/** Whether the segment from `from` to `to` passes through a triangle (Möller and Trumbore). */
export function crosses(from: Point, to: Point, [one, two, three]: Triangle): boolean {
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

/** The canvas's cloth over `pit` as the page draws it, every triangle from the pit's own floor (0). */
export function clothOf(pit: Pit): Triangle[] {
  const mesh = meshBuilder();
  canvas(mesh, pit, [67, 0]);
  const model = mesh.model();
  const cloth = model.parts.find((part) => part.archive === COLOUR.canvas)!;
  const triangles: Triangle[] = [];
  for (let nth = cloth.start; nth < cloth.start + cloth.count; nth += 3) {
    const corner = (k: number): Point => {
      const start = model.indices[nth + k]! * 3;
      return [model.positions[start]!, model.positions[start + 1]!, model.positions[start + 2]!];
    };
    triangles.push([corner(0), corner(1), corner(2)]);
  }
  return triangles;
}
