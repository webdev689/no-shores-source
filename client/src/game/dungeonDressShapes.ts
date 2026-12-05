// The shapes a dungeon's dressing is built of (`dungeonDress.ts`, `dungeonRelics.ts`, `dungeonArenaDress.ts`):
// convex outlines drawn out into solids along three axes, each face in its picture with its own normal.
import type { MeshBuilder } from '../models/model.ts';
import type { DungeonLayout, StyleKey } from './dungeonLayout.ts';
import { COLOUR, face, lookOf, ROLE } from './dungeonMesh.ts';
import { uvOf } from './dungeonUv.ts';

export type Point = readonly [number, number, number];
export type Flat = readonly [number, number];
export type Picture = readonly [number, number];

export const GOLD: Picture = [COLOUR.gold, 0];
export const BONE: Picture = [COLOUR.bone, 0];
export const SCRATCH: Picture = [COLOUR.crack, 0];
export const CRYSTAL: Picture = [COLOUR.crystal, 0];
export const OCHRE: Picture = [COLOUR.clay, 0];
export const RED: Picture = [COLOUR.blood, 0];
/** Three unit axes from an origin: a shape's outline lies in `a` and `b`, and it is drawn out along `c`. */
export interface Axes {
  readonly origin: Point;
  readonly a: Point;
  readonly b: Point;
  readonly c: Point;
}

export const pointAt = ({ origin, a, b, c }: Axes, x: number, y: number, w: number): Point => [
  origin[0] + a[0] * x + b[0] * y + c[0] * w,
  origin[1] + a[1] * x + b[1] * y + c[1] * w,
  origin[2] + a[2] * x + b[2] * y + c[2] * w,
];

export const way = ({ a, b, c }: Axes, x: number, y: number, w: number): Point => [
  a[0] * x + b[0] * y + c[0] * w,
  a[1] * x + b[1] * y + c[1] * w,
  a[2] * x + b[2] * y + c[2] * w,
];

/** A solid from a convex outline in the axes' `a` and `b`, drawn out along `c` from `low` to `high`. */
export function prism(
  mesh: MeshBuilder,
  picture: Picture,
  axes: Axes,
  outline: readonly Flat[],
  low: number,
  high: number,
  back = true,
): void {
  const count = outline.length;
  const [middleU, middleV] = outline.reduce(([x, y], [eachU, eachV]) => [x + eachU / count, y + eachV / count], [0, 0]);
  const heights = outline.flatMap(([x, y]) => [pointAt(axes, x, y, low)[2], pointAt(axes, x, y, high)[2]]);
  const top = Math.max(...heights);
  outline.forEach(([x, y], index) => {
    const [nextU, nextV] = outline[(index + 1) % count] ?? [x, y];
    // The edge's normal in the outline's plane, turned away from its middle.
    let [outU, outV] = [nextV - y, x - nextU];
    if (outU * ((x + nextU) / 2 - middleU) + outV * ((y + nextV) / 2 - middleV) < 0) [outU, outV] = [-outU, -outV];
    const length = Math.hypot(outU, outV) || 1;
    const corners = [pointAt(axes, x, y, low), pointAt(axes, nextU, nextV, low), pointAt(axes, nextU, nextV, high)];
    face(mesh, picture, [...corners, pointAt(axes, x, y, high)], way(axes, outU / length, outV / length, 0), top);
  });
  // A shape laid on another's face has no back: it would lie in that face.
  for (const [w, out] of back
    ? ([
        [high, Math.sign(high - low)],
        [low, -Math.sign(high - low)],
      ] as const)
    : ([[high, Math.sign(high - low)]] as const)) {
    const normal = way(axes, 0, 0, out);
    const corners = outline.map(([x, y]) => pointAt(axes, x, y, w));
    const mapped = uvOf(normal, top);
    const [first] = corners;
    if (!first) continue;
    for (let corner = 1; corner + 1 < count; corner++) {
      const [one, two] = [corners[corner] ?? first, corners[corner + 1] ?? first];
      mesh.tri(picture, [first, one, two], normal, [mapped(first), mapped(one), mapped(two)]);
    }
  }
}

/** A rectangle's outline. */
export const rect = (west: number, low: number, east: number, high: number): Flat[] => [
  [west, low],
  [east, low],
  [east, high],
  [west, high],
];

/** A stroke `width` wide from one point to another. */
export function stroke(fromU: number, fromV: number, toU: number, toV: number, width: number): Flat[] {
  const length = Math.hypot(toU - fromU, toV - fromV) || 1;
  const [acrossU, acrossV] = [((fromV - toV) / length) * (width / 2), ((toU - fromU) / length) * (width / 2)];
  return [
    [fromU + acrossU, fromV + acrossV],
    [toU + acrossU, toV + acrossV],
    [toU - acrossU, toV - acrossV],
    [fromU - acrossU, fromV - acrossV],
  ];
}

/** An oval's outline round a middle, `sides` sided. */
export function oval(x: number, y: number, wide: number, high: number, sides = 10): Flat[] {
  return Array.from({ length: sides }, (_unused, side) => {
    const turn = (side / sides) * Math.PI * 2;
    return [x + Math.cos(turn) * wide, y + Math.sin(turn) * high] as const;
  });
}

export const round = (x: number, y: number, radius: number, sides = 10): Flat[] => oval(x, y, radius, radius, sides);

/** A ring's pieces round a middle, from `inner` to `outer`, from one turn to another (radians). */
export function ringOf(x: number, y: number, inner: number, outer: number, pieces: number, from = 0, to = Math.PI * 2) {
  return Array.from({ length: pieces }, (_unused, piece) => {
    const [one, two] = [from + ((to - from) * piece) / pieces, from + ((to - from) * (piece + 1)) / pieces];
    const point = (radius: number, turn: number): Flat => [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius];
    return [point(inner, one), point(outer, one), point(outer, two), point(inner, two)];
  });
}

/** The style a room wears, and its trim's and its wall's pictures. */
export function wornBy(layout: DungeonLayout, room: number) {
  const look = layout.rooms[room]?.look ?? 0;
  const { set, wall } = lookOf(layout, room, look);
  const style: StyleKey = layout.looks[look]?.style ?? layout.style;
  return { style, trim: [set, ROLE.trim] as Picture, wall: [set, wall] as Picture };
}
