// A great space's colossus in its style's figure (crates/dungeon/src/colossus.rs): the crypt's hooded king resting on
// his sword point down, the halls' crowned king behind his shield, the sanctum's robed saint with her arms raised, the
// cells' gaoler with his keys and his chain, the caverns' squat idol, the mines' drill engine, its toothed bore head on
// a frame and its seams glowing, and the chalk's and the barrow's barrow-king with his torc and his spear. Each is laid
// once as a whole, its height 1, and cut into the parts the rules stand or topple: every part keeps to its box, a
// toppled part lies on its side, and where it broke its stone is left raw and ragged.
import type { MeshBuilder } from '../models/model.ts';
import { type Box } from './dungeonLayout.ts';
import type { ColossusLaid } from './dungeonPieces.ts';
import { type Look } from './dungeonGrandeur.ts';
import { COLOUR, IRON } from './dungeonMesh.ts';
import {
  block,
  framed,
  lathe,
  type Picture,
  type Point,
  pyramid,
  type Rect,
  seeded,
  sideWay,
  taper,
} from './dungeonShapes.ts';

/** What a shape is cut from. */
type Paint = 'stone' | 'dark' | 'gold' | 'iron' | 'ember' | 'eyes';

/** A figure's shape, its height 1: a box tapering up from `low` at `from` to `high` at `to` (across, x, and depth, y,
 *  its front toward +y), or a solid turned round an upright at `at`, its profile its radius and height. */
type Shape =
  | { readonly paint: Paint; readonly low: Rect; readonly high: Rect; readonly from: number; readonly to: number }
  | {
      readonly paint: Paint;
      readonly at: readonly [number, number];
      readonly profile: readonly (readonly [number, number])[];
      readonly sides: number;
      readonly stretch?: readonly [number, number];
    };

/** A box from across `x0` to `x1` and depth `y0` to `y1`, `from` to `to`, tapering to `top` (the same each way unless
 *  given) at its top. */
function t(
  left: number,
  right: number,
  back: number,
  fore: number,
  from: number,
  to: number,
  paint: Paint = 'stone',
  top?: Rect,
): Shape {
  return { paint, low: [left, back, right, fore], high: top ?? [left, back, right, fore], from, to };
}
/** The same taper with its top given across and depth as `t` takes them. */
function ttop(
  left: number,
  right: number,
  back: number,
  fore: number,
  from: number,
  to: number,
  top: readonly [number, number, number, number],
  paint: Paint = 'stone',
): Shape {
  return t(left, right, back, fore, from, to, paint, [top[0], top[2], top[1], top[3]]);
}
/** A shape and its mirror across the figure. */
function pair(shape: Shape): Shape[] {
  if ('at' in shape) return [shape, { ...shape, at: [-shape.at[0], shape.at[1]] }];
  const flip = ([left, back, right, fore]: Rect): Rect => [-right, back, -left, fore];
  return [shape, { ...shape, low: flip(shape.low), high: flip(shape.high) }];
}
const turned = (
  x: number,
  y: number,
  profile: readonly (readonly [number, number])[],
  sides: number,
  paint: Paint = 'stone',
  stretch?: readonly [number, number],
): Shape => ({
  paint,
  at: [x, y],
  profile,
  sides,
  ...(stretch ? { stretch } : {}),
});

/** A chain's links hanging from (x, y) at `top` down to `bottom`, each turned a quarter from the last. */
function chain(x: number, y: number, top: number, bottom: number): Shape[] {
  const links: Shape[] = [];
  for (let z = top, nth = 0; z - 0.026 > bottom; z -= 0.024, nth++)
    links.push(
      nth % 2 === 0
        ? t(x - 0.014, x + 0.014, y - 0.004, y + 0.004, z - 0.026, z, 'iron')
        : t(x - 0.004, x + 0.004, y - 0.014, y + 0.014, z - 0.026, z, 'iron'),
    );
  return links;
}

/** A crown's or a bore head's points round a ring: each a taper from a square `half` wide at `from` to a point. */
function points(
  round: readonly (readonly [number, number])[],
  half: number,
  from: number,
  to: number,
  paint: Paint,
): Shape[] {
  return round.map(([x, y]) =>
    t(x - half, x + half, y - half, y + half, from, to, paint, [x - 0.002, y - 0.002, x + 0.002, y + 0.002]),
  );
}

/** Robe folds down a figure's front, at each `x`, from `from` to `to`, standing out to `front`. */
const folds = (across: readonly number[], front: number, from: number, to: number): Shape[] =>
  across.map((x) => t(x - 0.008, x + 0.008, front - 0.02, front, from, to));

/** Each figure, its height 1, its first shape its main mass at its feet. */
const FIGURES: Readonly<Record<string, readonly Shape[]>> = {
  king: [
    ttop(-0.125, 0.125, -0.12, 0.1, 0, 0.44, [-0.11, 0.11, -0.105, 0.085]),
    t(-0.13, 0.13, -0.125, 0.11, 0, 0.03),
    ...pair(t(-0.09, -0.025, 0.08, 0.125, 0, 0.025)),
    ...folds([-0.075, -0.045, 0.045, 0.075], 0.1, 0.03, 0.42),
    ttop(-0.012, 0.012, 0.1, 0.128, 0.05, 0.12, [-0.03, 0.03, 0.1, 0.128], 'iron'),
    t(-0.03, 0.03, 0.1, 0.128, 0.12, 0.455, 'iron'),
    t(-0.085, 0.085, 0.095, 0.13, 0.455, 0.475, 'iron'),
    t(-0.014, 0.014, 0.1, 0.124, 0.475, 0.52, 'iron'),
    t(-0.05, 0.05, 0.085, 0.125, 0.5, 0.565),
    ttop(-0.12, 0.12, -0.11, 0.09, 0.44, 0.7, [-0.15, 0.15, -0.11, 0.09]),
    ttop(-0.15, 0.15, -0.11, 0.09, 0.7, 0.8, [-0.12, 0.12, -0.09, 0.07]),
    t(-0.15, 0.15, -0.12, -0.085, 0.46, 0.78),
    ...pair(t(-0.16, -0.115, -0.06, 0.06, 0.54, 0.76)),
    ...pair(t(-0.12, -0.03, 0.03, 0.11, 0.5, 0.57)),
    ttop(-0.068, 0.068, -0.078, 0.02, 0.8, 0.95, [-0.05, 0.05, -0.06, 0.0]),
    ttop(-0.05, 0.05, -0.06, 0.0, 0.95, 1, [-0.01, 0.01, -0.035, -0.02]),
    ...pair(t(-0.068, -0.04, 0.02, 0.078, 0.8, 0.94)),
    ttop(-0.068, 0.068, 0.02, 0.078, 0.9, 0.96, [-0.05, 0.05, 0.0, 0.06]),
    t(-0.04, 0.04, 0.0, 0.06, 0.8, 0.9, 'dark'),
  ],
  crowned: [
    ttop(-0.115, 0.115, -0.085, 0.085, 0, 0.46, [-0.1, 0.1, -0.075, 0.075]),
    t(-0.12, 0.12, -0.09, 0.09, 0, 0.03),
    ...pair(t(-0.08, -0.02, 0.05, 0.09, 0, 0.025)),
    ...folds([-0.06, 0.03, 0.07], 0.085, 0.03, 0.44),
    ttop(-0.11, 0.11, -0.08, 0.07, 0.46, 0.72, [-0.15, 0.15, -0.09, 0.075]),
    ttop(-0.15, 0.15, -0.09, 0.075, 0.72, 0.82, [-0.11, 0.11, -0.07, 0.06]),
    t(0.11, 0.165, -0.05, 0.05, 0.52, 0.78),
    turned(
      0.14,
      0.03,
      [
        [0, 0.47],
        [0.01, 0.48],
        [0.01, 0.62],
        [0.022, 0.64],
        [0.022, 0.67],
        [0, 0.69],
      ],
      8,
      'gold',
    ),
    t(-0.165, -0.11, -0.05, 0.05, 0.6, 0.78),
    ttop(-0.09, -0.07, 0.08, 0.125, 0.47, 0.51, [-0.155, -0.005, 0.08, 0.125]),
    t(-0.155, -0.005, 0.08, 0.125, 0.51, 0.74),
    t(-0.085, -0.075, 0.122, 0.13, 0.52, 0.72, 'gold'),
    t(-0.14, -0.02, 0.122, 0.13, 0.66, 0.67, 'gold'),
    ttop(-0.055, 0.055, -0.065, 0.06, 0.82, 0.95, [-0.05, 0.05, -0.06, 0.055]),
    ttop(-0.045, 0.045, 0.035, 0.075, 0.79, 0.88, [-0.05, 0.05, 0.03, 0.07]),
    t(-0.06, 0.06, -0.068, 0.066, 0.93, 0.96, 'gold'),
    ...points(
      [
        [-0.045, 0.055],
        [0, 0.06],
        [0.045, 0.055],
        [0.045, -0.06],
        [0, -0.063],
        [-0.045, -0.06],
      ],
      0.011,
      0.96,
      1,
      'gold',
    ),
  ],
  saint: [
    ttop(-0.12, 0.12, -0.095, 0.095, 0, 0.4, [-0.09, 0.09, -0.075, 0.075]),
    t(-0.12, 0.12, -0.1, 0.1, 0, 0.025),
    ...folds([-0.06, -0.02, 0.02, 0.06], 0.09, 0.025, 0.38),
    ttop(-0.09, 0.09, -0.075, 0.07, 0.4, 0.62, [-0.12, 0.12, -0.08, 0.07]),
    ttop(-0.13, 0.13, -0.08, 0.07, 0.62, 0.7, [-0.1, 0.1, -0.07, 0.06]),
    ...pair(ttop(-0.15, -0.1, -0.045, 0.045, 0.6, 0.7, [-0.15, -0.1, -0.04, 0.04])),
    ttop(-0.05, 0.05, -0.06, 0.065, 0.7, 0.84, [-0.045, 0.045, -0.055, 0.06]),
    ttop(-0.056, 0.056, -0.07, 0.035, 0.7, 0.86, [-0.035, 0.035, -0.05, 0.0]),
    ...pair(ttop(-0.155, -0.105, -0.04, 0.04, 0.7, 0.9, [-0.16, -0.11, -0.035, 0.045])),
    ...pair(ttop(-0.16, -0.11, -0.02, 0.03, 0.9, 0.98, [-0.155, -0.115, -0.015, 0.02])),
  ],
  gaoler: [
    ttop(-0.12, -0.015, -0.08, 0.07, 0.05, 0.44, [-0.13, -0.01, -0.085, 0.075]),
    ttop(0.015, 0.12, -0.08, 0.07, 0.05, 0.44, [0.01, 0.13, -0.085, 0.075]),
    ...pair(t(-0.125, -0.01, -0.09, 0.1, 0, 0.08)),
    ...chain(0.1, 0.085, 0.43, 0.2),
    ttop(-0.15, 0.15, -0.1, 0.11, 0.44, 0.62, [-0.17, 0.17, -0.11, 0.1]),
    ttop(-0.17, 0.17, -0.11, 0.1, 0.62, 0.76, [-0.15, 0.15, -0.1, 0.08]),
    ttop(-0.15, 0.15, -0.1, 0.08, 0.76, 0.82, [-0.1, 0.1, -0.07, 0.06]),
    t(-0.155, 0.155, -0.105, 0.114, 0.44, 0.48, 'dark'),
    turned(
      -0.08,
      0.06,
      [
        [0.022, 0.4],
        [0.03, 0.415],
        [0.022, 0.43],
      ],
      8,
      'iron',
    ),
    t(-0.09, -0.083, 0.083, 0.093, 0.34, 0.4, 'iron'),
    t(-0.075, -0.068, 0.083, 0.093, 0.35, 0.405, 'iron'),
    t(-0.06, -0.053, 0.083, 0.093, 0.335, 0.4, 'iron'),
    ...pair(ttop(-0.18, -0.135, -0.07, 0.07, 0.52, 0.8, [-0.18, -0.13, -0.075, 0.07])),
    ...pair(t(-0.18, -0.125, -0.05, 0.07, 0.45, 0.52)),
    ttop(-0.07, 0.07, -0.075, 0.07, 0.82, 0.94, [-0.06, 0.06, -0.065, 0.06]),
    ttop(-0.06, 0.06, -0.065, 0.06, 0.94, 1, [-0.015, 0.015, -0.02, 0.01]),
    ...pair(t(-0.045, -0.015, 0.064, 0.072, 0.88, 0.895, 'dark')),
  ],
  idol: [
    ttop(-0.2, 0.2, -0.15, 0.16, 0, 0.12, [-0.19, 0.19, -0.14, 0.15]),
    ...pair(ttop(-0.19, -0.04, 0.02, 0.16, 0.1, 0.2, [-0.18, -0.05, 0.03, 0.15])),
    ttop(-0.16, 0.16, -0.13, 0.12, 0.12, 0.32, [-0.17, 0.17, -0.14, 0.12]),
    turned(
      0,
      0,
      [
        [0.16, 0.32],
        [0.21, 0.4],
        [0.2, 0.5],
        [0.16, 0.58],
      ],
      12,
      'stone',
      [1, 0.78],
    ),
    ...pair(t(-0.22, -0.17, -0.05, 0.08, 0.36, 0.56)),
    ...pair(t(-0.15, -0.05, 0.125, 0.165, 0.38, 0.44)),
    turned(
      0,
      0,
      [
        [0.1, 0.58],
        [0.17, 0.62],
        [0.195, 0.72],
        [0.19, 0.84],
        [0.15, 0.94],
        [0.07, 0.99],
        [0, 1],
      ],
      12,
      'stone',
      [1, 0.9],
    ),
    ...pair(t(-0.11, -0.05, 0.16, 0.178, 0.78, 0.82, 'eyes')),
    t(-0.1, 0.1, 0.15, 0.172, 0.66, 0.69, 'dark'),
    t(-0.14, 0.14, 0.155, 0.178, 0.83, 0.86),
    ...pair(t(-0.2, -0.17, -0.03, 0.04, 0.7, 0.84)),
  ],
  engine: [
    t(-0.15, 0.15, -0.15, 0.15, 0.3, 0.68, 'ember'),
    ...[-1, 1].flatMap((east) =>
      [-1, 1].map((south) =>
        t(east * 0.2 - 0.02, east * 0.2 + 0.02, south * 0.2 - 0.02, south * 0.2 + 0.02, 0, 0.3, 'iron'),
      ),
    ),
    ...[0, 0.135, 0.27].flatMap((z) => [
      t(-0.2, 0.2, -0.2, -0.175, z, z + 0.03, 'iron'),
      t(-0.2, 0.2, 0.175, 0.2, z, z + 0.03, 'iron'),
      t(-0.2, -0.175, -0.2, 0.2, z, z + 0.03, 'iron'),
      t(0.175, 0.2, -0.2, 0.2, z, z + 0.03, 'iron'),
    ]),
    ...[-1, 1].flatMap((side) => [
      t(side * 0.19 - 0.012, side * 0.19 + 0.012, -0.16, -0.13, 0.03, 0.135, 'iron', [
        side * 0.19 - 0.012,
        0.13,
        side * 0.19 + 0.012,
        0.16,
      ]),
      t(-0.16, -0.13, side * 0.19 - 0.012, side * 0.19 + 0.012, 0.165, 0.27, 'iron', [
        0.13,
        side * 0.19 - 0.012,
        0.16,
        side * 0.19 + 0.012,
      ]),
    ]),
    ...[
      [0.3, 0.385],
      [0.395, 0.48],
      [0.49, 0.575],
      [0.585, 0.67],
    ].flatMap(([from, to]) => [
      t(-0.18, -0.006, -0.18, 0.18, from!, to!, 'iron'),
      t(0.006, 0.18, -0.18, 0.18, from!, to!, 'iron'),
    ]),
    turned(
      0,
      0,
      [
        [0.1, 0.68],
        [0.13, 0.69],
        [0.13, 0.73],
        [0.12, 0.74],
      ],
      12,
      'iron',
    ),
    turned(
      0,
      0,
      [
        [0.12, 0.74],
        [0.1, 0.8],
        [0.075, 0.86],
        [0.05, 0.92],
        [0.025, 0.97],
        [0, 1],
      ],
      12,
      'iron',
    ),
  ],
  barrowKing: [
    ttop(-0.13, 0.13, -0.095, 0.08, 0, 0.44, [-0.11, 0.11, -0.08, 0.07]),
    t(-0.135, 0.135, -0.1, 0.085, 0, 0.03),
    ...pair(t(-0.085, -0.025, 0.05, 0.095, 0, 0.025)),
    ...folds([-0.05, 0.0], 0.08, 0.03, 0.42),
    turned(
      0.105,
      0.088,
      [
        [0.011, 0.0],
        [0.011, 0.9],
      ],
      6,
    ),
    turned(
      0.105,
      0.07,
      [
        [0.0, 0.89],
        [0.006, 0.895],
        [0.015, 0.93],
        [0, 1],
      ],
      4,
      'iron',
    ),
    t(0.08, 0.13, 0.065, 0.1, 0.56, 0.62),
    ttop(-0.12, 0.12, -0.09, 0.08, 0.44, 0.7, [-0.16, 0.16, -0.095, 0.08]),
    ttop(-0.165, 0.165, -0.095, 0.08, 0.7, 0.8, [-0.12, 0.12, -0.07, 0.06]),
    t(-0.17, -0.12, -0.05, 0.05, 0.5, 0.76),
    t(0.12, 0.17, -0.05, 0.05, 0.6, 0.76),
    turned(
      0,
      0,
      [
        [0.06, 0.78],
        [0.08, 0.79],
        [0.08, 0.81],
        [0.06, 0.82],
      ],
      12,
      'gold',
    ),
    ttop(-0.06, 0.06, -0.065, 0.065, 0.8, 0.93, [-0.055, 0.055, -0.06, 0.06]),
    ttop(-0.045, 0.045, 0.04, 0.078, 0.76, 0.86, [-0.05, 0.05, 0.04, 0.075]),
    t(-0.066, 0.066, -0.07, 0.07, 0.9, 0.96),
    ttop(-0.066, 0.066, -0.07, 0.07, 0.96, 1, [-0.03, 0.03, -0.03, 0.03]),
    ...pair(t(-0.04, -0.012, 0.061, 0.068, 0.86, 0.88, 'dark')),
  ],
};

/** The bore head's teeth, ring over ring round its cone. */
const TEETH: readonly (readonly [number, number])[] = [
  [0.77, 0.11],
  [0.83, 0.088],
  [0.89, 0.063],
  [0.95, 0.038],
];

/** A shape cut to the heights from `low` to `high`, or nothing where none of it lies there. */
function cut(shape: Shape, low: number, high: number): Shape | null {
  if ('at' in shape) {
    const kept: [number, number][] = [];
    const profile = shape.profile;
    for (let step = 0; step < profile.length; step++) {
      const [radius, z] = profile[step]!;
      if (z >= low && z <= high) kept.push([radius, z]);
      const next = profile[step + 1];
      if (!next) break;
      for (const edge of [low, high]) {
        const share = (edge - z) / (next[1] - z);
        if (share > 0 && share < 1 && edge !== z) kept.push([radius + (next[0] - radius) * share, edge]);
      }
    }
    kept.sort((a, b) => a[1] - b[1]);
    return kept.length > 1 ? { ...shape, profile: kept } : null;
  }
  const [from, to] = [Math.max(shape.from, low), Math.min(shape.to, high)];
  if (to - from < 1e-4) return null;
  const rectAt = (z: number): Rect => {
    const share = (z - shape.from) / (shape.to - shape.from);
    return shape.low.map((value, nth) => value + (shape.high[nth]! - value) * share) as unknown as Rect;
  };
  return { ...shape, low: rectAt(from), high: rectAt(to), from, to };
}

/** A mesh that keeps every point inside a part's box: across within `across`, depth within `deep`, along from 0 to
 *  `long` (m), so no shape of a figure ever stands past its part's solid. */
function kept(mesh: MeshBuilder, across: number, deep: number, long: number): MeshBuilder {
  const clamp = ([x, y, z]: readonly number[]): Point => [
    Math.min(across, Math.max(-across, x!)),
    Math.min(deep, Math.max(-deep, y!)),
    Math.min(long, Math.max(0, z!)),
  ];
  return {
    quad: (picture, corners, normal, mapping) => mesh.quad(picture, corners.map(clamp), normal, mapping),
    tri: (picture, corners, normal, mapping, normals) =>
      mesh.tri(picture, corners.map(clamp), normal, mapping, normals),
    model: () => mesh.model(),
  };
}

/** How far a broken end's raw stone stands back from where its part broke, as a share of the height. */
const BROKEN = 0.012;

/** A colossus: its plinth, then each part laid in its box from the whole figure, standing or toppled, or as `worn`
 *  lays it (the owner's CC0 giant, `cc0Colossus`) where it does. */
export function colossusMesh(
  mesh: MeshBuilder,
  look: Look,
  colossus: ColossusLaid,
  floor: number,
  worn?: (() => boolean) | null,
): void {
  const figure = FIGURES[colossus.figure] ?? FIGURES.king!;
  const paints: Readonly<Record<Paint, Picture>> = {
    stone: look.trim,
    dark: [COLOUR.crack, 0],
    gold: [COLOUR.gold, 0],
    iron: IRON,
    ember: [COLOUR.ember, 0],
    eyes: [COLOUR.eyes, 0],
  };
  const fallen = colossus.parts.find((part) => part.up !== null)?.up ?? null;
  const figured = worn?.() ?? false;
  for (const part of colossus.parts) {
    if (part.kind === 'plinth') {
      plinth(mesh, look, part.box);
      continue;
    }
    if (figured) continue;
    const height = colossus.height;
    const lying = part.up !== null;
    const [x, y] = [(part.box[0] + part.box[2]) / 2, (part.box[1] + part.box[3]) / 2];
    const front = sideWay(part.front);
    const acrossWay = sideWay(lying ? 0 : (fallen ?? part.front + 1));
    const way = lying ? sideWay(part.up!) : [0, 0];
    const halfOf = ([wayX]: readonly [number, number]) =>
      Math.abs(wayX) > 0.5 ? (part.box[2] - part.box[0]) / 2 : (part.box[3] - part.box[1]) / 2;
    const long = (part.to - part.from) * height;
    const [across, deep] = lying
      ? [(part.box[5] - part.box[4]) / 2, halfOf(front)]
      : [halfOf(acrossWay), halfOf(front)];
    const laid = lying
      ? framed(
          mesh,
          [x - way[0]! * (long / 2), y - way[1]! * (long / 2), floor + across],
          [0, 0, 1],
          [front[0], front[1], 0],
          [way[0]!, way[1]!, 0],
        )
      : framed(mesh, [x, y, part.box[4]], [acrossWay[0], acrossWay[1], 0], [front[0], front[1], 0], [0, 0, 1]);
    const local = kept(laid, across, deep, long);
    // A toppled figure broke at each end of a part but its feet's and its head's crown.
    const broken = [!colossus.standing && part.from > 0, !colossus.standing && part.to < 1];
    const low = part.from + (broken[0] ? BROKEN : 0);
    const high = part.to - (broken[1] ? BROKEN : 0);
    const scale = (z: number) => (z - part.from) * height;
    const shapes = figure.flatMap((shape) => cut(shape, low, high) ?? []);
    for (const shape of shapes) drawShape(local, paints[shape.paint], shape, height, scale);
    if (colossus.figure === 'engine') boreTeeth(local, paints.iron, height, scale, low, high);
    broken.forEach((end, nth) => {
      if (!end) return;
      const main = shapes[0];
      if (main) shards(local, look.floor, main, height, scale, nth === 0 ? low : high, nth === 0 ? -1 : 1, part.box);
    });
  }
}

/** A shape drawn in a part's frame: across and depth by the figure's height, up from the part's own foot. */
function drawShape(
  mesh: MeshBuilder,
  picture: Picture,
  shape: Shape,
  height: number,
  scale: (z: number) => number,
): void {
  if ('at' in shape) {
    const profile = shape.profile.map(([radius, z]) => [radius * height, scale(z)] as const);
    lathe(mesh, picture, [shape.at[0] * height, shape.at[1] * height], profile, shape.sides, shape.stretch ?? [1, 1]);
    return;
  }
  const metres = (rect: Rect): Rect => [rect[0] * height, rect[1] * height, rect[2] * height, rect[3] * height];
  taper(mesh, picture, metres(shape.low), scale(shape.from), metres(shape.high), scale(shape.to));
}

/** A bore head's teeth on its cone, six a ring, each ring turned half a tooth from the last. */
function boreTeeth(
  mesh: MeshBuilder,
  picture: Picture,
  height: number,
  scale: (z: number) => number,
  low: number,
  high: number,
): void {
  TEETH.forEach(([z, radius], ring) => {
    if (z < low || z > high) return;
    for (let tooth = 0; tooth < 6; tooth++) {
      const turn = ((tooth + (ring % 2) * 0.5) / 6) * Math.PI * 2;
      const [x, y] = [Math.cos(turn), Math.sin(turn)];
      const base: Point = [x * radius * 0.92 * height, y * radius * 0.92 * height, scale(z)];
      const tip: Point = [x * (radius + 0.025) * height, y * (radius + 0.025) * height, scale(z + 0.02)];
      pyramid(mesh, picture, base, 0.012 * height, tip);
    }
  });
}

/** A part's broken end: shards of raw stone standing from its main mass's face at `face` out to where it broke. */
function shards(
  mesh: MeshBuilder,
  picture: Picture,
  main: Shape,
  height: number,
  scale: (z: number) => number,
  face: number,
  out: number,
  box: Box,
): void {
  const rect: Rect =
    'at' in main
      ? (() => {
          const radius = (main.profile.find(([, z]) => Math.abs(z - face) < 1e-6)?.[0] ?? 0.05) * 0.7;
          return [main.at[0] - radius, main.at[1] - radius, main.at[0] + radius, main.at[1] + radius];
        })()
      : out < 0
        ? main.low
        : main.high;
  for (let shard = 0; shard < 6; shard++) {
    const [a, b] = [seeded(box[0], box[1] + shard, 1), seeded(box[1], box[0] + shard, 2)];
    const x = (rect[0] + (rect[2] - rect[0]) * (0.15 + a * 0.7)) * height;
    const y = (rect[1] + (rect[3] - rect[1]) * (0.15 + b * 0.7)) * height;
    const half =
      (0.12 + seeded(box[0] + shard, box[1], 3) * 0.12) * Math.min(rect[2] - rect[0], rect[3] - rect[1]) * height;
    pyramid(mesh, picture, [x, y, scale(face)], half, [x, y, scale(face + out * BROKEN * (0.6 + a * 0.4))]);
  }
}

/** A plinth: a base course, its die and a cornice, inside its box. */
function plinth(mesh: MeshBuilder, look: Look, [west, north, east, south, bottom, top]: Box): void {
  const rect: Rect = [west, north, east, south];
  const inset: Rect = [west + 0.15, north + 0.15, east - 0.15, south - 0.15];
  block(mesh, look.trim, rect, bottom, bottom + 0.3);
  block(mesh, look.wall, inset, bottom + 0.3, top - 0.25, false);
  taper(mesh, look.trim, inset, top - 0.25, rect, top);
}
