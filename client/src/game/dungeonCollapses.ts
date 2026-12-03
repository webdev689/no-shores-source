// What comes down and what clears in a dungeon, drawn as the room's snapshot says it stands
// (crates/room/src/dungeon_collapses.rs): a cracked pillar topples about its foot's edge the way it falls, quicker as it
// goes, bounces once and lies as two or three drums; a chandelier drops as its chains snap and lies bent, its candles
// out and strewn; a leaning wall of masonry tips over and breaks into its blocks; a scaffold tips and its timbers
// scatter; and rubble across a corridor, rough rock in a cave or a mine and dressed blocks elsewhere, spills low as it
// is cleared. Each is drawn the same every time from its number, over the 1.5 s a break takes (`CRUMBLE_S`).
import type { MeshBuilder } from '../models/model.ts';
import { randomFromSeed } from '../models/random.ts';
import { type Box, type DungeonLayout, SIDE_STEPS } from './dungeonLayout.ts';
import { BASE_M, COLOUR, face, HEAD_M, IRON, lookAt, ROLE } from './dungeonMesh.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** What comes down, numbered as the room numbers the breakables: rubble, then a collapse's four. */
export const RUBBLE = 4;
export const FALLS = { pillar: 5, chandelier: 6, masonry: 7, scaffold: 8 } as const;
/** How long a break takes to fall and settle, seconds. */
export const CRUMBLE_S = 1.5;
/** A collapse as the layout gives it (crates/room-wasm/src/dungeon_door.rs): its kind (`FALLS`), its room, the box a
 *  hit strikes, the side it falls to (none: straight down), the floor it crushes up to its room's ceiling, and the
 *  pillar it is among the layout's. */
export interface CollapseLaid {
  readonly kind: number;
  readonly room: number;
  readonly box: Box;
  readonly fall: number | null;
  readonly crushed: Box;
  readonly pillar: number | null;
}
/** A collapse or rubble as drawn now: its kind, its box, its number among the breakables, how far it has fallen (null
 *  standing) and, for a collapse, its number among the layout's. */
export interface Coming {
  readonly kind: number;
  readonly solid: Box;
  readonly index: number;
  readonly fallen: number | null;
  readonly prop?: number;
}

const GRAVITY = 9.8;
/** How long a pillar, a wall and a scaffold take to tip flat, how far a pillar bounces back as it lands (radians) and
 *  over how long, and how long what breaks off takes to settle where it lies (s). */
const TOPPLE_S = { pillar: 0.8, masonry: 0.7, scaffold: 0.75 } as const;
const BOUNCE = 0.06;
const BOUNCE_S = 0.22;
const SETTLE_S = 0.3;
/** How far a leaning wall leans out from its foot (radians), and how deep its foot stands off its wall (m). */
const LEAN = 0.083;
const SLAB_FOOT_M = 0.55;
/** A chandelier's ring: its radius, how high its iron band stands over its bottom, and its candles (m). */
const RING_M = 0.6;
const RING_RISE_M = 0.08;
const CANDLES = 8;
const CANDLE_M = 0.12;
/** The rubble's stones: their courses up the heap, and the most they lie at once cleared (m). */
const COURSES = 5;
const SPILL_M = 0.25;

const ease = (share: number) => Math.min(1, Math.max(0, share));
const plus = (one: Point, other: Point, times = 1): Point => [
  one[0] + other[0] * times,
  one[1] + other[1] * times,
  one[2] + other[2] * times,
];
const cross = (one: Point, other: Point): Point => [
  one[1] * other[2] - one[2] * other[1],
  one[2] * other[0] - one[0] * other[2],
  one[0] * other[1] - one[1] * other[0],
];
const unit = (vector: Point): Point => {
  const length = Math.hypot(...vector) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
};

/** A bar from `from` to `to`, `half` across each way: a stone, a drum, a timber or a link, its ends closed; `side` the
 *  way its first half runs (level across it unless given). */
export function bar(
  mesh: MeshBuilder,
  picture: Picture,
  [from, to]: readonly [Point, Point],
  half: readonly [number, number],
  side?: Point,
): void {
  const along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
  const level = Math.hypot(along[0], along[1]) > 1e-6 ? unit([-along[1], along[0], 0]) : ([1, 0, 0] as Point);
  const one = side ? unit(side) : level;
  const other = unit(cross(one, along));
  const top = Math.max(from[2], to[2]) + half[0] + half[1];
  const corner = (end: Point, first: number, second: number) =>
    plus(plus(end, one, first * half[0]), other, second * half[1]);
  const ring = (end: Point): Point[] => [
    corner(end, -1, -1),
    corner(end, 1, -1),
    corner(end, 1, 1),
    corner(end, -1, 1),
  ];
  const [near, far] = [ring(from), ring(to)];
  for (let edge = 0; edge < 4; edge += 1) {
    const next = (edge + 1) % 4;
    const corners = [near[edge]!, near[next]!, far[next]!, far[edge]!];
    const middle = plus(plus(corners[0]!, corners[2]!), [0, 0, 0]);
    const centre = plus(from, to);
    face(mesh, picture, corners, unit([middle[0] - centre[0], middle[1] - centre[1], middle[2] - centre[2]]), top);
  }
  face(mesh, picture, near, [-along[0], -along[1], -along[2]], top);
  face(mesh, picture, far, along, top);
}

/** An irregular stone or shard at `middle`, `size` across, deep and high, turned `turn` about the upright: a box whose
 *  every corner is pushed in or out a little, so no two read alike and none reads as a box. */
export function stone(
  mesh: MeshBuilder,
  picture: Picture,
  middle: Point,
  size: Point,
  turn: number,
  draw: () => number,
): void {
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)];
  const corner = (east: number, south: number, up: number): Point => {
    const [along, out, rise] = [east, south, up].map(
      (sign, axis) => (sign * (size[axis] ?? 0) * (0.75 + draw() * 0.5)) / 2,
    );
    return [
      middle[0] + (along ?? 0) * cosine - (out ?? 0) * sine,
      middle[1] + (along ?? 0) * sine + (out ?? 0) * cosine,
      middle[2] + (rise ?? 0),
    ];
  };
  const [bottomOne, bottomTwo, bottomThree, bottomFour, topOne, topTwo, topThree, topFour] = [
    corner(-1, -1, -1),
    corner(1, -1, -1),
    corner(1, 1, -1),
    corner(-1, 1, -1),
    corner(-1, -1, 1),
    corner(1, -1, 1),
    corner(1, 1, 1),
    corner(-1, 1, 1),
  ];
  const side = (corners: readonly Point[], normal: Point) => face(mesh, picture, corners, normal, middle[2] + size[2]);
  side([bottomOne, bottomTwo, topTwo, topOne], [-sine, -cosine, 0]);
  side([bottomThree, bottomFour, topFour, topThree], [sine, cosine, 0]);
  side([bottomFour, bottomOne, topOne, topFour], [-cosine, -sine, 0]);
  side([bottomTwo, bottomThree, topThree, topTwo], [cosine, sine, 0]);
  side([topOne, topTwo, topThree, topFour], [0, 0, 1]);
}

/** A tipping thing's frame: the edge of its foot it turns about, the level way it falls, and how far it has turned. A
 *  point in its own measure (along its fall from that edge, across it, up) is where `at` puts it. */
interface Tipping {
  readonly pivot: Point;
  readonly fall: readonly [number, number];
  readonly angle: number;
}

function at({ pivot, fall, angle }: Tipping, [along, across, up]: Point): Point {
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
  const [out, rise] = [along * cosine + up * sine, -along * sine + up * cosine];
  return [pivot[0] + fall[0] * out - fall[1] * across, pivot[1] + fall[1] * out + fall[0] * across, pivot[2] + rise];
}

/** A block from `low` to `high` in a tipping frame's own measure, drawn as it has turned. */
function tippedBlock(mesh: MeshBuilder, picture: Picture, tip: Tipping, low: Point, high: Point): void {
  const middle = (axis: number) => ((low[axis] ?? 0) + (high[axis] ?? 0)) / 2;
  const from = at(tip, [middle(0), middle(1), low[2]]);
  const to = at(tip, [middle(0), middle(1), high[2]]);
  const across: Point = [-tip.fall[1], tip.fall[0], 0];
  bar(mesh, picture, [from, to], [(high[1] - low[1]) / 2, (high[0] - low[0]) / 2], across);
}

/** How far a tipping thing has turned `seconds` after it broke, from `lean`: quicker as it goes, flat at `topple`,
 *  then a bounce back as it lands; and how far past its landing it is (s, 0 before). */
function turned(seconds: number, topple: number, lean = 0, bounce = 0): { angle: number; landed: number } {
  if (seconds < topple) return { angle: lean + (Math.PI / 2 - lean) * (seconds / topple) ** 2, landed: 0 };
  const landed = seconds - topple;
  const back = landed < BOUNCE_S ? bounce * Math.sin((Math.PI * landed) / BOUNCE_S) : 0;
  return { angle: Math.PI / 2 - back, landed };
}

/** A dark seam up a standing face, zigzagging from near its foot to near its head, just proud of it. */
function seam(mesh: MeshBuilder, tip: Tipping, plane: number, from: number, [low, high]: readonly [number, number]) {
  const draw = randomFromSeed(Math.round(Math.abs(tip.pivot[0] * 131 + tip.pivot[1] * 977 + from * 17))).next;
  let [across, up] = [from, low];
  const normal = at({ ...tip, pivot: [0, 0, 0] }, [-1, 0, 0]);
  for (let bend = 1; bend <= 7; bend += 1) {
    const [next, nextUp] = [across + (draw() - 0.5) * 0.18, low + ((high - low) * bend) / 7];
    const width = 0.025 * (1 - bend / 9);
    const corners = [
      at(tip, [plane, across - width, up]),
      at(tip, [plane, across + width, up]),
      at(tip, [plane, next + width * 0.8, nextUp]),
      at(tip, [plane, next - width * 0.8, nextUp]),
    ];
    face(mesh, [COLOUR.crack, 0], corners, normal, high);
    [across, up] = [next, nextUp];
  }
}

/** A pillar: standing, cracked on the face it is struck from; toppling about its foot's edge; or lying as its
 *  drums. */
function pillar(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  collapse: CollapseLaid,
  index: number,
  seconds: number | null,
) {
  const [minX, minY, maxX, maxY, floor, top] = collapse.box;
  const [half, tall] = [(maxX - minX) / 2, top - floor];
  const fall = SIDE_STEPS[collapse.fall ?? 0] ?? [1, 0];
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, floor];
  const pivot = plus(middle, [fall[0], fall[1], 0], half);
  const look = lookAt(layout, cellAt(layout, middle));
  const [trim, shaft]: Picture[] = [
    [look.set, ROLE.trim],
    [look.set, look.wall],
  ];
  const { angle, landed } = seconds === null ? { angle: 0, landed: 0 } : turned(seconds, TOPPLE_S.pillar, 0, BOUNCE);
  const tip = { pivot, fall, angle };
  const draw = randomFromSeed(6_133 + index * 29).next;
  // Lying, it breaks into two or three drums that slide a little apart along the way it fell.
  const drums = landed > 0 ? 2 + Math.floor(draw() * 2) : 1;
  const apart = ease(landed / SETTLE_S);
  for (let drum = 0; drum < drums; drum += 1) {
    const [low, high] = [(tall * drum) / drums, (tall * (drum + 1)) / drums];
    const slide = drum * 0.09 * apart;
    const shift: Tipping = { ...tip, pivot: plus(pivot, [fall[0], fall[1], 0], slide) };
    const bands: [number, number, Picture][] = [
      [Math.max(low, 0), Math.min(high, BASE_M), trim],
      [Math.max(low, BASE_M), Math.min(high, tall - HEAD_M), shaft],
      [Math.max(low, tall - HEAD_M), Math.min(high, tall), trim],
    ];
    const gap = drum > 0 ? 0.02 : 0;
    for (const [from, to, picture] of bands)
      if (to > from + gap) tippedBlock(mesh, picture, shift, [-2 * half, -half, from + gap], [0, half, to]);
  }
  if (seconds === null) {
    for (const across of [-0.3, 0.25]) seam(mesh, tip, -2 * half - 0.004, across * half, [0.25 * tall, 0.8 * tall]);
  }
}

/** A chandelier: hanging on its chains, its candles burning (`dungeonLight.ts` lights them); dropping as they snap;
 *  or lying bent, its candles strewn. */
function chandelier(mesh: MeshBuilder, collapse: CollapseLaid, index: number, seconds: number | null): void {
  const [minX, minY, maxX, maxY, bottom] = collapse.box;
  const [floor, ceiling] = [collapse.crushed[4], collapse.crushed[5]];
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, bottom + RING_RISE_M];
  const drop = middle[2] - floor - 0.03;
  const flown = seconds ?? 0;
  const landS = Math.sqrt((2 * drop) / GRAVITY);
  const down = Math.min(drop, 0.5 * GRAVITY * flown * flown);
  const lying = ease((flown - landS) / 0.12);
  const draw = randomFromSeed(2_087 + index * 41).next;
  const segments = 12;
  // Landed, the band buckles: each joint pushed in or out and up a little, the whole ring tipped to one side.
  const tilt = (draw() - 0.5) * 0.3 * lying;
  const joint = (nth: number): Point => {
    const turn = (nth / segments) * Math.PI * 2;
    const radius = RING_M * (1 + (draw() - 0.5) * 0.3 * lying);
    const [x, y] = [Math.cos(turn) * radius, Math.sin(turn) * radius];
    return [middle[0] + x, middle[1] + y, middle[2] - down + (draw() * 0.1 + x * tilt) * lying];
  };
  const joints = Array.from({ length: segments }, (_unused, nth) => joint(nth));
  joints.forEach((one, nth) => bar(mesh, IRON, [one, joints[(nth + 1) % segments]!], [0.022, 0.03]));
  // Its chains run from the ring to the hook in the ceiling; snapped, they fall with it and lie coiled on it.
  for (let chain = 0; chain < 4; chain += 1) {
    const from = joints[chain * 3]!;
    const hook: Point = [middle[0], middle[1], ceiling - 0.05 - down];
    const to: Point = lying > 0 ? plus(from, [(middle[0] - from[0]) * 0.6, (middle[1] - from[1]) * 0.6, 0.02]) : hook;
    bar(mesh, IRON, [from, to], [0.012, 0.012]);
  }
  for (let candle = 0; candle < CANDLES; candle += 1) {
    const foot = joints[Math.floor((candle * segments) / CANDLES)]!;
    const thrown = draw() * Math.PI * 2;
    const out = (0.3 + draw() * 0.6) * lying;
    // Strewn, each lies on its side near where it fell.
    const lies: Point = [foot[0] + Math.cos(thrown) * out, foot[1] + Math.sin(thrown) * out, floor + 0.025];
    const from = lying > 0 ? lies : plus(foot, [0, 0, 0.03]);
    const to =
      lying > 0
        ? plus(lies, [Math.sin(thrown) * CANDLE_M, -Math.cos(thrown) * CANDLE_M, 0])
        : plus(from, [0, 0, CANDLE_M]);
    bar(mesh, [COLOUR.wax, 0], [from, to], [0.022, 0.022]);
  }
}

/** Where a chandelier's candles burn while it hangs, each candle's tip (`dungeonLight.ts`). */
export function candleTips(collapse: CollapseLaid): Point[] {
  const [minX, minY, maxX, maxY, bottom] = collapse.box;
  return Array.from({ length: CANDLES }, (_unused, candle) => {
    const turn = ((Math.floor((candle * 12) / CANDLES) / 12) * Math.PI * 2) as number;
    const [x, y] = [(minX + maxX) / 2 + Math.cos(turn) * RING_M, (minY + maxY) / 2 + Math.sin(turn) * RING_M];
    return [x, y, bottom + RING_RISE_M + 0.03 + CANDLE_M + 0.04] as Point;
  });
}

/** A leaning wall or a scaffold: the pieces it is made of in its own measure (along its fall from its foot's outer
 *  edge, across it, up), each a block or a timber. */
function piecesOf(collapse: CollapseLaid, draw: () => number): { low: Point; high: Point }[] {
  const [minX, minY, maxX, maxY, floor, top] = collapse.box;
  const fall = SIDE_STEPS[collapse.fall ?? 0] ?? [1, 0];
  const long = fall[0] === 0 ? maxX - minX : maxY - minY;
  const [tall, half] = [top - floor, long / 2];
  const pieces: { low: Point; high: Point }[] = [];
  if (collapse.kind === FALLS.masonry) {
    // Courses of blocks, each course's joints staggered from the one under it.
    for (let course = 0; course < 6; course += 1) {
      const [low, high] = [(tall * course) / 6, (tall * (course + 1)) / 6];
      let across = -half + (course % 2 === 0 ? 0 : 0.35);
      const edges = [-half];
      while (across + 0.5 < half) {
        across += 0.6 + draw() * 0.3;
        if (across < half - 0.3) edges.push(across);
      }
      edges.push(half);
      for (let joint = 1; joint < edges.length; joint += 1)
        pieces.push({
          low: [-SLAB_FOOT_M, edges[joint - 1]! + 0.01, low + 0.01],
          high: [0, edges[joint]! - 0.01, high],
        });
    }
    return pieces;
  }
  // A scaffold: posts at its ends and middle, front and back, rails along it, a deck at half its height and at its
  // head, and a brace across its face.
  const deep = 0.8;
  for (const across of [-half + 0.12, 0, half - 0.12])
    for (const along of [-deep + 0.1, -0.08])
      pieces.push({ low: [along - 0.07, across - 0.07, 0], high: [along + 0.07, across + 0.07, tall] });
  for (const up of [tall / 2, tall - 0.1]) {
    for (const along of [-deep + 0.1, -0.08])
      pieces.push({ low: [along - 0.05, -half + 0.05, up - 0.12], high: [along + 0.05, half - 0.05, up] });
    for (let plank = 0; plank < 3; plank += 1) {
      const across = -half + 0.25 + plank * ((long - 0.5) / 2);
      pieces.push({ low: [-deep + 0.04, across - 0.14, up], high: [-0.02, across + 0.14, up + 0.04] });
    }
  }
  return pieces;
}

/** A leaning wall of masonry or a scaffold: standing, tipping out over its foot's outer edge, or broken up and lying
 *  where it fell. */
function slab(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  collapse: CollapseLaid,
  index: number,
  seconds: number | null,
  wood: Picture,
) {
  const [minX, minY, maxX, maxY, floor] = collapse.box;
  const fall = SIDE_STEPS[collapse.fall ?? 0] ?? [1, 0];
  const masonry = collapse.kind === FALLS.masonry;
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, floor];
  // Its wall's face lies behind its box, the way from which it falls.
  const deep = Math.abs(fall[0]) * (maxX - minX) + Math.abs(fall[1]) * (maxY - minY);
  const face = plus(middle, [fall[0], fall[1], 0], -deep / 2);
  const foot = masonry ? SLAB_FOOT_M : deep;
  const pivot = plus(face, [fall[0], fall[1], 0], foot);
  const look = lookAt(layout, cellAt(layout, middle));
  const picture: Picture = masonry ? [look.set, look.wall] : wood;
  const lean = masonry ? LEAN : 0.03;
  const { angle, landed } =
    seconds === null
      ? { angle: lean, landed: 0 }
      : turned(seconds, masonry ? TOPPLE_S.masonry : TOPPLE_S.scaffold, lean, masonry ? 0 : BOUNCE / 2);
  const tip = { pivot, fall, angle };
  const draw = randomFromSeed(8_317 + index * 23).next;
  const pieces = piecesOf(collapse, draw);
  const settle = ease(landed / SETTLE_S);
  for (const { low, high } of pieces) {
    if (landed <= 0) {
      tippedBlock(mesh, picture, tip, low, high);
      continue;
    }
    // Landed, each piece breaks away: out along the fall and to the side, turned, coming to lie on the floor.
    const flat = at({ ...tip, angle: Math.PI / 2 }, [
      (low[0] + high[0]) / 2,
      (low[1] + high[1]) / 2,
      (low[2] + high[2]) / 2,
    ]);
    const [out, aside, spin] = [draw() * 0.6, (draw() - 0.5) * 0.7, (draw() - 0.5) * (masonry ? 0.8 : 1.6)];
    const size: Point = [high[2] - low[2], high[1] - low[1], high[0] - low[0]];
    const rest: Point = [
      flat[0] + (fall[0] * out - fall[1] * aside) * settle,
      flat[1] + (fall[1] * out + fall[0] * aside) * settle,
      floor + Math.min(size[0], size[1], size[2]) / 2 + Math.max(0, flat[2] - floor - 0.3) * (1 - settle),
    ];
    const heading = Math.atan2(fall[1], fall[0]) + spin * settle;
    if (masonry) stone(mesh, picture, rest, size, heading, draw);
    else {
      const [length, across] = size[0] >= size[1] ? [size[0], size[1]] : [size[1], size[0]];
      const turn = size[0] >= size[1] ? heading : heading + Math.PI / 2;
      const along: Point = [(Math.cos(turn) * length) / 2, (Math.sin(turn) * length) / 2, 0];
      bar(mesh, picture, [plus(rest, along, -1), plus(rest, along)], [across / 2, Math.min(size[2], across) / 2]);
    }
  }
}

/** Rubble across a corridor: a heap of rough rock in a cave or a mine and of dressed blocks elsewhere, wall to wall
 *  and up past a body's head; cleared, its stones tumble from the top down and spill low along the corridor. */
function rubble(mesh: MeshBuilder, layout: DungeonLayout, heap: Box, index: number, seconds: number | null): void {
  const [minX, minY, maxX, maxY, floor, top] = heap;
  const cell = cellAt(layout, [(minX + maxX) / 2, (minY + maxY) / 2, floor]);
  const look = lookAt(layout, cell);
  const style = layout.looks[layout.cellLooks[cell] ?? 0]?.style;
  const rough = style === 'caverns' || style === 'mines';
  const picture: Picture = [look.set, rough ? look.wall : ROLE.trim];
  // The corridor runs east and west where rock lies north of it, else north and south.
  const column = cell % layout.columns;
  const row = Math.floor(cell / layout.columns) % layout.rows;
  const plane = cell - (cell % (layout.columns * layout.rows));
  const north = row > 0 ? (layout.cells[plane + (row - 1) * layout.columns + column] ?? -2) : -2;
  const along: readonly [number, number] = north === -2 ? [1, 0] : [0, 1];
  const draw = randomFromSeed(5_381 + index * 37).next;
  const [wide, deep, tall] = [maxX - minX, maxY - minY, top - floor];
  for (let course = 0; course < COURSES; course += 1) {
    const inset = course * 0.22;
    const count = Math.max(1, 4 - Math.floor(course * 0.7));
    const high = tall / COURSES;
    for (let row = 0; row < count; row += 1)
      for (let column = 0; column < count; column += 1) {
        const size: Point = [0.55 + draw() * 0.45, 0.5 + draw() * 0.4, high * (1.05 + draw() * 0.35)];
        const placed: Point = [
          minX + inset + ((wide - 2 * inset) * (column + 0.5)) / count + (draw() - 0.5) * 0.2,
          minY + inset + ((deep - 2 * inset) * (row + 0.5)) / count + (draw() - 0.5) * 0.2,
          floor + high * (course + 0.5),
        ];
        const turn = (draw() - 0.5) * (rough ? Math.PI : 0.5);
        // Cleared, the top courses fall first, each tumbling out along the corridor to lie low.
        const delay = ((COURSES - 1 - course) / COURSES) * 0.3 + draw() * 0.08;
        const flown = Math.max(0, (seconds ?? 0) - delay);
        const restUp = floor + Math.min(SPILL_M, size[2] / 3) / 2;
        const landS = Math.sqrt((2 * Math.max(0, placed[2] - restUp)) / GRAVITY);
        const share = seconds === null ? 0 : landS > 0 ? ease(flown / landS) : 1;
        const out = (draw() - 0.5) * 3.2 * share;
        const lowered: Point = [
          size[0],
          size[1],
          seconds === null ? size[2] : size[2] + (Math.min(SPILL_M, size[2] / 3) - size[2]) * share,
        ];
        const middle: Point = [
          placed[0] + along[0] * out,
          placed[1] + along[1] * out,
          Math.max(restUp, placed[2] - 0.5 * GRAVITY * flown * flown),
        ];
        if (rough) stone(mesh, picture, middle, lowered, turn + share * draw(), draw);
        else {
          const half: Point = [(Math.cos(turn) * lowered[0]) / 2, (Math.sin(turn) * lowered[0]) / 2, 0];
          bar(mesh, picture, [plus(middle, half, -1), plus(middle, half)], [lowered[1] / 2, lowered[2] / 2]);
        }
      }
  }
}

/** The cell a point lies in, on the storey whose floor lies nearest under it. */
function cellAt(layout: DungeonLayout, [x, y, z]: Point): number {
  const floors = layout.floors ?? [0];
  const storey = floors.reduce(
    (best, floor, index) => (Math.abs(floor - z) < Math.abs((floors[best] ?? 0) - z) ? index : best),
    0,
  );
  return (
    storey * layout.columns * layout.rows + Math.floor(y / layout.cell) * layout.columns + Math.floor(x / layout.cell)
  );
}

/** Rubble or a collapse as drawn now, into `mesh`; `wood` the timber a scaffold is built of. */
export function comingMesh(mesh: MeshBuilder, layout: DungeonLayout, shown: Coming, wood: Picture): void {
  const seconds = shown.fallen === null ? null : shown.fallen * CRUMBLE_S;
  if (shown.kind === RUBBLE) return rubble(mesh, layout, shown.solid, shown.index, seconds);
  const collapse = shown.prop === undefined ? undefined : layout.collapses?.[shown.prop];
  if (!collapse) return;
  if (collapse.kind === FALLS.pillar) pillar(mesh, layout, collapse, shown.index, seconds);
  else if (collapse.kind === FALLS.chandelier) chandelier(mesh, collapse, shown.index, seconds);
  else slab(mesh, layout, collapse, shown.index, seconds, wood);
}

/** The pillars a collapse is, by their number among the layout's: drawn as it stands each frame, not with the rest. */
export function fallingPillars(layout: DungeonLayout): Set<number> {
  return new Set((layout.collapses ?? []).flatMap((collapse) => (collapse.pillar === null ? [] : [collapse.pillar])));
}

/** When a collapse lands, seconds after it broke: where its dust rises and the ground shakes. */
export function landsAfter(collapse: CollapseLaid): number {
  if (collapse.kind === FALLS.pillar) return TOPPLE_S.pillar;
  if (collapse.kind === FALLS.masonry) return TOPPLE_S.masonry;
  if (collapse.kind === FALLS.scaffold) return TOPPLE_S.scaffold;
  return Math.sqrt((2 * (collapse.box[4] + RING_RISE_M - collapse.crushed[4])) / GRAVITY);
}

/** Each breakable as its dust rises (combat/breakDust.ts): a collapse's over the floor it crushes, from when it lands,
 *  the rest as they are. */
export function dustOf<Shown extends Coming>(layout: DungeonLayout, shown: readonly Shown[]): readonly Coming[] {
  return shown.map((each) => {
    const collapse = each.kind > RUBBLE && each.prop !== undefined ? layout.collapses?.[each.prop] : undefined;
    if (!collapse || each.fallen === null) return each;
    const lands = landsAfter(collapse) / CRUMBLE_S;
    const [minX, minY, maxX, maxY, floor] = collapse.crushed;
    const fallen = each.fallen >= 1 ? 1 : Math.max(0, (each.fallen - lands) / (1 - lands));
    return { ...each, solid: [minX, minY, maxX, maxY, floor, floor + 2] as const, fallen };
  });
}
