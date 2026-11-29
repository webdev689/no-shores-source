// A ruin up close: broken walls of coursed stone under a dead sky, an arched window open on nothing, and over it all
// the crystal grown out of the stone in angular shards, the Lattice's dull red and here and there its purple. Among it
// figures stand very still, half grown into it: shards out of their shoulders, their legs lost in a cluster. Shown,
// never explained.
import {
  between,
  type Colour,
  darker,
  dryBrush,
  hatch,
  INK,
  type Ink2D,
  inkMass,
  pen,
  type Point,
  randomOf,
  type Random,
  scrape,
  spatter,
  trace,
  wash,
  WASH,
} from '../inkKit.ts';
import { paper } from '../inkPaper.ts';
import type { PlateLayers } from './layers.ts';
import { box, ridge, smoothed } from '../shapes.ts';
import { inkedEdges, knockOut, sky } from './scenery.ts';

/** One shard of the crystal from `base` toward `angle`, `length` long and `wide` across: its lit face washed, its
 *  shadowed face hatched dark, a light scraped down its ridge. */
export function shard(
  context: Ink2D,
  base: Point,
  angle: number,
  length: number,
  wide: number,
  colour: Colour,
  random: Random,
  unit: number,
) {
  const [along, across]: [Point, Point] = [
    [Math.cos(angle), Math.sin(angle)],
    [-Math.sin(angle), Math.cos(angle)],
  ];
  const pointAt = (forward: number, side: number): Point => [
    base[0] + along[0] * forward * length + across[0] * side * wide,
    base[1] + along[1] * forward * length + across[1] * side * wide,
  ];
  const [left, right, shoulderLeft, shoulderRight, tip, ridgeFoot] = [
    pointAt(0, -0.5),
    pointAt(0, 0.5),
    pointAt(0.78, -0.5),
    pointAt(0.74, 0.5),
    pointAt(1, between(random, -0.15, 0.15)),
    pointAt(0, 0.05),
  ];
  const lit = [left, shoulderLeft, tip, ridgeFoot];
  const dark = [ridgeFoot, tip, shoulderRight, right];
  knockOut(context, [left, shoulderLeft, tip, shoulderRight, right]);
  wash(context, lit, colour, random, { alpha: 0.95, layers: 2, grains: 3, edge: 0.8 });
  wash(context, lit, colour, random, { alpha: 0.5, layers: 1, grains: 0, edge: 0, fade: [base, pointAt(1, 0)] });
  wash(context, dark, darker(colour, 0.55), random, { alpha: 0.95, layers: 2, grains: 2, edge: 0.6 });
  hatch(context, dark, random, { angle: angle + 0.5, spacing: Math.max(1.5, unit * 0.0035), alpha: 0.6 });
  scrape(context, [pointAt(0.05, -0.2), pointAt(0.85, -0.15)], Math.max(0.8, unit * 0.0016), random, [236, 196, 186]);
  pen(context, [left, shoulderLeft, tip, shoulderRight, right], Math.max(1, unit * 0.0028), random);
  pen(context, [ridgeFoot, tip], Math.max(0.7, unit * 0.0014), random, { alpha: 0.7 });
}

/** A cluster of shards out of `base`, leaning round `angle`, the largest `length` long. */
export function cluster(
  context: Ink2D,
  base: Point,
  angle: number,
  length: number,
  count: number,
  random: Random,
  unit: number,
) {
  const shards = Array.from({ length: count }, () => ({
    angle: angle + between(random, -0.75, 0.75),
    length: length * between(random, 0.35, 1),
    offset: between(random, -0.5, 0.5) * length * 0.4,
    purple: random() < 0.18,
  })).sort((first, second) => second.length - first.length);
  for (const one of shards) {
    const foot: Point = [
      base[0] + Math.cos(angle + Math.PI / 2) * one.offset,
      base[1] + Math.sin(angle + Math.PI / 2) * one.offset,
    ];
    shard(
      context,
      foot,
      one.angle,
      one.length,
      one.length * between(random, 0.16, 0.26),
      one.purple ? WASH.crystalPurple : WASH.crystal,
      random,
      unit,
    );
  }
}

/** A figure standing still, `tall` from its feet at `foot`, cloaked, in ink; answers where its shoulders are. */
function figure(context: Ink2D, foot: Point, tall: number, turn: number, random: Random, unit: number): [Point, Point] {
  const [x, y] = foot;
  // Hooded and cloaked: the hood's peak over a narrow neck, the shoulders square, the arms hanging inside the cloak,
  // its hem flared.
  const shape: [number, number][] = [
    [-0.18, 0],
    [-0.15, -0.35],
    [-0.165, -0.6],
    [-0.15, -0.75],
    [-0.075, -0.8],
    [-0.085, -0.9],
    [-0.035, -1.0],
    [0.045, -0.985],
    [0.08, -0.89],
    [0.07, -0.8],
    [0.145, -0.765],
    [0.16, -0.6],
    [0.14, -0.33],
    [0.19, 0],
  ];
  const outline = smoothed(
    shape.map(([across, up]): Point => [x + across * tall + (up < -0.78 ? turn : 0), y + up * tall]),
    1,
  );
  knockOut(context, outline);
  inkMass(context, outline, Math.max(1.5, unit * 0.005), random);
  // The cloak's folds, scraped faintly where the light catches them.
  for (let fold = 0; fold < 3; fold++) {
    const foldX = x + between(random, -0.08, 0.08) * tall;
    scrape(
      context,
      [
        [foldX, y - tall * 0.7],
        [foldX + between(random, -0.03, 0.03) * tall, y - tall * 0.08],
      ],
      Math.max(0.7, unit * 0.0015),
      random,
      [96, 84, 70],
    );
  }
  return [
    [x - tall * 0.13, y - tall * 0.76],
    [x + tall * 0.13, y - tall * 0.76],
  ];
}

/** A broken wall from `left` to `right` on `base`, `tall` at most: coursed stone, its top broken, shaded. */
function wall(
  context: Ink2D,
  left: number,
  right: number,
  base: number,
  tall: number,
  random: Random,
  unit: number,
  seed: number,
): Point[] {
  const top = ridge([left, base - tall * 0.75], [right, base - tall * 0.55], 10, tall * 0.35, seed);
  const outline: Point[] = [[left, base], ...top, [right, base]];
  knockOut(context, outline);
  wash(context, outline, [128, 118, 98], random, { alpha: 0.75, grains: 8 });
  wash(context, outline, WASH.greyGreen, random, {
    alpha: 0.3,
    grains: 0,
    edge: 0.3,
    fade: [
      [left, base],
      [left, base - tall],
    ],
  });
  context.save();
  trace(context, outline, true);
  context.clip();
  for (let course = base - unit * 0.03; course > base - tall; course -= unit * between(random, 0.025, 0.035)) {
    pen(
      context,
      [
        [left, course],
        [right, course],
      ],
      unit * 0.0016,
      random,
      { alpha: 0.55 },
    );
    for (let joint = left + random() * unit * 0.05; joint < right; joint += unit * between(random, 0.04, 0.08))
      pen(
        context,
        [
          [joint, course],
          [joint, course + unit * 0.028],
        ],
        unit * 0.0014,
        random,
        { alpha: 0.5 },
      );
  }
  context.restore();
  hatch(context, outline, random, {
    angle: 1.1,
    spacing: unit * 0.005,
    alpha: 0.55,
    density: (x) => Math.max(0, (x - left) / (right - left) - 0.35) * 1.6,
    cross: -0.5,
  });
  dryBrush(context, outline, unit * 0.007, random, { dryness: 0.35, pressure: () => 0.85 });
  return top;
}

export function drawChanged(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const ground = height * 0.8;
  paper(context, width, height, random, { age: 0.65 });
  sky(context, width, ground, WASH.greyGreen, random, 0.4);
  // The far wall, its window arched over the dead sky.
  wall(context, width * 0.18, width * 0.78, ground - height * 0.04, height * 0.6, random, unit, seed + 1);
  const arch: Point[] = [];
  const [archX, archTop, archWide] = [width * 0.48, ground - height * 0.48, width * 0.09];
  for (let step = 0; step <= 12; step++) {
    const angle = Math.PI + (step / 12) * Math.PI;
    arch.push([archX + Math.cos(angle) * archWide, archTop + Math.sin(angle) * archWide]);
  }
  const window = [
    ...arch,
    [archX + archWide, archTop + height * 0.2],
    [archX - archWide, archTop + height * 0.2],
  ] as Point[];
  knockOut(context, window);
  wash(context, window, WASH.greyGreen, random, { alpha: 0.3, grains: 2 });
  dryBrush(context, [...window, window[0] as Point], unit * 0.008, random, { dryness: 0.2, pressure: () => 0.9 });
  context = layers.middle;
  // The crystal over the far wall, climbing it and through its window.
  cluster(context, [width * 0.3, ground - height * 0.05], -Math.PI / 2 - 0.2, height * 0.34, 7, random, unit);
  cluster(context, [width * 0.62, ground - height * 0.05], -Math.PI / 2 + 0.25, height * 0.28, 6, random, unit);
  cluster(
    context,
    [archX + archWide * 0.6, archTop + height * 0.2],
    -Math.PI / 2 + 0.5,
    height * 0.14,
    4,
    random,
    unit,
  );
  // The ground: rubble and fallen stone, hatched.
  const floor = box(-unit * 0.02, ground - height * 0.05, width + unit * 0.04, height - ground + height * 0.07);
  wash(context, floor, WASH.umber, random, { alpha: 0.6, grains: 8, edge: 0 });
  hatch(context, floor, random, {
    angle: 0.12,
    spacing: unit * 0.006,
    alpha: 0.5,
    density: (_across, y) => (y - ground) / (height - ground) + 0.3,
  });
  for (let stone = 0; stone < 26; stone++) {
    const [x, y] = [random() * width, ground + between(random, -0.03, 0.18) * height];
    const size = unit * between(random, 0.01, 0.035);
    const rock = smoothed(
      [
        [x - size, y],
        [x - size * 0.6, y - size * 0.7],
        [x + size * 0.5, y - size * 0.8],
        [x + size, y],
      ],
      1,
    );
    knockOut(context, rock);
    wash(context, rock, [120, 110, 92], random, { alpha: 0.6, grains: 2 });
    hatch(context, rock, random, { angle: 0.9, spacing: unit * 0.004, alpha: 0.6 });
    pen(context, [...rock, rock[0] as Point], unit * 0.002, random);
  }
  // The figures, very still, the crystal through them.
  const standing = [0.26, 0.41, 0.57, 0.72];
  for (const [index, share] of standing.entries()) {
    const tall = height * between(random, 0.36, 0.44) * (index % 2 ? 0.92 : 1);
    const foot: Point = [width * share, ground + height * (0.04 + (index % 2) * 0.03)];
    const [shoulderLeft, shoulderRight] = figure(
      context,
      foot,
      tall,
      between(random, -0.02, 0.02) * tall,
      random,
      unit,
    );
    const side = index % 2 ? shoulderRight : shoulderLeft;
    cluster(context, side, -Math.PI / 2 + (index % 2 ? 0.6 : -0.6), tall * 0.3, 3, random, unit);
    cluster(context, [foot[0], foot[1] - tall * 0.05], -Math.PI / 2, tall * 0.42, 6, random, unit);
  }
  context = layers.near;
  // Near shards at the plate's foot, nearest and largest, and the near wall's broken end at the right.
  cluster(context, [width * 0.06, height * 1.02], -Math.PI / 2 + 0.35, height * 0.42, 6, random, unit);
  const near = wall(context, width * 0.86, width * 1.04, height * 1.02, height * 0.85, random, unit, seed + 2);
  cluster(context, near[2] ?? [width * 0.9, height * 0.4], -Math.PI / 2 - 0.5, height * 0.2, 4, random, unit);
  inkedEdges(context, width, height, random, 0.85);
  spatter(context, width, height, random, 8, INK);
}
