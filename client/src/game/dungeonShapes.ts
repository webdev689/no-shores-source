// The shapes a great space's sights are built from (`dungeonGrandeur.ts`, `dungeonColossi.ts`, `dungeonVistas.ts`):
// boxes tapering from one rectangle to another, solids turned round an upright, pyramids and flat outlines, each face's
// picture laid by its own plane as the walls' are (`dungeonUv.ts`), so a sight's stone meets the walls' without a seam.
// A frame (`framed`) lays any of them turned and moved, as a colossus's parts lie.
import type { MeshBuilder } from '../models/model.ts';
import { uvOf } from './dungeonUv.ts';

export type Point = readonly [number, number, number];
export type Picture = readonly [number, number];
/** A rectangle on the plane: min x, min y, max x and max y. */
export type Rect = readonly [number, number, number, number];

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Point): Point => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const middleOf = (corners: readonly Point[]): Point => {
  const sum = corners.reduce<Point>(
    (total, corner) => [total[0] + corner[0], total[1] + corner[1], total[2] + corner[2]],
    [0, 0, 0],
  );
  return [sum[0] / corners.length, sum[1] / corners.length, sum[2] / corners.length];
};

/** A flat face of three or four corners round its edge, facing `normal`, its picture laid by its plane. */
export function facet(mesh: MeshBuilder, picture: Picture, corners: readonly Point[], normal: Point): void {
  const mapping = corners.map(uvOf(normal, 0));
  if (corners.length === 3) mesh.tri(picture, corners, normal, mapping);
  else mesh.quad(picture, corners, normal, mapping);
}

/** A face of a solid round `inside`, turned away from it. */
export function outFace(mesh: MeshBuilder, picture: Picture, corners: readonly Point[], inside: Point): void {
  const normal = unit(cross(minus(corners[1]!, corners[0]!), minus(corners[2]!, corners[0]!)));
  const away = dot(normal, minus(middleOf(corners), inside)) >= 0;
  facet(mesh, picture, corners, away ? normal : [-normal[0], -normal[1], -normal[2]]);
}

/** A box tapering from rectangle `low` at height `bottom` to `high` at `top`; its ends unless left out. */
export function taper(
  mesh: MeshBuilder,
  picture: Picture,
  low: Rect,
  bottom: number,
  high: Rect,
  top: number,
  ends = true,
): void {
  const ring = ([west, north, east, south]: Rect, z: number): Point[] => [
    [west, north, z],
    [east, north, z],
    [east, south, z],
    [west, south, z],
  ];
  const [under, over] = [ring(low, bottom), ring(high, top)];
  const inside = middleOf([...under, ...over]);
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    outFace(mesh, picture, [under[side]!, under[next]!, over[next]!, over[side]!], inside);
  }
  if (!ends) return;
  if (high[2] > high[0] && high[3] > high[1]) facet(mesh, picture, over, [0, 0, 1]);
  if (low[2] > low[0] && low[3] > low[1]) facet(mesh, picture, under, [0, 0, -1]);
}

/** A box from rectangle `rect`, `bottom` to `top`. */
export function block(mesh: MeshBuilder, picture: Picture, rect: Rect, bottom: number, top: number, ends = true): void {
  taper(mesh, picture, rect, bottom, rect, top, ends);
}

/** A solid turned round an upright through (x, y): `profile` its radius and height at each step, bottom to top, cut
 *  `sides` facets round and each radius stretched by `stretch` along x and y; shaded smooth round, sharp up it. A
 *  profile that starts or ends off the axis is open there. */
export function lathe(
  mesh: MeshBuilder,
  picture: Picture,
  [x, y]: readonly [number, number],
  profile: readonly (readonly [number, number])[],
  sides: number,
  [alongX, alongY]: readonly [number, number] = [1, 1],
): void {
  const round = (turn: number) => [Math.cos(turn), Math.sin(turn)] as const;
  for (let step = 0; step + 1 < profile.length; step++) {
    const [[nearR, nearZ], [farR, farZ]] = [profile[step]!, profile[step + 1]!];
    // Out of the solid: the profile's way up turned a quarter outward.
    const [outR, outZ] = [farZ - nearZ, nearR - farR];
    const length = Math.hypot(outR, outZ) || 1;
    for (let side = 0; side < sides; side++) {
      const [from, to] = [round((side / sides) * Math.PI * 2), round(((side + 1) / sides) * Math.PI * 2)];
      const ringAt = (radius: number, z: number, [cos, sin]: readonly [number, number]): Point => [
        x + radius * cos * alongX,
        y + radius * sin * alongY,
        z,
      ];
      const normalAt = ([cos, sin]: readonly [number, number]): Point => [
        (outR / length) * cos,
        (outR / length) * sin,
        outZ / length,
      ];
      const corners = [
        ringAt(nearR, nearZ, from),
        ringAt(nearR, nearZ, to),
        ringAt(farR, farZ, to),
        ringAt(farR, farZ, from),
      ];
      const normals = [normalAt(from), normalAt(to), normalAt(to), normalAt(from)];
      const middle = unit([
        normals[0]![0] + normals[1]![0],
        normals[0]![1] + normals[1]![1],
        normals[0]![2] + normals[1]![2],
      ]);
      const mapping = corners.map(uvOf(middle, 0));
      if (nearR > 0)
        mesh.tri(
          picture,
          [corners[0]!, corners[1]!, corners[2]!],
          middle,
          [mapping[0]!, mapping[1]!, mapping[2]!],
          [normals[0]!, normals[1]!, normals[2]!],
        );
      if (farR > 0)
        mesh.tri(
          picture,
          [corners[0]!, corners[2]!, corners[3]!],
          middle,
          [mapping[0]!, mapping[2]!, mapping[3]!],
          [normals[0]!, normals[2]!, normals[3]!],
        );
    }
  }
}

/** A pyramid from a flat base round `base` (a square `half` each way, square to the way to its tip) to its tip. */
export function pyramid(mesh: MeshBuilder, picture: Picture, base: Point, half: number, tip: Point): void {
  const up = unit(minus(tip, base));
  const across = unit(cross(up, Math.abs(up[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const over = cross(up, across);
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([a, b]): Point => [
    base[0] + (across[0] * a! + over[0] * b!) * half,
    base[1] + (across[1] * a! + over[1] * b!) * half,
    base[2] + (across[2] * a! + over[2] * b!) * half,
  ]);
  const inside = middleOf([...corners, tip]);
  for (let side = 0; side < 4; side++) outFace(mesh, picture, [corners[side]!, corners[(side + 1) % 4]!, tip], inside);
  outFace(mesh, picture, corners, inside);
}

/** A flat outline round `middle` on a face, facing `normal`: `points` round it, each (across, up) in metres. */
export function outline(
  mesh: MeshBuilder,
  picture: Picture,
  middle: Point,
  normal: Point,
  points: readonly (readonly [number, number])[],
): void {
  const across = unit(Math.abs(normal[2]) > 0.9 ? [1, 0, 0] : cross([0, 0, 1], normal));
  const up = cross(normal, across);
  const pointAt = ([a, b]: readonly [number, number]): Point => [
    middle[0] + across[0] * a + up[0] * b,
    middle[1] + across[1] * a + up[1] * b,
    middle[2] + across[2] * a + up[2] * b,
  ];
  for (let point = 0; point < points.length; point++)
    facet(mesh, picture, [middle, pointAt(points[point]!), pointAt(points[(point + 1) % points.length]!)], normal);
}

/** A mesh laid in a frame: a point (x, y, z) at `origin` + x `alongX` + y `alongY` + z `alongZ`, each a unit way, one
 *  square to the others, so every shape keeps its size; each face's picture laid again where it lies. */
export function framed(mesh: MeshBuilder, origin: Point, alongX: Point, alongY: Point, alongZ: Point): MeshBuilder {
  const turn = ([x, y, z]: readonly number[]): Point => [
    alongX[0] * x! + alongY[0] * y! + alongZ[0] * z!,
    alongX[1] * x! + alongY[1] * y! + alongZ[1] * z!,
    alongX[2] * x! + alongY[2] * y! + alongZ[2] * z!,
  ];
  const place = (corner: readonly number[]): Point => {
    const turned = turn(corner);
    return [origin[0] + turned[0], origin[1] + turned[1], origin[2] + turned[2]];
  };
  return {
    quad: (picture, corners, normal, _mapping) => {
      const [placed, facing] = [corners.map(place), turn(normal)];
      mesh.quad(picture, placed, facing, placed.map(uvOf(facing, 0)));
    },
    tri: (picture, corners, normal, _mapping, cornerNormals) => {
      const [placed, facing] = [corners.map(place), turn(normal)];
      mesh.tri(picture, placed, facing, placed.map(uvOf(facing, 0)), cornerNormals?.map(turn));
    },
    model: () => mesh.model(),
  };
}

/** A number from 0 to 1 drawn from a point and a count, the same everywhere. */
export function seeded(x: number, y: number, count: number): number {
  let hash = (Math.round(x * 100) * 73856093) ^ (Math.round(y * 100) * 19349663) ^ (count * 83492791);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** A side's unit way by its number: 0 east, 1 south, 2 west and 3 north. */
export function sideWay(side: number): readonly [number, number] {
  return (
    [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const
  )[((side % 4) + 4) % 4]!;
}
