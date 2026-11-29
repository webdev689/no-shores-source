// Thule's orders, as they are taken from Bailiff Hask and as Kerra reads them: the sheet alone, laid flat on a crate's
// lid by a lamp's light in the dark of the dig, folded in three and broken open, its creases still in it, the cord
// that tied it slipped off beside it; the Tithe's balance pressed in grey wax at its foot, the seal cracked through
// and crumbs of its wax about; Thule's hand down it in dense strokes faded past reading but for one line gone over
// darker and underlined twice; the dig's dust on it all, and in the lamp's light.
import {
  between,
  type Colour,
  darker,
  INK,
  type Ink2D,
  type Point,
  randomOf,
  type Random,
  spatter,
  wash,
} from '../inkKit.ts';
import { contour, ellipseArc, follow, lightPool, solid, stipple, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { smoothed } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import { oilLamp, table } from './desk.ts';
import { inkedEdges, nightOver } from './scenery.ts';
import { script } from './writing.ts';

const SHEET: Colour = [214, 196, 160];
const FADED: Colour = [92, 74, 56];
const WAX: Colour = [120, 118, 116];

/** A point on the sheet with corners `corners` (top left, top right, foot right, foot left), `across` and `down` as
 *  shares of it; the folds bow the sheet a little toward the eye between its creases. */
function onSheet(corners: readonly Point[], across: number, down: number, bow: number): Point {
  const [topLeft, topRight, footRight, footLeft] = corners as [Point, Point, Point, Point];
  const top: Point = [
    topLeft[0] + (topRight[0] - topLeft[0]) * across,
    topLeft[1] + (topRight[1] - topLeft[1]) * across,
  ];
  const foot: Point = [
    footLeft[0] + (footRight[0] - footLeft[0]) * across,
    footLeft[1] + (footRight[1] - footLeft[1]) * across,
  ];
  // Each third of the fold swells from its creases.
  const swell = Math.sin(((down * 3) % 1) * Math.PI) * bow;
  return [top[0] + (foot[0] - top[0]) * down - swell * 0.4, top[1] + (foot[1] - top[1]) * down - swell];
}

/** The Tithe's balance pressed in grey wax at `middle`, `size` across: the blob's run edge, the beam and its two pans
 *  sunk in it, and the crack where the seal was broken. */
function seal(context: Ink2D, middle: Point, size: number, random: Random): void {
  const blob = ellipseArc(middle, size * 0.55, size * 0.5, 0, Math.PI * 2, 22).map(([x, y]): Point => {
    const run = between(random, 0.88, 1.15);
    return [middle[0] + (x - middle[0]) * run, middle[1] + (y - middle[1]) * run];
  });
  solid(context, blob, WAX);
  wash(context, blob, darker(WAX, 0.45), random, {
    alpha: 0.8,
    layers: 1,
    grains: 1,
    edge: 0,
    fade: [
      [middle[0] - size * 0.4, middle[1] - size * 0.4],
      [middle[0] + size * 0.5, middle[1] + size * 0.5],
    ],
  });
  const ring = ellipseArc(middle, size * 0.36, size * 0.33, 0, Math.PI * 2, 20);
  strokes(context, [[...ring, ring[0] as Point]], size * 0.03, { colour: darker(WAX, 0.6), alpha: 0.85 });
  const beam: Point[] = [
    [middle[0] - size * 0.22, middle[1] - size * 0.06],
    [middle[0] + size * 0.22, middle[1] - size * 0.06],
  ];
  const post: Point[] = [
    [middle[0], middle[1] - size * 0.18],
    [middle[0], middle[1] + size * 0.2],
  ];
  const pans = [-1, 1].map((side) =>
    ellipseArc([middle[0] + side * size * 0.2, middle[1] + size * 0.08], size * 0.09, size * 0.04, 0, Math.PI, 6),
  );
  strokes(context, [beam, post, ...pans], size * 0.04, { colour: darker(WAX, 0.7), alpha: 0.9 });
  strokes(context, [beam.map(([x, y]): Point => [x + size * 0.015, y + size * 0.02])], size * 0.02, {
    colour: [200, 198, 192],
    alpha: 0.6,
    mode: 'screen',
  });
  // Broken open: a crack across it, the halves a hair apart.
  const crack: Point[] = [
    [middle[0] - size * 0.55, middle[1] + size * 0.05],
    [middle[0] - size * 0.2, middle[1] - size * 0.02],
    [middle[0] + size * 0.05, middle[1] + size * 0.08],
    [middle[0] + size * 0.3, middle[1] - size * 0.01],
    [middle[0] + size * 0.6, middle[1] + size * 0.04],
  ];
  strokes(context, [crack], size * 0.05, { colour: [24, 20, 18], alpha: 0.95, mode: 'source-over' });
  contour(context, blob, size * 0.03, [middle[0] - size, middle[1] - size], random);
}

/** The sheet's corners as shares of the plate (top left, top right, foot right, foot left): laid flat on the lid. */
const CORNERS: readonly Point[] = [
  [0.31, 0.2],
  [0.77, 0.19],
  [0.82, 0.72],
  [0.27, 0.74],
];

/** A point on the sheet on a plate `width` by `height`, `across` and `down` it as shares. */
function onPlate(width: number, height: number, across: number, down: number): Point {
  const corners = CORNERS.map(([x, y]): Point => [width * x, height * y]);
  return onSheet(corners, across, down, Math.min(width, height) * 0.014);
}

/** The broken seal's middle and size on a plate `width` by `height`: at the sheet's foot. */
export function sealOf(width: number, height: number): { middle: Point; size: number } {
  return { middle: onPlate(width, height, 0.5, 0.93), size: Math.min(width, height) * 0.1 };
}

export function drawOrders(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(context, width, height, random, { age: 0.8 });
  // A crate's lid in the dig, its planks worn, and the lamp standing on it at the left.
  table(context, width, height, random, unit);
  // Each plank its own tone, its upper edge catching the lamp, the lid's dust in its seams.
  for (let row = 0; row < 7; row++) {
    const [top, foot] = [(row * height) / 7 + unit * 0.004, ((row + 1) * height) / 7 - unit * 0.004];
    const board: Point[] = [
      [-9, top],
      [width + 9, top],
      [width + 9, foot],
      [-9, foot],
    ];
    wash(context, board, random() < 0.5 ? [120, 86, 52] : [30, 20, 12], random, {
      alpha: 0.3,
      layers: 1,
      grains: 4,
      edge: 0,
    });
    strokes(
      context,
      [
        [
          [-9, top + unit * 0.003],
          [width + 9, top + unit * 0.003],
        ],
      ],
      unit * 0.003,
      { colour: [200, 150, 96], alpha: 0.35, mode: 'screen' },
    );
  }
  const nails: Point[][] = [];
  for (let row = 1; row < 8; row++)
    for (const across of [0.04, 0.5, 0.96]) {
      const [x, y] = [width * (across + between(random, -0.01, 0.01)), (row * height) / 7 + unit * 0.012];
      nails.push(ellipseArc([x, y], unit * 0.005, unit * 0.004, 0, Math.PI * 2, 8));
    }
  for (const head of nails) solid(context, head, [24, 20, 18], 0.9);
  strokes(
    context,
    nails.map((head) => head.slice(1, 4).map(([x, y]): Point => [x, y - unit * 0.001])),
    unit * 0.0015,
    { colour: [180, 160, 130], alpha: 0.5, mode: 'screen' },
  );
  lightPool(context, [width * 0.15, height * 0.45], unit * 1.2, [236, 180, 110], 0.45);
  const flame = oilLamp(context, [width * 0.15, height * 0.7], unit * 0.38, random);
  context = layers.middle;
  // The sheet laid flat on the lid, seen a little from the front: folded in three and opened, its creases across it.
  const spot = (across: number, down: number) => onPlate(width, height, across, down);
  const edge = (from: number, to: number, down: number) =>
    Array.from({ length: 13 }, (_none, step) => spot(from + ((to - from) * step) / 12, down));
  const outline = [...edge(0, 1, 0), ...edge(1, 0, 1)].map(([x, y], index): Point => {
    // A ragged edge where the seal tore it, at the foot.
    const torn = index > 13 && index < 20 ? between(random, -1, 1) * unit * 0.004 : 0;
    return [x, y + torn];
  });
  // The cord that tied it, slipped off and lying under its foot.
  const cord = smoothed(
    [
      spot(0.56, 0.9),
      spot(0.7, 1.04),
      [width * 0.84, height * 0.8],
      [width * 0.93, height * 0.74],
      [width * 0.9, height * 0.66],
    ],
    3,
    true,
  );
  strokes(context, [cord.map(([x, y]): Point => [x + unit * 0.006, y + unit * 0.006])], unit * 0.008, {
    colour: INK,
    alpha: 0.5,
  });
  strokes(context, [cord], unit * 0.007, { colour: [96, 92, 86], alpha: 1, mode: 'source-over' });
  follow(context, [cord.map(([x, y], index): Point => [x, y + Math.sin(index * 1.7) * unit * 0.0015])], random, {
    width: unit * 0.0018,
    colour: [40, 36, 32],
    alpha: 0.8,
  });
  // Its shadow on the wood, away from the lamp, close under it as it lies.
  solid(
    context,
    outline.map(([x, y]): Point => [x + unit * 0.014, y + unit * 0.012]),
    INK,
    0.55,
  );
  solid(context, outline, SHEET);
  wash(context, outline, [170, 140, 100], random, { alpha: 0.5, layers: 2, grains: 4, edge: 0.6 });
  // Each third shaded as it bows from its creases, the side away from the lamp darker.
  for (let third = 0; third < 3; third++) {
    const panel = [...edge(0, 1, third / 3 + 0.001), ...edge(1, 0, (third + 1) / 3 - 0.001)];
    wash(context, panel, [90, 66, 44], random, {
      alpha: 0.45,
      layers: 1,
      grains: 0,
      edge: 0,
      fade: [spot(0.15, third / 3 + 0.05), spot(1, (third + 1) / 3)],
    });
  }
  const creases = [1 / 3, 2 / 3].map((down) => edge(0, 1, down));
  strokes(context, creases, unit * 0.004, { colour: [70, 52, 36], alpha: 0.85 });
  strokes(
    context,
    creases.map((line) => line.map(([x, y]): Point => [x, y - unit * 0.003])),
    unit * 0.002,
    { colour: [240, 220, 180], alpha: 0.6, mode: 'screen' },
  );
  // Thule's hand, close and slanting, faded past reading; one line gone over darker, underlined twice.
  const faded: Point[][] = [];
  let underlined: Point[][] = [];
  const kept = 12;
  let keptReach = 0.9;
  for (let row = 0; row < 21; row++) {
    const down = 0.07 + row * 0.038;
    const from = spot(0.08 + (row === 0 ? 0.04 : 0), down);
    const reach = 0.92 - between(random, 0, 0.2);
    const to = spot(reach, down);
    const words = script(from, to[0] - from[0], unit * 0.016, random, row % 5 === 0).map((word) =>
      word.map(([x, y]): Point => [x, y + ((x - from[0]) / Math.max(1, to[0] - from[0])) * (to[1] - from[1])]),
    );
    if (row === kept) [underlined, keptReach] = [words, reach];
    else faded.push(...words);
  }
  strokes(context, faded, unit * 0.0022, { colour: FADED, alpha: 0.4 });
  strokes(context, underlined, unit * 0.003, { colour: [30, 20, 14], alpha: 0.95 });
  const lineDown = 0.07 + kept * 0.038 + 0.012;
  const rule = (lift: number) =>
    Array.from({ length: 9 }, (_none, step): Point => {
      const along = spot(0.07 + (step * (keptReach - 0.05)) / 8, lineDown + lift);
      return [along[0], along[1] + Math.sin(step * 1.3) * unit * 0.002];
    });
  strokes(context, [rule(0), rule(0.012)], unit * 0.003, { colour: [30, 20, 14], alpha: 0.9 });
  // The seal at the foot, broken, and crumbs of its wax on the paper and the wood.
  const { middle: sealAt, size: sealSize } = sealOf(width, height);
  seal(context, sealAt, sealSize, random);
  for (let crumb = 0; crumb < 7; crumb++) {
    const [x, y] = [sealAt[0] + between(random, -1, 1) * unit * 0.1, sealAt[1] + between(random, 0.02, 0.09) * unit];
    const size = unit * between(random, 0.004, 0.009);
    solid(context, ellipseArc([x, y], size, size * 0.7, random(), Math.PI * 2 + random(), 6), WAX);
    contour(context, ellipseArc([x, y], size, size * 0.7, 0, Math.PI * 2, 6), unit * 0.001, flame, random);
  }
  // The dig's dust on it: grit, a thumb's smudge, a drift along the lower crease.
  stipple(context, outline, 2600, unit * 0.0014, random, {
    colour: [96, 84, 70],
    alpha: 0.6,
    density: (x, y) => 0.3 + 0.7 * Math.max(0, 1 - Math.abs(y - (spot(0.5, 2 / 3)[1] ?? 0)) / (unit * 0.08)),
  });
  wash(context, ellipseArc(spot(0.74, 0.22), unit * 0.05, unit * 0.035, 0, Math.PI * 2, 14), [110, 92, 72], random, {
    alpha: 0.2,
    layers: 1,
    grains: 2,
    edge: 0.6,
  });
  contour(context, outline, unit * 0.003, flame, random);
  context = layers.near;
  // Dust hanging in the lamp's light.
  const motes: Point[][] = [];
  for (let mote = 0; mote < 160; mote++) {
    const reach = unit * 0.5 * Math.sqrt(random());
    const turn = random() * Math.PI * 2;
    const [x, y] = [flame[0] + Math.cos(turn) * reach * 1.6, flame[1] + Math.sin(turn) * reach];
    if (x < 0 || x > width || y < 0 || y > height) continue;
    motes.push([
      [x, y],
      [x + 0.6, y + 0.6],
    ]);
  }
  strokes(context, motes, unit * 0.002, { colour: [230, 200, 150], alpha: 0.55, mode: 'screen' });
  nightOver(layers, width, height, flame, width * 0.85, 0.85);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 6, darker(INK, 0));
}
