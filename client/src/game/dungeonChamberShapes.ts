// What the hand-built chambers' pieces are drawn with (dungeonChambers.ts draws them): the pictures and picks a
// chamber is drawn in, a piece's box seen from the side it faces, a round solid lying between two points, and an iron
// grille.
import type { MeshBuilder } from '../models/model.ts';
import type { Cc0 } from './dungeonCc0.ts';
import { type ChamberPieceLaid } from './dungeonChamberLaid.ts';
import { COLOUR } from './dungeonMesh.ts';
import { beam } from './dungeonDigShapes.ts';
import { framed, lathe, sideWay } from './dungeonShapes.ts';

export type Point = readonly [number, number, number];
export type Picture = readonly [number, number];

/** What a chamber is drawn in: its room's stone, trim and floor, the climate's timber, iron, its water, and the
 *  owner's CC0 picks where their pack has come (`cc0ChamberPick`). */
export interface Pictures {
  readonly stone: Picture;
  readonly trim: Picture;
  readonly floor: Picture;
  readonly timber: Picture;
  readonly iron: Picture;
  readonly water: Picture;
  readonly cc0: Cc0 | null;
}

/** A piece's box seen from the side it faces: its middle on its floor, its way ahead and to its left, how long it is
 *  ahead and how wide across, its bottom and top, and its turn from east (radians). */
export interface Seen {
  readonly middle: Point;
  readonly ahead: Point;
  readonly aside: Point;
  readonly long: number;
  readonly wide: number;
  readonly bottom: number;
  readonly top: number;
  readonly turn: number;
}

/** How far the sunken ship's deck lists, its hold's deck beam lying so (radians). */
export const ROLL = (15 * Math.PI) / 180;
export const FLAME: Picture = [COLOUR.glow, 0];
export const WAX: Picture = [COLOUR.wax, 0];
export const ROPE: Picture = [COLOUR.rope, 0];
export const SKY: Picture = [COLOUR.daylight, 0];
export const FUNGUS: Picture = [COLOUR.fungus, 0];

export function seenOf(piece: ChamberPieceLaid): Seen {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  const [east, south] = sideWay(piece.facing);
  const crosswise = east === 0;
  return {
    middle: [(minX + maxX) / 2, (minY + maxY) / 2, bottom],
    ahead: [east, south, 0],
    aside: [-south, east, 0],
    long: crosswise ? maxY - minY : maxX - minX,
    wide: crosswise ? maxX - minX : maxY - minY,
    bottom,
    top,
    turn: Math.atan2(south, east),
  };
}

/** The point `forward` ahead of a piece's middle, `side` to its left and `up` high (absolute). */
export function pointAt(seen: Seen, forward: number, side: number, up: number): Point {
  const [x, y] = seen.middle;
  return [x + seen.ahead[0] * forward + seen.aside[0] * side, y + seen.ahead[1] * forward + seen.aside[1] * side, up];
}

/** A round solid lying along `from` to `to`: `profile` its radius at each share of the way. */
export function lying(
  mesh: MeshBuilder,
  picture: Picture,
  from: Point,
  to: Point,
  profile: readonly (readonly [number, number])[],
) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const along: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length, (to[2] - from[2]) / length];
  const level: Point = Math.abs(along[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1];
  const side = unitOf(crossOf(level, along));
  const up = crossOf(along, side);
  lathe(
    framed(mesh, from, side, up, along),
    picture,
    [0, 0],
    profile.map(([radius, share]) => [radius, share * length] as const),
    10,
  );
}

export const crossOf = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unitOf = (a: Point): Point => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** A grille of iron bars along a piece's longer side: a rail along its foot and its head, and a bar every 15 cm. */
export function grille(mesh: MeshBuilder, piece: ChamberPieceLaid, iron: Picture): void {
  const [minX, minY, maxX, maxY, bottom, top] = piece.box;
  const alongX = maxX - minX >= maxY - minY;
  const [middleX, middleY] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const point = (share: number, up: number): Point =>
    alongX ? [minX + (maxX - minX) * share, middleY, up] : [middleX, minY + (maxY - minY) * share, up];
  const run = alongX ? maxX - minX : maxY - minY;
  for (const up of [bottom + 0.12, top - 0.06]) beam(mesh, iron, point(0, up), point(1, up), 0.05, 0.07);
  const bars = Math.max(2, Math.round(run / 0.15));
  for (let nth = 0; nth <= bars; nth++)
    beam(mesh, iron, point(nth / bars, bottom), point(nth / bars, top), 0.035, 0.035);
}
