// Overlook's town on its headland as the last plate draws it: rows of houses stepping up the slope on their own
// retaining walls, each house its own (gable on or eaves on, a tall narrow house under a pyramid roof, a lean-to, a
// flat roof behind a parapet), seen a little from below so each shows the side turned toward the citadel's middle,
// smaller and closer packed the higher and farther the row; their windows mostly lit, chimneys smoking, and the stair
// that zigzags up through them seen only as a climbing line of its lamps.
import { between, type Colour, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { contour, courses, lay, lightPool, strokes } from '../inkForm.ts';
import { knockOut } from './scenery.ts';
import { LIT_WINDOW } from './town.ts';

const KINDS = ['gable', 'eaves', 'tall', 'lean', 'flat'] as const;
type Kind = (typeof KINDS)[number];

const WALLS: readonly Colour[] = [
  [58, 50, 46],
  [68, 58, 50],
  [50, 46, 46],
  [74, 64, 54],
];
const ROOF: Colour = [36, 30, 30];

interface House {
  readonly x: number;
  readonly ground: number;
  readonly wide: number;
  readonly tall: number;
  readonly kind: Kind;
  /** Which way its side runs back, toward the middle: -1 left, 1 right. */
  readonly turn: number;
}

/** A face filled, hatched on the side from the light, and inked. */
function face(context: Ink2D, shape: readonly Point[], colour: Colour, dark: number, light: Point, random: Random) {
  knockOut(context, shape);
  wash(context, shape, colour, random, { alpha: 1, layers: 1, grains: 0, edge: 0.3 });
  const size = Math.abs((shape[1]?.[1] ?? 0) - (shape[0]?.[1] ?? 0)) + 4;
  lay(context, shape, random, { angle: 1.1, spacing: Math.max(1.3, size * 0.07), alpha: 0.55, density: () => dark });
  contour(context, shape, Math.max(0.5, size * 0.035), light, random);
}

/** One house: its side running back, its front, its roof of its kind, its windows lit or dark, a door, a chimney. */
function house(context: Ink2D, placed: House, light: Point, random: Random): void {
  const { x, ground, wide, tall, kind, turn } = placed;
  const deep = wide * between(random, 0.25, 0.45);
  const lift = deep * 0.35;
  const [left, right] = [x, x + wide];
  const back = turn > 0 ? right : left;
  // The side, running back toward the middle and up the slope.
  const side: Point[] = [
    [back, ground],
    [back, ground - tall],
    [back + turn * deep, ground - tall - lift],
    [back + turn * deep, ground - lift],
  ];
  face(context, side, WALLS[0] ?? ROOF, 0.85, light, random);
  const front: Point[] = [
    [left, ground],
    [left, ground - tall],
    [right, ground - tall],
    [right, ground],
  ];
  face(context, front, WALLS[Math.floor(random() * WALLS.length)] ?? ROOF, 0.3, light, random);
  // Its roof, of its kind.
  const top = ground - tall;
  const ridge = wide * between(random, 0.35, 0.6);
  const roofs: Record<Kind, Point[]> = {
    gable: [
      [left - wide * 0.04, top],
      [x + wide / 2, top - ridge],
      [right + wide * 0.04, top],
    ],
    eaves: [
      [left - wide * 0.05, top],
      [left + wide * 0.12, top - ridge * 0.6],
      [right - wide * 0.12 + turn * deep * 0.5, top - ridge * 0.6 - lift * 0.5],
      [right + wide * 0.05, top],
    ],
    tall: [
      [left - wide * 0.03, top],
      [x + wide / 2 + turn * deep * 0.3, top - ridge * 1.5],
      [right + wide * 0.03, top],
    ],
    lean:
      turn > 0
        ? [
            [left - wide * 0.03, top - ridge * 0.55],
            [right + wide * 0.04, top],
            [left - wide * 0.03, top],
          ]
        : [
            [left - wide * 0.04, top],
            [right + wide * 0.03, top - ridge * 0.55],
            [right + wide * 0.03, top],
          ],
    flat: [
      [left - wide * 0.02, top + wide * 0.02],
      [left - wide * 0.02, top - wide * 0.08],
      [right + wide * 0.02, top - wide * 0.08],
      [right + wide * 0.02, top + wide * 0.02],
    ],
  };
  const roof = roofs[kind];
  knockOut(context, roof);
  wash(context, roof, ROOF, random, { alpha: 1, layers: 1, grains: 0, edge: 0.2 });
  // Its tiles in rows, the eaves' edge dark.
  if (kind !== 'flat') {
    const rows: Point[][] = [];
    for (let row = 1; row < 4; row++) {
      const share = row / 4;
      rows.push([
        [left + (x + wide / 2 - left) * share, top - ridge * share * (kind === 'tall' ? 1.5 : 0.8)],
        [right - (right - x - wide / 2) * share, top - ridge * share * (kind === 'tall' ? 1.5 : 0.8)],
      ]);
    }
    strokes(context, rows, Math.max(0.4, wide * 0.02), { alpha: 0.5 });
  }
  contour(context, roof, Math.max(0.5, wide * 0.04), light, random);
  // Windows: most lit, a few dark or shuttered, in one or two storeys; a door at the foot.
  const storeys = kind === 'tall' ? 3 : tall > wide * 0.9 ? 2 : 1;
  const across = kind === 'eaves' ? 3 : kind === 'tall' ? 1 : 2;
  const lit: Point[][] = [];
  const dark: Point[][] = [];
  for (let storey = 0; storey < storeys; storey++)
    for (let pane = 0; pane < across; pane++) {
      const paneX = left + wide * ((pane + 0.5) / across);
      const paneY = ground - tall * ((storey + 0.55) / (storeys + 0.3));
      (random() < 0.72 ? lit : dark).push([
        [paneX, paneY - wide * 0.07],
        [paneX, paneY + wide * 0.07],
      ]);
    }
  strokes(context, lit, Math.max(1, wide * 0.11), {
    colour: LIT_WINDOW,
    alpha: 0.95,
    mode: 'source-over',
    cap: 'butt',
  });
  strokes(context, dark, Math.max(1, wide * 0.11), {
    colour: [20, 16, 16],
    alpha: 0.9,
    mode: 'source-over',
    cap: 'butt',
  });
  if (lit.length) lightPool(context, [x + wide / 2, ground - tall * 0.4], wide * 1.3, [220, 150, 70], 0.16);
  if (random() < 0.5)
    strokes(
      context,
      [
        [
          [x + wide * between(random, 0.3, 0.7), ground],
          [x + wide * 0.5, ground - tall * 0.3],
        ],
      ],
      Math.max(1, wide * 0.12),
      { colour: [18, 14, 14], alpha: 0.95, mode: 'source-over', cap: 'butt' },
    );
  // A chimney on most, and its smoke drifting off.
  if (kind !== 'flat' && random() < 0.65) {
    const stackX = x + wide * (turn > 0 ? 0.72 : 0.28);
    const stackY = top - ridge * 0.45;
    strokes(
      context,
      [
        [
          [stackX, stackY + wide * 0.05],
          [stackX, stackY - wide * 0.22],
        ],
      ],
      Math.max(1, wide * 0.09),
      {
        colour: [28, 24, 24],
        alpha: 1,
        mode: 'source-over',
        cap: 'butt',
      },
    );
    const puff: Point[] = Array.from({ length: 6 }, (_none, step): Point => [
      stackX + step * wide * 0.12,
      stackY - wide * 0.24 - step * wide * 0.08 + Math.sin(step) * wide * 0.03,
    ]);
    strokes(context, [puff], Math.max(1, wide * 0.08), { colour: [90, 84, 86], alpha: 0.25, mode: 'screen' });
  }
}

/** The headland's town between `left` and `right`, from `foot` up to `top`, the citadel's middle at `middle`: rows of
 *  houses on their retaining walls, farthest first, each nearer row standing over the one behind it. */
export function terraces(
  context: Ink2D,
  [left, right, foot, top]: readonly [number, number, number, number],
  middle: number,
  light: Point,
  unit: number,
  random: Random,
): void {
  const rows = 9;
  const stairs: Point[] = [];
  for (let row = rows - 1; row >= 0; row--) {
    const far = row / (rows - 1);
    const y = foot - (foot - top) * Math.pow(far, 0.85);
    // The slope narrows toward the top, as the headland does; the houses smaller the farther up.
    const narrow = far * 0.3;
    const [from, to] = [left + (right - left) * narrow, right - (right - left) * narrow * 0.8];
    const base = unit * 0.046 * (1 - far * 0.55);
    // The row's retaining wall, coursed, its top lit where the fire reaches it.
    const wall: Point[] = [
      [from - base, y],
      [to + base, y],
      [to + base, y + base * 0.55],
      [from - base, y + base * 0.55],
    ];
    knockOut(context, wall);
    wash(context, wall, [44, 40, 40], random, { alpha: 1, layers: 1, grains: 0, edge: 0 });
    courses(context, wall, Math.max(2, base * 0.16), random, { alpha: 0.5 });
    strokes(context, [[wall[0] as Point, wall[1] as Point]], Math.max(0.6, base * 0.04), {
      colour: [200, 150, 90],
      alpha: 0.45,
      mode: 'screen',
    });
    const placed: House[] = [];
    for (let x = from; x < to;) {
      const kind = KINDS[Math.floor(random() * KINDS.length)] ?? 'gable';
      const wide = base * (kind === 'tall' ? 0.6 : kind === 'eaves' ? 1.5 : 1) * between(random, 0.8, 1.2);
      if (random() < 0.12) {
        x += wide * between(random, 0.5, 1.2);
        continue;
      }
      const tall = wide * (kind === 'tall' ? 2.2 : kind === 'eaves' ? 0.6 : between(random, 0.75, 1.2));
      placed.push({ x, ground: y + between(random, -0.04, 0.04) * base, wide, tall, kind, turn: x < middle ? 1 : -1 });
      x += wide * between(random, 0.9, 1.25);
    }
    // Drawn from the middle outward on each side, so each house's side runs back behind its neighbour nearer it.
    placed.sort((one, other) => Math.abs(other.x - middle) - Math.abs(one.x - middle));
    for (const each of placed) house(context, each, light, random);
    stairs.push([
      middle + (row % 2 ? 1 : -1) * (right - left) * 0.07 * (1 - far * 0.5) - (middle - (left + right) / 2) * 0.3,
      y,
    ]);
  }
  // The stair up through the town, seen only by its lamps: a climbing line of them, each its own post and pane and
  // its own small pool of light, smaller the higher they stand.
  const posts: Point[][] = [];
  const panes: Point[][] = [];
  for (let turn = 1; turn < stairs.length; turn++) {
    const [from, to] = [stairs[turn - 1] as Point, stairs[turn] as Point];
    const count = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / (unit * 0.035)));
    for (let lamp = turn === 1 ? 0 : 1; lamp <= count; lamp++) {
      const share = lamp / count;
      const [x, y] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      const size = unit * 0.012 * (0.45 + (0.55 * (y - top)) / Math.max(1, foot - top));
      posts.push([
        [x, y],
        [x, y - size],
      ]);
      panes.push([
        [x, y - size],
        [x, y - size * 1.25],
      ]);
      lightPool(context, [x, y - size * 1.1], size * 1.6, [240, 190, 110], 0.45);
    }
  }
  strokes(context, posts, unit * 0.0016, { colour: [20, 16, 14], alpha: 0.9, mode: 'source-over' });
  strokes(context, panes, unit * 0.003, { colour: [255, 226, 160], alpha: 0.95, mode: 'source-over' });
}
