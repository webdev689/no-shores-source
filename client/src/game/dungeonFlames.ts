// A dungeon piece's open flames, found apart from its glow: each piece of its `glow` (triangles joined by a corner)
// that rises taller than it is wide to a point is a flame (a candle's, a chandelier's, a brazier's or a hearth's
// tongues), and burns the game's own fire in its place, sized to it (dungeonView.ts). Tongues whose boxes meet are one
// fire. A lantern's or a lamp's glass (as wide at its top as anywhere) and an open mouth's far plane keep their glow,
// and so do the coals (`ember`). Read from the published meshes as they come, so no pack is built again for it.
import kits from '../../../content/dungeon/kits.json' with { type: 'json' };
import type { ModuleMesh } from './dungeonModules.ts';

type Point = readonly [number, number, number];

/** A flame of a piece, in its own frame: the middle of its foot, and the point its tallest tongue reaches. */
export interface PieceFlame {
  readonly foot: Point;
  readonly top: Point;
}

/** A piece's flames, and the triangles (by their first corner's place in its indices, over three) they stood in,
 *  which are not drawn: the fire burns there instead. */
export interface FlamesFound {
  readonly flames: readonly PieceFlame[];
  readonly burnt: ReadonlySet<number>;
}

// The kits' parts, read here and not from dungeonModules.ts, which lays pieces by these flames.
const GLOW = kits.parts.indexOf('glow');
/** How much taller than wide a piece stands at the least to be a flame: a cell rack's squattest tongue is 1.6. */
const TALLER_LEAST = 1.25;
/** A flame rises to a point: what of it stands in this top share of its height is at most `POINT_MOST` of its width
 *  across. A lamp's glass is as wide at its top as anywhere. */
const POINT_SHARE = 0.15;
const POINT_MOST = 0.6;
/** Corners nearer than this, metres, are one corner: a mesh's faces are often cut apart along their edges. */
const SAME_M = 0.001;

/** A run of glow: its triangles, its corners, and the box round them (west, north, bottom, east, south, top). */
interface Run {
  readonly triangles: number[];
  readonly corners: number[];
  readonly box: number[];
}

const found = new WeakMap<ModuleMesh, FlamesFound>();

/** `module`'s flames and the triangles they stand in, worked out once a piece. */
export function pieceFlames(module: ModuleMesh): FlamesFound {
  const known = found.get(module);
  if (known) return known;
  const fires: Run[] = [];
  for (const run of runsOf(module).filter((each) => isFlame(each, module.positions))) {
    // A brazier's fire is several tongues, each its own run: those whose boxes meet are one fire, joined again as the
    // fire's box grows to meet another.
    let fire = run;
    for (let meets = touching(fires, fire); meets.length > 0; meets = touching(fires, fire)) {
      const joined = [fire, ...meets];
      fires.splice(0, fires.length, ...fires.filter((each) => !meets.includes(each)));
      fire = {
        triangles: joined.flatMap((each) => each.triangles),
        corners: [],
        box: [0, 1, 2, 3, 4, 5].map((side) =>
          (side < 3 ? Math.min : Math.max)(...joined.map((each) => each.box[side])),
        ),
      };
    }
    fires.push(fire);
  }
  const flames = fires.map(({ box }): PieceFlame => {
    const [middleX, middleY] = [(box[0] + box[3]) / 2, (box[1] + box[4]) / 2];
    return { foot: [middleX, middleY, box[2]], top: [middleX, middleY, box[5]] };
  });
  const result = { flames, burnt: new Set(fires.flatMap((fire) => fire.triangles)) };
  found.set(module, result);
  return result;
}

const meet = (one: readonly number[], other: readonly number[], axis: number) =>
  one[axis] <= other[axis + 3] && other[axis] <= one[axis + 3];
/** The fires whose boxes meet `run`'s. */
const touching = (fires: readonly Run[], run: Run) =>
  fires.filter((fire) => [0, 1, 2].every((axis) => meet(fire.box, run.box, axis)));

/** The glow's triangles in runs, joined where they share a corner or stand on the same spot. */
function runsOf({ positions, indices, parts }: ModuleMesh): Run[] {
  const parent = new Map<number, number>();
  const root = (corner: number): number => {
    let top = corner;
    for (let next = parent.get(top); next !== undefined && next !== top; next = parent.get(top)) top = next;
    parent.set(corner, top);
    return top;
  };
  const join = (one: number, other: number) => parent.set(root(one), root(other));
  const bySpot = new Map<string, number>();
  const glowing: number[] = [];
  for (let triangle = 0; triangle * 3 + 2 < indices.length; triangle++) {
    const corners = [indices[triangle * 3], indices[triangle * 3 + 1], indices[triangle * 3 + 2]];
    if (parts[corners[0]] !== GLOW) continue;
    glowing.push(triangle);
    for (const corner of corners) {
      if (parent.has(corner)) continue;
      parent.set(corner, corner);
      const spot = [0, 1, 2].map((axis) => Math.round(positions[corner * 3 + axis] / SAME_M)).join();
      const same = bySpot.get(spot);
      if (same === undefined) bySpot.set(spot, corner);
      else join(corner, same);
    }
    join(corners[0], corners[1]);
    join(corners[0], corners[2]);
  }
  const runs = new Map<number, Run>();
  for (const triangle of glowing) {
    const key = root(indices[triangle * 3]);
    const run = runs.get(key) ?? {
      triangles: [],
      corners: [],
      box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity],
    };
    runs.set(key, run);
    run.triangles.push(triangle);
    for (let k = 0; k < 3; k++) {
      const corner = indices[triangle * 3 + k];
      run.corners.push(corner);
      for (let axis = 0; axis < 3; axis++) {
        run.box[axis] = Math.min(run.box[axis], positions[corner * 3 + axis]);
        run.box[axis + 3] = Math.max(run.box[axis + 3], positions[corner * 3 + axis]);
      }
    }
  }
  return [...runs.values()];
}

/** Whether a run of glow is a flame: taller than wide, rising to a point. */
function isFlame({ box, corners }: Run, positions: Float32Array): boolean {
  const [across, deep, tall] = [box[3] - box[0], box[4] - box[1], box[5] - box[2]];
  const wide = Math.max(across, deep);
  if (tall < TALLER_LEAST * wide) return false;
  const high = corners.filter((corner) => positions[corner * 3 + 2] >= box[5] - POINT_SHARE * tall);
  const spread = (axis: number) => {
    const values = high.map((corner) => positions[corner * 3 + axis]);
    return Math.max(...values) - Math.min(...values);
  };
  return Math.max(spread(0), spread(1)) <= POINT_MOST * wide;
}
