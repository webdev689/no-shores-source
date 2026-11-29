// The shapes the dig is drawn in (`dungeonDigMesh.ts`, `dungeonPitMesh.ts`): a box turned to any three axes, a beam
// from one point to another, a box standing on the floor, the Tithe's lantern, and numbers drawn the same each time
// from a seed.
import type { MeshBuilder } from '../models/model.ts';
import { COLOUR, face } from './dungeonMesh.ts';
import { uvOf } from './dungeonUv.ts';
import { rockOf } from '../models/rock.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** The dig's iron, blackened with use. */
export const SOOT: Picture = [COLOUR.soot, 0];

export const add = (a: Point, b: Point, times = 1): Point => [
  a[0] + b[0] * times,
  a[1] + b[1] * times,
  a[2] + b[2] * times,
];
export const across = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Point): Point => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** A box about `middle` along the three axes `axes` (each a unit, at right angles), `half` of it along each. */
export function turnedBox(
  mesh: MeshBuilder,
  picture: Picture,
  middle: Point,
  axes: readonly [Point, Point, Point],
  half: Point,
): void {
  const corner = (one: number, two: number, three: number) =>
    add(add(add(middle, axes[0], one * half[0]), axes[1], two * half[1]), axes[2], three * half[2]);
  const top =
    middle[2] + Math.abs(axes[0][2] * half[0]) + Math.abs(axes[1][2] * half[1]) + Math.abs(axes[2][2] * half[2]);
  for (const sign of [-1, 1]) {
    const sides: readonly [number, readonly Point[]][] = [
      [0, [corner(sign, -1, -1), corner(sign, 1, -1), corner(sign, 1, 1), corner(sign, -1, 1)]],
      [1, [corner(-1, sign, -1), corner(1, sign, -1), corner(1, sign, 1), corner(-1, sign, 1)]],
      [2, [corner(-1, -1, sign), corner(1, -1, sign), corner(1, 1, sign), corner(-1, 1, sign)]],
    ];
    for (const [axis, corners] of sides) {
      const out = axes[axis] ?? [0, 0, 1];
      face(mesh, picture, corners, [out[0] * sign, out[1] * sign, out[2] * sign], top);
    }
  }
}

/** A beam from `from` to `to`, `wide` across and `deep` up its side, its sides square to the ground where it can. */
export function beam(mesh: MeshBuilder, picture: Picture, from: Point, to: Point, wide: number, deep = wide): void {
  const along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  const level = Math.abs(along[2]) > 0.95 ? ([1, 0, 0] as Point) : ([0, 0, 1] as Point);
  const side = unit(across(along, level));
  const up = unit(across(side, along));
  const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  turnedBox(mesh, picture, middle, [along, side, up], [length / 2, wide / 2, deep / 2]);
}

/** A box standing on the floor at (x, y), turned `turn` radians from east, `size` long, wide and high. */
export function standing(mesh: MeshBuilder, picture: Picture, [x, y, z]: Point, turn: number, size: Point, tilt = 0) {
  const along: Point = [Math.cos(turn) * Math.cos(tilt), Math.sin(turn) * Math.cos(tilt), Math.sin(tilt)];
  const side: Point = [-Math.sin(turn), Math.cos(turn), 0];
  const up = unit(across(along, side));
  turnedBox(mesh, picture, add([x, y, z], up, size[2] / 2), [along, side, up], [size[0] / 2, size[1] / 2, size[2] / 2]);
}

/** A number from 0 to 1 drawn on from `seed`, the same each time. */
export function drawer(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) >>> 0;
    state ^= state >>> 12;
    return (state >>> 0) / 4_294_967_296;
  };
}

/** The Tithe's lantern, hung by its chain from `hook` over it: six panes of warm glowing glass in a blackened iron
 *  frame, a bar across each pane, a hood over it and a ring under it. */
export function digLantern(mesh: MeshBuilder, [x, y, z]: Point, hook: number): void {
  const corner = (nth: number, radius: number, up: number): Point => {
    const turn = (nth / 6) * Math.PI * 2;
    return [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius, z + up];
  };
  for (let nth = 0; nth < 6; nth++) {
    const [low, high] = [corner(nth, 0.1, -0.15), corner(nth + 1, 0.1, -0.15)];
    const [lowUp, highUp] = [corner(nth + 1, 0.1, 0.12), corner(nth, 0.1, 0.12)];
    const middle = (nth + 0.5) / 6;
    const outward: Point = [Math.cos(middle * Math.PI * 2), Math.sin(middle * Math.PI * 2), 0];
    face(mesh, [COLOUR.lanternGlass, 0], [low, high, lowUp, highUp], outward, 0.12);
    beam(mesh, SOOT, corner(nth, 0.105, -0.17), corner(nth, 0.105, 0.14), 0.025, 0.025);
    beam(mesh, SOOT, corner(nth, 0.108, -0.02), corner(nth + 1, 0.108, -0.02), 0.012, 0.012);
    beam(mesh, SOOT, corner(nth, 0.112, 0.14), [x, y, z + 0.27], 0.035, 0.02);
    beam(mesh, SOOT, corner(nth, 0.12, -0.17), corner(nth + 1, 0.12, -0.17), 0.03, 0.03);
  }
  beam(mesh, SOOT, [x, y, z + 0.27], [x, y, hook], 0.015, 0.015);
  beam(mesh, SOOT, [x, y, z - 0.17], [x, y, z - 0.24], 0.05, 0.05);
}

/** A stone lying on the floor at (x, y, z): a rock of the models' own (`rockOf`), its facets catching the light as
 *  the cave's rock does, `size` long, wide and high, turned `turn` radians from east, its shape `seed`'s. */
export function stone(mesh: MeshBuilder, picture: Picture, [x, y, z]: Point, size: Point, turn: number, seed: number) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  // The rock is shaped y up; laid here x east, y south, z up.
  const laid = (corner: readonly number[]): Point => {
    // The rock's z turned to our north keeps its faces' winding: they face out, as its own normals say.
    const [along, up, aside] = [corner[0] ?? 0, corner[1] ?? 0, -(corner[2] ?? 0)];
    return [x + along * cos - aside * sin, y + along * sin + aside * cos, z + up];
  };
  rockOf((_picture, corners) => {
    const [first, second, third] = corners.map(laid) as [Point, Point, Point];
    const normal = unit(across(add(second, first, -1), add(third, first, -1)));
    mesh.tri(picture, [first, second, third], normal, [first, second, third].map(uvOf(normal, z + size[2])));
  })(picture, [-size[0] / 2, size[0] / 2], [0, size[2]], [-size[1] / 2, size[1] / 2], seed);
}
