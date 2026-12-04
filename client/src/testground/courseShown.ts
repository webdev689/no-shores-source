// The course's life-skill nodes drawn as marks (`marks.ts`), lit as the course's blocks are: a tree that leans as it
// is worked and falls whole about its root, leaving its stump; a boulder whose seams open from where it is struck; a
// patch of plants that go under as each is reaped; and a pond of still water. What the act draws over them (chips,
// the notch, logs, the stump's top) is the act's own (`workShown.ts`).
import { MARKS_LIFT_M, MARK_FLOATS } from '../combat/marks.ts';
import { CHOP } from '../game/skills/chopAct.ts';
import type { Vec3 } from '../game/skills/contact.ts';
import type { NodeLook } from '../game/skills/nodeShapes.ts';
import { type WorkDrawn, leanedPoint } from '../game/skills/workShown.ts';
import { COURSE_SIZES, type CourseNode } from './courseLooks.ts';

type Colour = readonly [number, number, number];
type Quad = [Vec3, Vec3, Vec3, Vec3];
type CrackedRock = WorkDrawn['cracked'][number];
type WorkedPlant = WorkDrawn['worked'][number];

/** The sun the course's blocks are lit by (`sceneView.ts`), and how much of a face's colour shows turned from it. */
const SUN: Vec3 = (() => {
  const length = Math.hypot(0.4, -0.3, 0.85);
  return [0.4 / length, -0.3 / length, 0.85 / length];
})();
const COLOURS = {
  bark: [0.36, 0.26, 0.17],
  stone: [0.56, 0.54, 0.5],
  seam: [0.1, 0.09, 0.08],
  blade: [0.32, 0.5, 0.22],
  bloom: [0.74, 0.7, 0.96],
  water: [0.15, 0.31, 0.37],
  shine: [0.42, 0.58, 0.64],
  mud: [0.29, 0.24, 0.17],
  reed: [0.36, 0.42, 0.2],
} as const satisfies Record<string, Colour>;
/** How finely each is drawn: a trunk's and a crown's sides round, a crown's rings, a boulder's sides and rings, the
 *  pond's sides, each seam's steps and how many seams a boulder splits along. */
const SIDES = { trunk: 10, crown: 9, crownRings: 6, rock: 12, rockRings: 7, pond: 28, seam: 9, seams: 7 } as const;
/** The pond's water over the ground, and its muddy rim's width, metres: a float rests on the water there. */
export const POND_SURFACE_M = 0.025;
const RIM_M = 0.4;
/** How dark the pond's middle is beside its edge, how bright its sheen at most (a share of the way to `shine`), and
 *  how fast the sheen drifts round, radians a second. */
const [DEEP, SHEEN, SHEEN_TURN] = [0.7, 0.7, 0.25];

/** A seeded number from 0 to 1, the same for the same numbers. */
const hashed = (...numbers: number[]): number => {
  const value =
    Math.sin(numbers.reduce((sum, number, place) => sum + number * (12.9898 + place * 78.233), 0)) * 43758.5;
  return value - Math.floor(value);
};

/** Lays the triangle `a`, `b`, `c`, its colour lit by its own face's turn to the sun. */
function face(out: number[], first: Vec3, second: Vec3, third: Vec3, colour: Colour): void {
  const toSecond = [second[0] - first[0], second[1] - first[1], second[2] - first[2]];
  const toThird = [third[0] - first[0], third[1] - first[1], third[2] - first[2]];
  const [eastU = 0, southU = 0, upU = 0] = toSecond;
  const [eastV = 0, southV = 0, upV = 0] = toThird;
  const normal = [southU * upV - upU * southV, upU * eastV - eastU * upV, eastU * southV - southU * eastV];
  const length = Math.hypot(normal[0] ?? 0, normal[1] ?? 0, normal[2] ?? 0) || 1;
  const turn = ((normal[0] ?? 0) * SUN[0] + (normal[1] ?? 0) * SUN[1] + (normal[2] ?? 0) * SUN[2]) / length;
  // Both sides of a face are seen: a face is lit by whichever of its sides turns to the sun.
  const shade = 0.45 + 0.55 * (0.5 + 0.5 * Math.abs(turn));
  for (const corner of [first, second, third])
    out.push(...corner, colour[0] * shade, colour[1] * shade, colour[2] * shade, 1);
}

const quad = (out: number[], first: Vec3, second: Vec3, third: Vec3, fourth: Vec3, colour: Colour) => {
  face(out, first, second, third, colour);
  face(out, first, third, fourth, colour);
};

/** The worked plant standing at `at`, if any. */
const workedAt = (worked: readonly WorkedPlant[], spot: Vec3): WorkedPlant | null =>
  worked.find((plant) => Math.hypot(plant.at[0] - spot[0], plant.at[1] - spot[1]) < 0.05) ?? null;

/** A point `point` of a plant from its foot `foot`, leaned and sunk as `worked` has it. */
const placed = (foot: Vec3, point: Vec3, worked: WorkedPlant | null): Vec3 => {
  const moved = worked ? leanedPoint(point, worked.way, worked.lean, worked.sunk) : point;
  return [foot[0] + moved[0], foot[1] + moved[1], foot[2] + moved[2]];
};

/** The tree: its trunk as wide as the axe meets it up to where the axe reaches (`CHOP.high`), narrowing above to its
 *  crown, a broad crown of leaves, leaned about its foot as it is worked and falls; cut to its stump, the trunk alone
 *  below the cut. */
function layTree(out: number[], look: NodeLook, worked: readonly WorkedPlant[]): void {
  if (look.shape?.kind !== 'tree') return;
  const { foot, radius, height } = look.shape;
  const plant = workedAt(worked, foot);
  const stump = plant?.stump ?? null;
  const top = stump ?? height * 0.62;
  const ring = (rise: number, reach: number, side: number): Vec3 => {
    const angle = (side / SIDES.trunk) * Math.PI * 2;
    return [Math.cos(angle) * reach, Math.sin(angle) * reach, rise];
  };
  const straight = Math.min(top, CHOP.high);
  const narrowed = (rise: number) =>
    rise <= CHOP.high ? radius : radius * (1 - (0.4 * (rise - CHOP.high)) / (height * 0.62 - CHOP.high));
  for (const [from, to] of [
    [0, straight],
    [straight, top],
  ] as const) {
    if (to <= from) continue;
    for (let side = 0; side < SIDES.trunk; side += 1) {
      const [low, high] = [ring(from, narrowed(from), side), ring(to, narrowed(to), side)];
      const [nextLow, nextHigh] = [ring(from, narrowed(from), side + 1), ring(to, narrowed(to), side + 1)];
      quad(out, ...([low, nextLow, nextHigh, high].map((point) => placed(foot, point, plant)) as Quad), COLOURS.bark);
    }
  }
  if (stump !== null) return;
  // The crown: a lumpy ball of leaves over the trunk's top, broader than it is tall.
  const leaves = look.leaves ?? [0.26, 0.42, 0.2];
  const middle = height * 0.72;
  const [wide, tall] = [height * 0.27, height * 0.3];
  const crownAt = (latitude: number, longitude: number): Vec3 => {
    const up = -Math.PI / 2 + (latitude / SIDES.crownRings) * Math.PI;
    const round = (longitude / SIDES.crown) * Math.PI * 2;
    const lump = 0.85 + 0.3 * hashed(look.index, latitude, longitude % SIDES.crown);
    const reach = Math.cos(up) * wide * lump;
    return [Math.cos(round) * reach, Math.sin(round) * reach, middle + Math.sin(up) * tall * lump];
  };
  for (let latitude = 0; latitude < SIDES.crownRings; latitude += 1)
    for (let longitude = 0; longitude < SIDES.crown; longitude += 1) {
      const corners = [
        crownAt(latitude, longitude),
        crownAt(latitude, longitude + 1),
        crownAt(latitude + 1, longitude + 1),
      ];
      const tint = 0.85 + 0.25 * hashed(look.index, latitude * 31 + longitude);
      const colour: Colour = [leaves[0] * tint, leaves[1] * tint, leaves[2] * tint];
      const shown = [...corners, crownAt(latitude + 1, longitude)].map((point) => placed(foot, point, plant)) as Quad;
      quad(out, ...shown, colour);
    }
}

/** How far the boulder's face stands from its middle along the unit way `way`: its half-width, a little uneven, as
 *  round as the pick meets it. */
function rockReach(look: NodeLook, way: Vec3, radius: number): number {
  const seed = look.index * 1.7;
  const bumps = 0.06 * Math.sin(way[0] * 5 + seed) + 0.05 * Math.sin(way[1] * 7 - seed) + 0.04 * Math.sin(way[2] * 9);
  return radius * (1 + bumps);
}

/** The boulder, and its seams open as far as its crack has spread: each seam runs from its heart (the point facing
 *  where it was struck from) over its face, a quarter turn round at most. */
function layRock(out: number[], look: NodeLook, cracked: readonly CrackedRock[]): void {
  if (look.shape?.kind !== 'rock') return;
  const { middle, radius } = look.shape;
  const crack = cracked.find((each) => Math.hypot(each.middle[0] - middle[0], each.middle[1] - middle[1]) < 0.05);
  const surface = (way: Vec3, outward = 1): Vec3 => {
    const reach = rockReach(look, way, radius) * outward;
    return [middle[0] + way[0] * reach, middle[1] + way[1] * reach, Math.max(0, middle[2] + way[2] * reach)];
  };
  const wayAt = (ring: number, side: number): Vec3 => {
    const up = -Math.PI / 2 + (ring / SIDES.rockRings) * Math.PI;
    const round = (side / SIDES.rock) * Math.PI * 2;
    return [Math.cos(up) * Math.cos(round), Math.cos(up) * Math.sin(round), Math.sin(up)];
  };
  const stone: Colour = crack && crack.share >= 1 ? [0.47, 0.45, 0.42] : COLOURS.stone;
  for (let ring = 0; ring < SIDES.rockRings; ring += 1)
    for (let side = 0; side < SIDES.rock; side += 1) {
      const ways = [wayAt(ring, side), wayAt(ring, side + 1), wayAt(ring + 1, side + 1), wayAt(ring + 1, side)];
      quad(out, ...(ways.map((way) => surface(way)) as Quad), stone);
    }
  if (!crack || crack.share <= 0) return;
  const heart: Vec3 = crack.face;
  // Two ways across the heart, so each seam sets out its own way round it.
  const across: Vec3 = Math.abs(heart[2]) > 0.9 ? [1, 0, 0] : [-heart[1], heart[0], 0];
  const acrossLength = Math.hypot(...across) || 1;
  const first: Vec3 = [across[0] / acrossLength, across[1] / acrossLength, across[2] / acrossLength];
  const second: Vec3 = [
    heart[1] * first[2] - heart[2] * first[1],
    heart[2] * first[0] - heart[0] * first[2],
    heart[0] * first[1] - heart[1] * first[0],
  ];
  for (let seam = 0; seam < SIDES.seams; seam += 1) {
    const bearing = ((seam + hashed(crack.seed, seam) * 0.6) / SIDES.seams) * Math.PI * 2;
    // The seam's own share of the spread: some open sooner than others.
    const reach = Math.min(1, crack.share * (0.8 + 0.4 * hashed(crack.seed, seam, 3))) * (Math.PI / 2);
    let previous: Vec3 | null = null;
    for (let step = 0; step <= SIDES.seam; step += 1) {
      const turn = (step / SIDES.seam) * reach;
      const wander = bearing + 0.5 * (hashed(crack.seed, seam, step) - 0.5);
      const sideways = [0, 1, 2].map(
        (axis) => (first[axis] ?? 0) * Math.cos(wander) + (second[axis] ?? 0) * Math.sin(wander),
      );
      const way = [0, 1, 2].map((axis) => (heart[axis] ?? 0) * Math.cos(turn) + (sideways[axis] ?? 0) * Math.sin(turn));
      const point = surface(way as unknown as Vec3, 1.015);
      if (previous) layStroke(out, previous, point, 0.035, COLOURS.seam);
      previous = point;
    }
  }
}

/** A dark stroke from `from` to `to`, `thick` wide, laid flat to the eye from above. */
function layStroke(out: number[], from: Vec3, to: Vec3, thick: number, colour: Colour): void {
  const along = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const length = Math.hypot(along[0] ?? 0, along[1] ?? 0) || 1;
  const side: Vec3 = [(-(along[1] ?? 0) / length) * thick, ((along[0] ?? 0) / length) * thick, thick * 0.5];
  const shifted = (point: Vec3, sign: number): Vec3 => [
    point[0] + side[0] * sign,
    point[1] + side[1] * sign,
    point[2] + side[2] * sign,
  ];
  quad(out, shifted(from, -1), shifted(to, -1), shifted(to, 1), shifted(from, 1), colour);
}

/** The patch: each plant a tuft of blades with a bloom over it, gone under the ground as it is reaped. */
function layPatch(out: number[], look: NodeLook, worked: readonly WorkedPlant[]): void {
  if (look.shape?.kind !== 'patch') return;
  look.shape.plants.forEach((foot, plant) => {
    const tall = look.heights[plant] ?? COURSE_SIZES.plant;
    const shown = workedAt(worked, foot);
    const blades = 7;
    for (let blade = 0; blade < blades; blade += 1) {
      const round = ((blade + hashed(look.index, plant, blade)) / blades) * Math.PI * 2;
      const height = tall * (0.6 + 0.4 * hashed(plant, blade, look.index));
      const lean = 0.22 * height;
      const [east, south] = [Math.cos(round), Math.sin(round)];
      const base: Vec3 = [-south * 0.04, east * 0.04, 0];
      const other: Vec3 = [south * 0.04, -east * 0.04, 0];
      const tip: Vec3 = [east * lean, south * lean, height];
      face(out, placed(foot, base, shown), placed(foot, other, shown), placed(foot, tip, shown), COLOURS.blade);
    }
    // A bloom: a small diamond at the plant's top.
    const bloom = (point: Vec3) => placed(foot, [point[0], point[1], tall + point[2]], shown);
    const size = 0.09;
    const ring: Vec3[] = [
      [size, 0, 0],
      [0, size, 0],
      [-size, 0, 0],
      [0, -size, 0],
    ];
    ring.forEach((corner, place) => {
      const next = ring[(place + 1) % ring.length] ?? corner;
      face(out, bloom([0, 0, size]), bloom(corner), bloom(next), COLOURS.bloom);
      face(out, bloom([0, 0, -size]), bloom(next), bloom(corner), COLOURS.bloom);
    });
  });
}

/** A triangle lying flat on the ground, unlit, as water and mud are seen from above. */
const flat = (out: number[], first: Vec3, second: Vec3, third: Vec3, colour: Colour) => {
  for (const corner of [first, second, third]) out.push(...corner, colour[0], colour[1], colour[2], 1);
};

/** The pond at `node`: still water to its reach, a muddy rim round it and reeds at its edge, a slow glint moving over
 *  the water at `now` seconds. */
function layPond(out: number[], node: CourseNode, now: number): void {
  const reach = COURSE_SIZES.pond;
  const point = (angle: number, distance: number, rise: number): Vec3 => [
    node.x + Math.cos(angle) * distance,
    node.y + Math.sin(angle) * distance,
    rise,
  ];
  const middle: Vec3 = [node.x, node.y, POND_SURFACE_M];
  // Still water, deeper at its middle, one sheen drifting slowly round its edge: shaded at each corner, so the
  // wedges it is laid in run into one another.
  const { water, shine } = COLOURS;
  const deep = [water[0] * DEEP, water[1] * DEEP, water[2] * DEEP, 1];
  const edge = (angle: number): number[] => {
    const sheen = Math.max(0, Math.cos(angle - now * SHEEN_TURN)) ** 8 * SHEEN;
    return [...[0, 1, 2].map((channel) => water[channel] + (shine[channel] - water[channel]) * sheen), 1];
  };
  for (let side = 0; side < SIDES.pond; side += 1) {
    const [from, to] = [(side / SIDES.pond) * Math.PI * 2, ((side + 1) / SIDES.pond) * Math.PI * 2];
    out.push(...middle, ...deep, ...point(from, reach, POND_SURFACE_M), ...edge(from));
    out.push(...point(to, reach, POND_SURFACE_M), ...edge(to));
    const rim = POND_SURFACE_M * 0.5;
    flat(out, point(from, reach, rim), point(from, reach + RIM_M, rim), point(to, reach + RIM_M, rim), COLOURS.mud);
    flat(out, point(from, reach, rim), point(to, reach + RIM_M, rim), point(to, reach, rim), COLOURS.mud);
    if (hashed(node.index, side) > 0.55) {
      const foot = point(from + 0.1, reach + RIM_M * 0.3, 0);
      const tall = 0.7 + 0.6 * hashed(side, node.index);
      face(out, [foot[0] - 0.03, foot[1], 0], [foot[0] + 0.03, foot[1], 0], [foot[0], foot[1], tall], COLOURS.reed);
    }
  }
}

/** The nodes' marks as last laid, and the work they were laid for. */
export interface CourseLaid {
  key: string;
  marks: number[];
}

/** The course's nodes as marks at `now` seconds: each by its look (`looks`), worked as the act has it now
 *  (`drawn`), laid again only as their work changes (`laid` keeps them), and each pond (`ponds`); with the act's own
 *  marks, raised to the ground, as the game raises its marks off the land (`MARKS_LIFT_M`) and the course's ground is
 *  drawn flat at 0 m. */
export function courseMarks(
  looks: readonly NodeLook[],
  ponds: readonly CourseNode[],
  drawn: WorkDrawn,
  now: number,
  laid: CourseLaid,
): number[] {
  const key = JSON.stringify([drawn.worked, drawn.cracked]);
  if (key !== laid.key) {
    const marks: number[] = [];
    for (const look of looks) {
      layTree(marks, look, drawn.worked);
      layRock(marks, look, drawn.cracked);
      layPatch(marks, look, drawn.worked);
    }
    [laid.key, laid.marks] = [key, marks];
  }
  const out = [...laid.marks];
  for (const pond of ponds) layPond(out, pond, now);
  const raised = Array.from(drawn.marks);
  for (let place = 2; place < raised.length; place += MARK_FLOATS) raised[place] = (raised[place] ?? 0) + MARKS_LIFT_M;
  return [...out, ...raised];
}
