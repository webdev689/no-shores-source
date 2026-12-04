// What comes down in a dungeon, drawn as the room's snapshot says it stands (crates/room/src/dungeon_collapses.rs): a
// cracked pillar topples about its foot's edge the way it falls, quicker as it goes, bounces once and lies as two or
// three drums; a chandelier drops as its chains snap and lies bent, its candles out and strewn; a leaning wall of
// masonry tips over and breaks into its blocks; a scaffold tips and its timbers scatter. Each is drawn the same every
// time from its number, over the 1.5 s a break takes (`CRUMBLE_S`); one down already when first heard lies where it
// fell. Rubble is dungeonRubble.ts's.
import type { MeshBuilder } from '../models/model.ts';
import { randomFromSeed } from '../models/random.ts';
import type { Cc0, Motion } from './dungeonCc0.ts';
import { cc0Drum, cc0Leaning, cc0Ring } from './dungeonCc0Rooms.ts';
import { type Box, type DungeonLayout, SIDE_STEPS } from './dungeonLayout.ts';
import type { CollapseLaid } from './dungeonPieces.ts';
import { BASE_M, COLOUR, face, HEAD_M, IRON, lookAt, ROLE } from './dungeonMesh.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** What comes down, numbered as the room numbers the breakables: rubble, then a collapse's four. */
export const RUBBLE = 4;
export const FALLS = { pillar: 5, chandelier: 6, masonry: 7, scaffold: 8 } as const;
/** How long a break takes to fall and settle, seconds. */
export const CRUMBLE_S = 1.5;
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
const TOPPLE_S = { pillar: 0.8, masonry: 0.6, scaffold: 0.65 } as const;
const BOUNCE = 0.06;
const BOUNCE_S = 0.22;
const SETTLE_S = 0.3;
/** How far a leaning wall leans out from its foot (radians), how deep its foot stands off its wall, and how far short
 *  of the floor it crushes its head is when it breaks up (m). */
const LEAN = 0.083;
const SLAB_FOOT_M = 0.55;
const BREAK_SPARE_M = 0.35;
/** A chandelier's ring: its radius, how high its iron band stands over its bottom, its candles (m), how long it takes
 *  to drop to the floor and to buckle there (s). */
const RING_M = 0.65;
const RING_RISE_M = 0.08;
const CANDLES = 8;
const CANDLE_M = 0.12;
const DROP_S = 0.45;
/** How tall a candle's flame burns, as a fixture's candles' (`dungeonFixtures.ts`). */
const CANDLE_FLAME_M = 0.09;
const BUCKLE_S = 0.12;
/** How hard a collapse shakes the view as it lands (0 to 1), how far off it is felt (m) and for how long (s). */
const TREMOR = 0.35;
const TREMOR_M = 12;
const TREMOR_S = 0.3;

export const ease = (share: number) => Math.min(1, Math.max(0, share));
export const plus = (one: Point, other: Point, times = 1): Point => [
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
  side([bottomOne, bottomTwo, topTwo, topOne], [sine, -cosine, 0]);
  side([bottomThree, bottomFour, topFour, topThree], [-sine, cosine, 0]);
  side([bottomFour, bottomOne, topOne, topFour], [-cosine, -sine, 0]);
  side([bottomTwo, bottomThree, topThree, topTwo], [cosine, sine, 0]);
  side([topOne, topTwo, topThree, topFour], [0, 0, 1]);
}

/** A tipping thing's frame: the edge of its foot it turns about, the level way it falls, and how far it has turned. A
 *  point in its own measure (along its fall from that edge, across it, up) is where `tipped` puts it. */
interface Tipping {
  readonly pivot: Point;
  readonly fall: readonly [number, number];
  readonly angle: number;
}

function tipped({ pivot, fall, angle }: Tipping, [along, across, up]: Point): Point {
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
  const [out, rise] = [along * cosine + up * sine, -along * sine + up * cosine];
  return [pivot[0] + fall[0] * out - fall[1] * across, pivot[1] + fall[1] * out + fall[0] * across, pivot[2] + rise];
}

/** A tipping frame as a move from its own measure into the dungeon (`dungeonCc0.ts`). */
function motionOf(tip: Tipping): Motion {
  const origin = tipped(tip, [0, 0, 0]);
  const way = (point: Point) => plus(tipped(tip, point), origin, -1);
  return { origin, x: way([1, 0, 0]), y: way([0, 1, 0]), z: way([0, 0, 1]) };
}

/** A block from `low` to `high` in a tipping frame's own measure, drawn as it has turned. */
function tippedBlock(mesh: MeshBuilder, picture: Picture, tip: Tipping, low: Point, high: Point): void {
  const middle = (axis: number) => ((low[axis] ?? 0) + (high[axis] ?? 0)) / 2;
  const from = tipped(tip, [middle(0), middle(1), low[2]]);
  const to = tipped(tip, [middle(0), middle(1), high[2]]);
  const across: Point = [-tip.fall[1], tip.fall[0], 0];
  bar(mesh, picture, [from, to], [(high[1] - low[1]) / 2, (high[0] - low[0]) / 2], across);
}

/** How far a toppling pillar has turned `seconds` after it broke: quicker as it goes, flat at its TOPPLE_S, then a
 *  bounce back as it lands; and how far past its landing it is (s, 0 before). */
function turned(seconds: number): { angle: number; landed: number } {
  const topple = TOPPLE_S.pillar;
  if (seconds < topple) return { angle: (Math.PI / 2) * (seconds / topple) ** 2, landed: 0 };
  const landed = seconds - topple;
  const back = landed < BOUNCE_S ? BOUNCE * Math.sin((Math.PI * landed) / BOUNCE_S) : 0;
  return { angle: Math.PI / 2 - back, landed };
}

/** A dark seam up a standing face at `plane` along its fall, facing back from it (-1) or toward it (1), zigzagging
 *  from `low` to `high` and never past `edge` either side of its middle, just proud of it. */
function seam(
  mesh: MeshBuilder,
  tip: Tipping,
  [plane, facing, edge]: readonly [number, number, number],
  from: number,
  [low, high]: readonly [number, number],
) {
  const draw = randomFromSeed(Math.round(Math.abs(tip.pivot[0] * 131 + tip.pivot[1] * 977 + from * 17 + facing))).next;
  let [across, up] = [from, low];
  const normal = tipped({ ...tip, pivot: [0, 0, 0] }, [facing, 0, 0]);
  for (let bend = 1; bend <= 7; bend += 1) {
    const width = 0.025 * (1 - bend / 9);
    const wandered = across + (draw() - 0.5) * 0.18;
    const [next, nextUp] = [Math.min(edge - width, Math.max(width - edge, wandered)), low + ((high - low) * bend) / 7];
    const corners = [
      tipped(tip, [plane, across - width, up]),
      tipped(tip, [plane, across + width, up]),
      tipped(tip, [plane, next + width * 0.8, nextUp]),
      tipped(tip, [plane, next - width * 0.8, nextUp]),
    ];
    face(mesh, [COLOUR.crack, 0], corners, normal, high);
    [across, up] = [next, nextUp];
  }
}

/** A pillar: standing, cracked on the faces toward and away from its fall; toppling about its foot's edge; or lying
 *  as its drums, cut from the broken pillar of the CC0 picks where `cc0` has come. */
function pillar(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  collapse: CollapseLaid,
  [index, seconds]: readonly [number, number | null],
  cc0: Cc0 | null,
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
  const { angle, landed } = seconds === null ? { angle: 0, landed: 0 } : turned(seconds);
  const tip = { pivot, fall, angle };
  const draw = randomFromSeed(6_133 + index * 29).next;
  // Lying, it breaks into two or three drums that slide a little apart along the way it fell.
  const drums = landed > 0 ? 2 + Math.floor(draw() * 2) : 1;
  const apart = ease(landed / SETTLE_S);
  for (let drum = 0; drum < drums; drum += 1) {
    const [low, high] = [(tall * drum) / drums, (tall * (drum + 1)) / drums];
    // The head's drum lies where it fell, at the crushed floor's far end; those under it slide back toward the foot.
    const slide = -(drums - 1 - drum) * 0.09 * apart;
    const shift: Tipping = { ...tip, pivot: plus(pivot, [fall[0], fall[1], 0], slide) };
    const lying = [
      [-2 * half, -half, low + (drum > 0 ? 0.02 : 0)],
      [0, half, high],
    ] as const;
    if (landed > 0 && cc0Drum(mesh, cc0, look, motionOf(shift), lying, [drum, drums])) continue;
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
    for (const across of [-0.3, 0.25]) {
      seam(mesh, tip, [-2 * half - 0.004, -1, half], across * half, [0.25 * tall, 0.8 * tall]);
      seam(mesh, tip, [0.004, 1, half], -across * half, [0.2 * tall, 0.75 * tall]);
    }
  }
}

/** A chandelier: hanging on its chains, its candles burning (`dungeonLight.ts` lights them); dropping as they snap;
 *  or lying bent, its candles strewn; its ring and chains the CC0 picks' iron ring where `cc0` has come. */
function chandelier(mesh: MeshBuilder, collapse: CollapseLaid, index: number, seconds: number | null, cc0: Cc0 | null) {
  const [minX, minY, maxX, maxY, bottom] = collapse.box;
  const [floor, ceiling] = [collapse.crushed[4], collapse.crushed[5]];
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, bottom + RING_RISE_M];
  const drop = middle[2] - floor - 0.03;
  // It drops quicker as it goes, as though from higher, so it lands in DROP_S whatever its room's height.
  const flown = seconds ?? 0;
  const down = drop * ease(flown / DROP_S) ** 2;
  const lying = seconds === null ? 0 : ease((flown - DROP_S) / BUCKLE_S);
  const draw = randomFromSeed(2_087 + index * 41).next;
  const segments = 12;
  // Landed, the band buckles: each joint pushed in or out and up a little, the whole ring lifted on one side.
  const tilt = (draw() - 0.5) * 0.3 * lying;
  const lift = (x: number) => Math.max(0, x * Math.sign(tilt) + RING_M) * Math.abs(tilt);
  const joint = (nth: number): Point => {
    const turn = (nth / segments) * Math.PI * 2;
    const radius = RING_M * (1 + (draw() - 0.5) * 0.3 * lying);
    const [x, y] = [Math.cos(turn) * radius, Math.sin(turn) * radius];
    return [middle[0] + x, middle[1] + y, middle[2] - down + draw() * 0.1 * lying + lift(x) * lying];
  };
  const joints = Array.from({ length: segments }, (_unused, nth) => joint(nth));
  const worn = cc0Ring(mesh, cc0, collapse, RING_M, { down, lying, tilt });
  // Worn, it hangs from the ring's own chains, and on from where they end to its hook.
  if (worn !== null && lying <= 0 && worn < ceiling - 0.05)
    bar(
      mesh,
      IRON,
      [
        [middle[0], middle[1], worn - down],
        [middle[0], middle[1], ceiling - 0.05 - down],
      ],
      [0.012, 0.012],
    );
  if (worn === null) joints.forEach((one, nth) => bar(mesh, IRON, [one, joints[(nth + 1) % segments]!], [0.022, 0.03]));
  // Its chains run from the ring to the hook in the ceiling; snapped, they fall with it and lie coiled on it.
  for (let chain = 0; chain < 4 && worn === null; chain += 1) {
    const from = joints[chain * 3]!;
    const hook: Point = [middle[0], middle[1], ceiling - 0.05 - down];
    const to: Point = lying > 0 ? plus(from, [(middle[0] - from[0]) * 0.6, (middle[1] - from[1]) * 0.6, 0.02]) : hook;
    bar(mesh, IRON, [from, to], [0.012, 0.012]);
  }
  for (let candle = 0; candle < CANDLES; candle += 1) {
    const foot = joints[Math.floor((candle * segments) / CANDLES)]!;
    const thrown = draw() * Math.PI * 2;
    const out = (0.25 + draw() * 0.45) * lying;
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

/** Where a chandelier's candles burn while it hangs, each candle's tip, where its flame stands (`dungeonLight.ts`). */
export function candleTips(collapse: CollapseLaid): Point[] {
  const [minX, minY, maxX, maxY, bottom] = collapse.box;
  return Array.from({ length: CANDLES }, (_unused, candle) => {
    const turn = (Math.floor((candle * 12) / CANDLES) / 12) * Math.PI * 2;
    const [x, y] = [(minX + maxX) / 2 + Math.cos(turn) * RING_M, (minY + maxY) / 2 + Math.sin(turn) * RING_M];
    return [x, y, bottom + RING_RISE_M + 0.03 + CANDLE_M] as Point;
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

/** A leaning wall of masonry or a scaffold: standing; tipping out over its foot's outer edge, quicker as it goes,
 *  until it breaks up; its pieces tumbling to the floor from where each was as it broke; lying where they fell, all
 *  within the floor it crushes. */
function slab(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  collapse: CollapseLaid,
  index: number,
  seconds: number | null,
  [wood, cc0]: readonly [Picture, Cc0 | null],
) {
  const { masonry, fall, floor, tip, breaks, crushed } = slabOf(collapse);
  const cell = cellAt(layout, tip.pivot);
  const look = lookAt(layout, cell);
  const picture: Picture = masonry ? [look.set, look.wall] : wood;
  const style = layout.looks[layout.cellLooks[cell] ?? 0]?.style ?? layout.style;
  const topple = masonry ? TOPPLE_S.masonry : TOPPLE_S.scaffold;
  const draw = randomFromSeed(8_317 + index * 23).next;
  const pieces = piecesOf(collapse, draw);
  if (seconds === null || seconds < topple) {
    const share = seconds === null ? 0 : seconds / topple;
    const leaning = { ...tip, angle: tip.angle + (breaks - tip.angle) * share * share };
    const least = (axis: number) => Math.min(...pieces.map((piece) => piece.low[axis] ?? 0));
    const most = (axis: number) => Math.max(...pieces.map((piece) => piece.high[axis] ?? 0));
    const extent: readonly [Point, Point] = [
      [least(0), least(1), least(2)],
      [most(0), most(1), most(2)],
    ];
    const worn = cc0Leaning(mesh, cc0, masonry, [style, look], motionOf(leaning), extent);
    if (!worn) for (const { low, high } of pieces) tippedBlock(mesh, picture, leaning, low, high);
    // Standing, a leaning wall is cracked down the face it leans out over.
    if (masonry && seconds === null) {
      const long = Math.max(...pieces.map((piece) => piece.high[1]));
      for (const across of [-0.45, 0.1, 0.55])
        seam(mesh, tip, [0.004, 1, long], across * long, [0.15, (collapse.box[5] - floor) * 0.85]);
    }
    return;
  }
  const since = seconds - topple;
  const broken = { ...tip, angle: breaks };
  const offset = (point: Point, [east, south]: readonly [number, number]) =>
    (point[0] - tip.pivot[0]) * east + (point[1] - tip.pivot[1]) * south;
  const within = ([low, high]: readonly [number, number], reach: number, from: number) =>
    Math.min(high - reach, Math.max(low + reach, from)) - from;
  for (const { low, high } of pieces) {
    const mid = (axis: number) => ((low[axis] ?? 0) + (high[axis] ?? 0)) / 2;
    const from = tipped(broken, [mid(0), mid(1), mid(2)]);
    const size: Point = [high[2] - low[2], high[1] - low[1], high[0] - low[0]];
    // A block lies on the face it fell on, its rough corners bedded a little into the floor; a timber flat on its
    // broad side.
    const [thick, wide, length] = [...size].sort((one, other) => one - other) as [number, number, number];
    const lies = masonry ? size[2] * 0.55 : thick / 2;
    const dropS = Math.sqrt((2 * Math.max(0, from[2] - floor - lies)) / GRAVITY);
    const share = dropS > 0 ? ease(since / dropS) : 1;
    // Each tumbles on a little the way it fell and aside, but never off the floor it crushes, however it turns.
    const [onward, sideways] = [0.1 + draw() * 0.3, (draw() - 0.5) * 0.4];
    const reach = masonry ? 0.625 * Math.hypot(size[0], size[1]) : Math.hypot(length, wide) / 2;
    const [ahead, beside] = [offset(from, fall) + onward, offset(from, [-fall[1], fall[0]]) + sideways];
    const out = (onward + within(crushed.ahead, reach, ahead)) * share;
    const aside = (sideways + within(crushed.aside, reach, beside)) * share;
    const spin = (draw() - 0.5) * (masonry ? 0.8 : 1.6) * ease((since - dropS) / SETTLE_S);
    const middle: Point = [
      from[0] + fall[0] * out - fall[1] * aside,
      from[1] + fall[1] * out + fall[0] * aside,
      Math.max(floor + lies, from[2] - 0.5 * GRAVITY * since * since),
    ];
    if (share < 1) {
      // Still falling, it turns on from the angle it broke at toward lying flat.
      const own = { pivot: middle, fall, angle: breaks + (Math.PI / 2 - breaks) * share };
      const half: Point = [(high[0] - low[0]) / 2, (high[1] - low[1]) / 2, (high[2] - low[2]) / 2];
      tippedBlock(mesh, picture, own, [-half[0], -half[1], -half[2]], half);
      continue;
    }
    const heading = Math.atan2(fall[1], fall[0]) + spin;
    if (masonry) stone(mesh, picture, middle, size, heading, draw);
    else {
      const turn = size[0] === length ? heading : heading + Math.PI / 2;
      const along: Point = [(Math.cos(turn) * length) / 2, (Math.sin(turn) * length) / 2, 0];
      bar(mesh, picture, [plus(middle, along, -1), plus(middle, along)], [wide / 2, thick / 2]);
    }
  }
}

/** A leaning wall's or a scaffold's frame: whether it is masonry, the way it falls, its floor, how it leans standing
 *  about the outer edge of its foot, the angle it breaks up at, so that its head lands short of the crushed floor's
 *  far side, and how far that floor reaches from its foot's edge, back and ahead along its fall and to either side. */
function slabOf(collapse: CollapseLaid) {
  const [minX, minY, maxX, maxY, floor, top] = collapse.box;
  const fall = SIDE_STEPS[collapse.fall ?? 0] ?? [1, 0];
  const masonry = collapse.kind === FALLS.masonry;
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, floor];
  // Its wall's face lies behind its box, the way from which it falls.
  const deep = Math.abs(fall[0]) * (maxX - minX) + Math.abs(fall[1]) * (maxY - minY);
  const wall = plus(middle, [fall[0], fall[1], 0], -deep / 2);
  const foot = masonry ? SLAB_FOOT_M : deep;
  const tip: Tipping = { pivot: plus(wall, [fall[0], fall[1], 0], foot), fall, angle: masonry ? LEAN : 0.03 };
  const [west, north, east, south] = collapse.crushed;
  const span = ([across, down]: readonly [number, number]) => {
    const reached = [west, east].flatMap((x) =>
      [north, south].map((y) => (x - tip.pivot[0]) * across + (y - tip.pivot[1]) * down),
    );
    return [Math.min(...reached), Math.max(...reached)] as const;
  };
  const crushed = { ahead: span(fall), aside: span([-fall[1], fall[0]]) };
  const breaks = Math.asin(Math.min(1, Math.max(0, (crushed.ahead[1] - BREAK_SPARE_M) / (top - floor))));
  return { masonry, fall, floor, tip, breaks, crushed };
}

/** The cell a point lies in, on the storey whose floor lies nearest under it. */
export function cellAt(layout: DungeonLayout, [x, y, z]: Point): number {
  const floors = layout.floors ?? [0];
  const storey = floors.reduce(
    (best, floor, index) => (Math.abs(floor - z) < Math.abs((floors[best] ?? 0) - z) ? index : best),
    0,
  );
  return (
    storey * layout.columns * layout.rows + Math.floor(y / layout.cell) * layout.columns + Math.floor(x / layout.cell)
  );
}

/** A collapse as drawn now, into `mesh`; `wood` the timber a scaffold is built of, and `cc0` the CC0 picks' pack it
 *  wears where it has come (`dungeonCc0Rooms.ts`). */
export function comingMesh(
  mesh: MeshBuilder,
  layout: DungeonLayout,
  shown: Coming,
  wood: Picture,
  cc0: Cc0 | null = null,
): void {
  const seconds = shown.fallen === null ? null : shown.fallen * CRUMBLE_S;
  const collapse = shown.prop === undefined ? undefined : layout.collapses?.[shown.prop];
  if (!collapse) return;
  if (collapse.kind === FALLS.pillar) pillar(mesh, layout, collapse, [shown.index, seconds], cc0);
  else if (collapse.kind === FALLS.chandelier) chandelier(mesh, collapse, shown.index, seconds, cc0);
  else slab(mesh, layout, collapse, shown.index, seconds, [wood, cc0]);
}

/** The pillars a collapse is, by their number among the layout's: drawn as it stands each frame, not with the rest. */
export function fallingPillars(layout: DungeonLayout): Set<number> {
  return new Set((layout.collapses ?? []).flatMap((collapse) => (collapse.pillar === null ? [] : [collapse.pillar])));
}

/** When a collapse lands, seconds after it broke: where its dust rises and the ground shakes. */
export function landsAfter(collapse: CollapseLaid): number {
  if (collapse.kind === FALLS.pillar) return TOPPLE_S.pillar;
  // A wall's or a scaffold's pieces fall from where each was as it broke up: its dust rises as its middle's land.
  if (collapse.kind === FALLS.masonry || collapse.kind === FALLS.scaffold) {
    const { floor, tip, breaks } = slabOf(collapse);
    const head = (collapse.box[5] - floor) * Math.cos(breaks) + (tip.pivot[2] - floor);
    const topple = collapse.kind === FALLS.masonry ? TOPPLE_S.masonry : TOPPLE_S.scaffold;
    return topple + Math.sqrt(head / GRAVITY);
  }
  return DROP_S;
}

/** A breakable's collapse, if it is one: a Crossing's piece names its space by its number, not a collapse. */
const collapseOf = (layout: DungeonLayout, each: Coming) =>
  each.kind > RUBBLE && each.kind <= FALLS.scaffold && each.prop !== undefined
    ? layout.collapses?.[each.prop]
    : undefined;

/** Each breakable as its dust rises (combat/breakDust.ts): a collapse's over the floor it crushes, from when it lands,
 *  the rest as they are; one standing or down already raises none. */
export function dustOf<Shown extends Coming>(layout: DungeonLayout, shown: readonly Shown[]): readonly Coming[] {
  return shown.map((each) => {
    const collapse = collapseOf(layout, each);
    if (!collapse || each.fallen === null) return each;
    const lands = landsAfter(collapse) / CRUMBLE_S;
    const [minX, minY, maxX, maxY, floor] = collapse.crushed;
    const fallen = each.fallen >= 1 ? 1 : Math.max(0, (each.fallen - lands) / (1 - lands));
    return { ...each, solid: [minX, minY, maxX, maxY, floor, floor + 2] as const, fallen };
  });
}

/** How hard the view of feet at `feet` shakes now (0 to 1): as a collapse lands within TREMOR_M of them on their own
 *  storey, harder the nearer, dying away over TREMOR_S; one down already shakes nothing. */
export function tremorAt(layout: DungeonLayout, shown: readonly Coming[], feet: Point): number {
  let most = 0;
  for (const each of shown) {
    const collapse = collapseOf(layout, each);
    if (!collapse || each.fallen === null || each.fallen >= 1) continue;
    const since = each.fallen * CRUMBLE_S - landsAfter(collapse);
    const [minX, minY, maxX, maxY, floor, ceiling] = collapse.crushed;
    const near = Math.hypot((minX + maxX) / 2 - feet[0], (minY + maxY) / 2 - feet[1]);
    const here = feet[2] > floor - 1 && feet[2] < ceiling;
    if (since < 0 || since > TREMOR_S || !here) continue;
    most = Math.max(most, TREMOR * Math.max(0, 1 - near / TREMOR_M) * (1 - since / TREMOR_S));
  }
  return most;
}

/** A hanging chandelier's light: at its ring's middle as high as its candles burn, with a small flame on each. */
export function ringLight(collapse: CollapseLaid): { at: Point; flames: { at: Point; sizeM: number }[] } {
  const tips = candleTips(collapse);
  const [minX, minY, maxX, maxY] = collapse.box;
  const middle: Point = [(minX + maxX) / 2, (minY + maxY) / 2, tips[0]?.[2] ?? collapse.box[4]];
  return { at: middle, flames: tips.map((tip) => ({ at: tip, sizeM: CANDLE_FLAME_M })) };
}
