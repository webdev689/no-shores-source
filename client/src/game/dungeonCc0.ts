// The owner's CC0 picks worn over the pieces the rules lay (the cc0 pack, `CC0_PACK`): each a module of the pack
// scaled whole into a box the rules lay or the page already draws in, turned square to it, every point it lays kept
// inside that box. Nothing a body meets moves: the solids stay the rules', and a piece the pack lacks, or every piece
// while no pack has come, is drawn as the page's own. The rooms' and the spaces' pieces are dungeonCc0Rooms.ts's and
// dungeonCc0Sights.ts's.
import type { MeshBuilder } from '../models/model.ts';
import type { Climate } from '../textures/climate.ts';
import type { Box } from './dungeonLayout.ts';
import { type ModuleMesh, type ModulePack, PART_TILE_M, partPicture, PARTS } from './dungeonModules.ts';

export type Point = readonly [number, number, number];
export type Picture = readonly [number, number];
type Axis = 0 | 1 | 2;

/** The CC0 pack as a dungeon wears it, on an island of `climate`, whose timber its wood is. */
export interface Cc0 {
  readonly pack: ModulePack;
  readonly climate: Climate;
}

/** The triangles of a module whose middle lies from `from` to `to` along its own `axis`, a piece cut from it. */
export interface Slice {
  readonly axis: Axis;
  readonly from: number;
  readonly to: number;
}

/** A module fitted into a box: where its own origin lies, its own x, y and z as ways in the box's frame (each a
 *  metre of the module laid, square to one another), the box every point it lays is kept inside, and the slice of
 *  it laid, if not all of it. */
export interface Cc0Piece {
  readonly module: string;
  readonly origin: Point;
  readonly axes: readonly [Point, Point, Point];
  readonly box: Box;
  readonly slices?: readonly Slice[];
}

/** How a module is fitted: scaled whole by the least share its box allows each axis, or by `by`'s alone (the box
 *  keeping the rest inside); each axis in `press` left out of that least and pressed to fit, and each in `stretch`
 *  taking its own share alone; its middle on the box's middle across, and its foot on the box's floor, or its top
 *  at the box's top with `hang`. `middle` gives a module axis's own middle where its bounds' would not do (a
 *  figure's spine, past an arm held out). */
export interface Fit {
  readonly slices?: readonly Slice[];
  readonly by?: Axis;
  readonly press?: readonly Axis[];
  readonly stretch?: readonly Axis[];
  readonly hang?: boolean;
  readonly middle?: readonly [number | null, number | null, number | null];
}

/** A rigid move from a piece's box's frame into the dungeon: a point (x, y, z) to `origin` + x `x` + y `y` + z `z`. */
export interface Motion {
  readonly origin: Point;
  readonly x: Point;
  readonly y: Point;
  readonly z: Point;
}

/** Up, the way across two ways (`one` × `other`), a way turned back, and the ways a module's own x, y and z run with
 *  its y along `along` and its z along `up`, square and right-handed (a module faces its own -y). */
export const CC0_UP: Point = [0, 0, 1];
export const cc0Cross = (one: Point, other: Point): Point => [
  one[1] * other[2] - one[2] * other[1],
  one[2] * other[0] - one[0] * other[2],
  one[0] * other[1] - one[1] * other[0],
];
export const cc0Back = ([x, y, z]: Point): Point => [-x, -y, -z];
export const cc0Ways = (along: Point, up: Point = CC0_UP): readonly [Point, Point, Point] => [
  cc0Cross(along, up),
  along,
  up,
];

/** The module of the pack named, or none for no name, or while the pack is not loaded or lacks it. */
export function cc0Module(cc0: Cc0 | null | undefined, name: string): ModuleMesh | null {
  return (name && cc0?.pack.modules.get(name)) || null;
}

/** The bounds of a module, or of the triangles within every one of `slices`: least x, y and z, then greatest. */
export function cc0Bounds(module: ModuleMesh, slices?: readonly Slice[]): readonly number[] {
  if (!slices?.length) return module.bounds;
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let first = 0; first + 2 < module.indices.length; first += 3) {
    const corners = [module.indices[first]!, module.indices[first + 1]!, module.indices[first + 2]!];
    if (!inSlices(module, corners, slices)) continue;
    for (const vertex of corners)
      for (let axis = 0; axis < 3; axis++) {
        bounds[axis] = Math.min(bounds[axis]!, module.positions[vertex * 3 + axis]!);
        bounds[axis + 3] = Math.max(bounds[axis + 3]!, module.positions[vertex * 3 + axis]!);
      }
  }
  // Along each slice its own ends, so pieces cut from one module meet where they were cut.
  for (const slice of slices) {
    bounds[slice.axis] = slice.from;
    bounds[slice.axis + 3] = slice.to;
  }
  return bounds;
}

/** How many triangles of a module lie within every one of `slices`: as many as laying it adds at most. */
export function cc0Count(module: ModuleMesh, slices?: readonly Slice[]): number {
  if (!slices?.length) return module.indices.length / 3;
  let count = 0;
  for (let first = 0; first + 2 < module.indices.length; first += 3)
    if (inSlices(module, [module.indices[first]!, module.indices[first + 1]!, module.indices[first + 2]!], slices))
      count += 1;
  return count;
}

function inSlices(module: ModuleMesh, corners: readonly number[], slices: readonly Slice[] = []): boolean {
  return slices.every((slice) => {
    const middle = corners.reduce((sum, vertex) => sum + module.positions[vertex * 3 + slice.axis]!, 0) / 3;
    return middle >= slice.from && middle < slice.to;
  });
}

/** A box's least and greatest along an axis: a box is min x, min y, max x, max y, bottom and top. */
export const lowOf = (box: Box, axis: number): number => box[[0, 1, 4][axis]!]!;
export const highOf = (box: Box, axis: number): number => box[[2, 3, 5][axis]!]!;

/** The axis a way runs along and which way along it: ways are square to the box. */
const axisOf = (way: Point): { axis: Axis; sign: number } => {
  const axis = ([0, 1, 2] as const).reduce((best, each) => (Math.abs(way[each]) > Math.abs(way[best]) ? each : best));
  return { axis, sign: Math.sign(way[axis]) || 1 };
};

/** `module` fitted into `box` with its own x, y and z running along `ways` (each a unit way along the box's x, y or
 *  z, signed), as `fit` says. */
export function cc0Fit(module: ModuleMesh, box: Box, ways: readonly [Point, Point, Point], fit: Fit = {}): Cc0Piece {
  const bounds = cc0Bounds(module, fit.slices);
  const along = ways.map(axisOf);
  const shares = along.map(({ axis }, mine) => {
    const extent = bounds[mine + 3]! - bounds[mine]!;
    return extent > 1e-9 ? (highOf(box, axis) - lowOf(box, axis)) / extent : Infinity;
  });
  const own = (axis: number, list?: readonly Axis[]) => list?.includes(axis as Axis) ?? false;
  const free = shares.filter((_share, axis) => !own(axis, fit.stretch) && !own(axis, fit.press));
  const scale = fit.by === undefined ? Math.min(...free) : shares[fit.by]!;
  const scales = shares.map((share, axis) =>
    own(axis, fit.stretch) ? share : own(axis, fit.press) ? Math.min(scale, share) : scale,
  );
  const origin = [0, 0, 0];
  along.forEach(({ axis, sign }, mine) => {
    const [low, high] = [bounds[mine]! * scales[mine]! * sign, bounds[mine + 3]! * scales[mine]! * sign];
    const [least, most] = [Math.min(low, high), Math.max(low, high)];
    const middle = fit.middle?.[mine];
    const centre = (lowOf(box, axis) + highOf(box, axis)) / 2;
    if (axis === 2) origin[2] = fit.hang ? box[5] - most : box[4] - least;
    else if (middle !== null && middle !== undefined) origin[axis] = centre - middle * scales[mine]! * sign;
    else origin[axis] = centre - (least + most) / 2;
  });
  const axes = ways.map(
    (way, mine) => [way[0] * scales[mine]!, way[1] * scales[mine]!, way[2] * scales[mine]!] as Point,
  );
  return {
    module: module.name,
    origin: [origin[0]!, origin[1]!, origin[2]!],
    axes: [axes[0]!, axes[1]!, axes[2]!],
    box,
    ...(fit.slices ? { slices: fit.slices } : {}),
  };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const unit = (way: Point): Point => {
  const length = Math.hypot(way[0], way[1], way[2]) || 1;
  return [way[0] / length, way[1] / length, way[2] / length];
};

/** A point of a module where `piece` lays it, kept inside its box, in the box's frame. */
export function cc0Point(piece: Cc0Piece, [x, y, z]: Point): Point {
  const [alongX, alongY, alongZ] = piece.axes;
  const point = [0, 1, 2].map((axis) =>
    clamp(
      piece.origin[axis]! + alongX[axis]! * x + alongY[axis]! * y + alongZ[axis]! * z,
      lowOf(piece.box, axis),
      highOf(piece.box, axis),
    ),
  );
  return [point[0]!, point[1]!, point[2]!];
}

/** A point moved by `motion` (a way, with `along` 0, turned but not carried), or kept where it is with none. */
export const cc0Moved = (motion: Motion | undefined, [x, y, z]: Point, along = 1): Point =>
  motion
    ? [
        motion.origin[0] * along + motion.x[0] * x + motion.y[0] * y + motion.z[0] * z,
        motion.origin[1] * along + motion.x[1] * x + motion.y[1] * y + motion.z[1] * z,
        motion.origin[2] * along + motion.x[2] * x + motion.y[2] * y + motion.z[2] * z,
      ]
    : [x, y, z];

/** Lays `piece` of `module` into `mesh`, each triangle in the picture `pictureOf` gives its part (none: left out) and
 *  its picture's scale kept to the metres it is laid at, moved by `motion` if given. A triangle every corner of which
 *  the box presses flat is left out; its count otherwise stays the same however the piece is moved. */
export function cc0Lay(
  mesh: MeshBuilder,
  module: ModuleMesh,
  piece: Cc0Piece,
  pictureOf: (part: number) => Picture | null,
  motion?: Motion,
): void {
  const { positions, normals, uvs, indices, parts } = module;
  const [alongX, alongY, alongZ] = piece.axes;
  const lengths = piece.axes.map((axis) => Math.hypot(axis[0], axis[1], axis[2]) || 1);
  const metres = (lengths[0]! + lengths[1]! + lengths[2]!) / 3;
  const corner = (vertex: number) =>
    cc0Moved(motion, cc0Point(piece, [positions[vertex * 3]!, positions[vertex * 3 + 1]!, positions[vertex * 3 + 2]!]));
  // A normal goes by the inverse of each axis's scale, so a piece pressed flat leans its faces as it is pressed.
  const turned = (vertex: number): Point => {
    const [x, y, z] = [0, 1, 2].map((axis) => normals[vertex * 3 + axis]! / lengths[axis]! ** 2);
    const way = [0, 1, 2].map((axis) => alongX[axis]! * x! + alongY[axis]! * y! + alongZ[axis]! * z!);
    return unit(cc0Moved(motion, [way[0]!, way[1]!, way[2]!], 0));
  };
  for (let first = 0; first + 2 < indices.length; first += 3) {
    const vertices = [indices[first]!, indices[first + 1]!, indices[first + 2]!];
    const picture = pictureOf(parts[vertices[0]!]!);
    if (!picture || !inSlices(module, vertices, piece.slices)) continue;
    const corners = vertices.map(corner);
    const [one, two, three] = corners as [Point, Point, Point];
    const edgeA = [two[0] - one[0], two[1] - one[1], two[2] - one[2]];
    const edgeB = [three[0] - one[0], three[1] - one[1], three[2] - one[2]];
    const across: Point = [
      edgeA[1]! * edgeB[2]! - edgeA[2]! * edgeB[1]!,
      edgeA[2]! * edgeB[0]! - edgeA[0]! * edgeB[2]!,
      edgeA[0]! * edgeB[1]! - edgeA[1]! * edgeB[0]!,
    ];
    const area = Math.hypot(across[0], across[1], across[2]);
    if (!(area > 1e-12)) continue;
    const kept = vertices.map(turned);
    const outward = kept.reduce((sum, way) => sum + way[0] * across[0] + way[1] * across[1] + way[2] * across[2], 0);
    const sign = outward < 0 ? -1 : 1;
    const normal: Point = [(sign * across[0]) / area, (sign * across[1]) / area, (sign * across[2]) / area];
    const mapping = vertices.map((vertex) => {
      const tile = PART_TILE_M[parts[vertex]!] ?? PART_TILE_M[0]!;
      return [(uvs[vertex * 2]! * metres) / tile, -(uvs[vertex * 2 + 1]! * metres) / tile] as const;
    });
    mesh.tri(picture, corners, normal, mapping, kept);
  }
}

/** The pictures a piece's parts wear in a cell of `look` (`partPicture`): its stone the look's `wall` record. */
export function cc0Pictures(cc0: Cc0, look: { readonly set: number; readonly wall: number }) {
  return (part: number): Picture => partPicture(part, look, cc0.climate);
}

/** A part's number in the pack, by its name. */
export const CC0_PART = (name: string): number => PARTS.indexOf(name);

/** A number from 0 to 1 drawn from where a piece stands and a salt, the same every time (FNV-1a and fmix32). */
export function cc0Draw(x: number, y: number, salt: number): number {
  let hash = 2166136261;
  for (const value of [Math.round(x * 100), Math.round(y * 100), salt]) {
    hash = Math.imul(hash ^ (value & 0xffff), 16777619);
    hash = Math.imul(hash ^ (value >>> 16), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}
