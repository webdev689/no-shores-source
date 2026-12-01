// An open flame among a mesh's glowing triangles, found apart from the rest of its glow: each piece of glow (triangles
// joined by a corner) that rises taller than it is wide to a point is a flame (a candle's, a sconce's, a brazier's
// tongues, a fire pit's), and burns the game's own fire in its place, sized to it. A lantern's glass (a box), a
// brazier's coals and a crucible's bed (lower than wide), a banner's painted flame (flat) and a chapel's glowing core
// (no point) keep their glow. The one finder for the city's modules (here), the events' and homes' pieces
// (../game/eventPropsPack.ts) and the dungeons' pieces (../game/dungeonFlames.ts), read from the meshes as they come,
// so nothing is baked again for it.

import { moduleMesh, moduleShape } from './modules.ts';

type Point = readonly [number, number, number];

/** A flame of a module, in its own frame: the middle of its foot, and how tall it burns, metres. */
export interface ModuleFlame {
  readonly at: Point;
  readonly sizeM: number;
}

/** A glowing surface's flames, and its triangles (by their number, the first corner's place over three) they stood in,
 *  which are not drawn: the fire burns there instead. */
export interface FlamesFound {
  readonly flames: readonly ModuleFlame[];
  readonly burnt: ReadonlySet<number>;
  /** The triangles of its enclosed lights' glass (`isGlass`): a lantern's, lit as a lantern, never as a fire. */
  readonly glass: ReadonlySet<number>;
}

/** How much taller than wide a piece stands at the least to be a flame: a wall brazier's, the squattest, is 1.3. */
const TALLER_LEAST = 1.25;
/** How thin across one way, as a share of the other, a piece is at the most to be flat (a banner's flame): never a
 *  flame. */
const FLAT_MOST = 0.3;
/** A flame rises to a point: what of it stands in this top share of its height is at most `POINT_MOST` of its width
 *  across. A lantern's glass is as wide at its top as anywhere. */
const POINT_SHARE = 0.15;
const POINT_MOST = 0.6;
/** Tongues whose feet stand nearer than this share of the taller's height are one fire: a ritual circle's, 0.46 at
 *  the most, are; a great hearth's, 0.59 at the least, each burn their own. */
const FEET_SHARE = 0.5;
/** Corners nearer than this, metres, are one corner: a mesh's faces are often cut apart along their edges. */
const SAME_M = 0.001;

/** A piece of glow: its triangles, and the box round its corners (west, north, bottom, east, south, top). */
interface Piece {
  readonly triangles: number[];
  readonly box: number[];
  readonly corners: number[];
}

/** The flames among the triangles of `triangles` (three corners each, into `positions`, three floats a corner) that
 *  `lit` says glow (every one where none is given). */
export function flamesIn(
  positions: ArrayLike<number>,
  triangles: ArrayLike<number>,
  lit: (triangle: number) => boolean = () => true,
): FlamesFound {
  const all = piecesOf(positions, triangles, lit);
  const pieces = all.filter((piece) => isFlame(piece, positions));
  const glass = new Set(all.filter((piece) => isGlass(piece, positions)).flatMap((piece) => piece.triangles));
  // A brazier's flame is several tongues, each its own piece: those whose boxes meet, or whose feet stand close, are
  // one fire.
  const fires: Piece[] = [];
  for (const piece of pieces) {
    let joined = piece;
    // A joined box may grow to meet a fire it missed before: joined again until it meets none.
    for (;;) {
      const meets = fires.filter((fire) => oneFire(fire.box, joined.box));
      if (meets.length === 0) break;
      joined = {
        triangles: [...joined.triangles, ...meets.flatMap((fire) => fire.triangles)],
        box: [0, 1, 2, 3, 4, 5].map((side) =>
          (side < 3 ? Math.min : Math.max)(joined.box[side]!, ...meets.map((fire) => fire.box[side]!)),
        ),
        corners: [],
      };
      fires.splice(0, fires.length, ...fires.filter((fire) => !meets.includes(fire)));
    }
    fires.push(joined);
  }
  return {
    flames: fires.map(({ box }) => ({
      at: [(box[0]! + box[3]!) / 2, (box[1]! + box[4]!) / 2, box[2]!],
      sizeM: box[5]! - box[2]!,
    })),
    burnt: new Set(fires.flatMap((fire) => fire.triangles)),
    glass,
  };
}

const meet = (one: readonly number[], other: readonly number[], axis: number) =>
  one[axis]! <= other[axis + 3]! && other[axis]! <= one[axis + 3]!;
/** Whether two tongues' boxes are one fire: they meet, or their feet (the middles of their bottoms) stand nearer than
 *  `FEET_SHARE` of the taller's height, rising from one bed (a ritual circle's thin tongues). */
const oneFire = (one: readonly number[], other: readonly number[]) =>
  [0, 1, 2].every((axis) => meet(one, other, axis)) ||
  Math.hypot(
    (one[0]! + one[3]! - other[0]! - other[3]!) / 2,
    (one[1]! + one[4]! - other[1]! - other[4]!) / 2,
    one[2]! - other[2]!,
  ) <
    FEET_SHARE * Math.max(one[5]! - one[2]!, other[5]! - other[2]!);

/** The lit triangles in pieces, joined where they share a corner or stand on the same spot. */
function piecesOf(
  positions: ArrayLike<number>,
  triangles: ArrayLike<number>,
  lit: (triangle: number) => boolean,
): Piece[] {
  const parent = new Map<number, number>();
  const root = (corner: number): number => {
    let top = corner;
    while (parent.get(top) !== undefined && parent.get(top) !== top) top = parent.get(top)!;
    parent.set(corner, top);
    return top;
  };
  const join = (one: number, other: number) => parent.set(root(one), root(other));
  const bySpot = new Map<string, number>();
  const spot = (corner: number) =>
    [0, 1, 2].map((axis) => Math.round((positions[corner * 3 + axis] ?? 0) / SAME_M)).join();
  const count = Math.floor(triangles.length / 3);
  for (let triangle = 0; triangle < count; triangle++) {
    if (!lit(triangle)) continue;
    const corners = [0, 1, 2].map((k) => triangles[triangle * 3 + k] ?? 0);
    for (const corner of corners) {
      if (parent.has(corner)) continue;
      parent.set(corner, corner);
      const key = spot(corner);
      const same = bySpot.get(key);
      if (same === undefined) bySpot.set(key, corner);
      else join(corner, same);
    }
    join(corners[0]!, corners[1]!);
    join(corners[0]!, corners[2]!);
  }
  const pieces = new Map<number, Piece>();
  for (let triangle = 0; triangle < count; triangle++) {
    if (!lit(triangle)) continue;
    const first = triangles[triangle * 3] ?? 0;
    const piece = pieces.get(root(first)) ?? {
      triangles: [],
      box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity],
      corners: [],
    };
    pieces.set(root(first), piece);
    piece.triangles.push(triangle);
    for (let k = 0; k < 3; k++) {
      const corner = triangles[triangle * 3 + k] ?? 0;
      piece.corners.push(corner);
      for (let axis = 0; axis < 3; axis++) {
        const value = positions[corner * 3 + axis] ?? 0;
        piece.box[axis] = Math.min(piece.box[axis]!, value);
        piece.box[axis + 3] = Math.max(piece.box[axis + 3]!, value);
      }
    }
  }
  return [...pieces.values()];
}

/** Whether a piece of glow is a flame: taller than wide, round rather than flat, and rising to a point. */
function isFlame({ box, corners }: Piece, positions: ArrayLike<number>): boolean {
  const [across, deep, tall] = [box[3]! - box[0]!, box[4]! - box[1]!, box[5]! - box[2]!];
  const wide = Math.max(across, deep);
  if (tall < TALLER_LEAST * wide || Math.min(across, deep) < FLAT_MOST * wide) return false;
  const top = box[5]! - POINT_SHARE * tall;
  const high = corners.filter((corner) => (positions[corner * 3 + 2] ?? 0) >= top);
  const spread = (axis: number) => {
    const values = high.map((corner) => positions[corner * 3 + axis] ?? 0);
    return Math.max(...values) - Math.min(...values);
  };
  return Math.max(spread(0), spread(1)) <= POINT_MOST * wide;
}

/** How wide at its top, as a share of its widest, a piece that is no flame stands at the least to be a lantern's glass
 *  (a box, 1): a brazier's coals and a ball of glow narrow to their top (0.5 at the most among the modules). */
const GLASS_TOP_LEAST = 0.9;

/** Whether a piece of glow is an enclosed light's glass: no flame, as tall as it is wide at the least, and as wide at
 *  its top as anywhere. */
function isGlass(piece: Piece, positions: ArrayLike<number>): boolean {
  const { box, corners } = piece;
  const wide = Math.max(box[3]! - box[0]!, box[4]! - box[1]!);
  const tall = box[5]! - box[2]!;
  if (tall < wide || isFlame(piece, positions)) return false;
  const high = corners.filter((corner) => (positions[corner * 3 + 2] ?? 0) >= box[5]! - POINT_SHARE * tall);
  const spread = (axis: number) => {
    const values = high.map((corner) => positions[corner * 3 + axis] ?? 0);
    return Math.max(...values) - Math.min(...values);
  };
  return Math.max(spread(0), spread(1)) >= GLASS_TOP_LEAST * wide;
}

/** A module's flames, and for each of its glowing groups the triangles they stood in. */
export interface ModuleFlames {
  readonly flames: readonly ModuleFlame[];
  readonly burnt: ReadonlyMap<number, ReadonlySet<number>>;
  readonly glass: ReadonlyMap<number, ReadonlySet<number>>;
}

const known = new Map<number, ModuleFlames>();

/** A module's flames, worked out once its glowing meshes have come; null before (asked again the next frame). */
export function moduleFlames(module: number): ModuleFlames | null {
  const kept = known.get(module);
  if (kept) return kept;
  const flames: ModuleFlame[] = [];
  const [burnt, glass] = [new Map<number, ReadonlySet<number>>(), new Map<number, ReadonlySet<number>>()];
  for (const [group, material] of moduleShape(module).materials.entries()) {
    if (material !== 'glow') continue;
    const mesh = moduleMesh(module, group);
    if (!mesh) return null;
    const found = flamesIn(mesh.positions, mesh.triangles);
    flames.push(...found.flames);
    burnt.set(group, found.burnt);
    glass.set(group, found.glass);
  }
  const found = { flames, burnt, glass };
  known.set(module, found);
  return found;
}
