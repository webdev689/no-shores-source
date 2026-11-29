// Thule's orders, as they are taken from Bailiff Hask and as Kerra reads them: the paper held up in a gloved hand by
// a lamp's light in the dark of the dig, folded in three and broken open, its creases still in it; the Tithe's
// balance pressed in grey wax at its foot, the seal cracked through; Thule's hand down it in dense strokes faded past
// reading but for one line gone over darker and underlined; the dig's dust on it all, and in the lamp's light.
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
import { contour, ellipseArc, follow, lay, lightPool, rowsBetween, solid, stipple, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { smoothed } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import { oilLamp } from './desk.ts';
import { limb } from './figures.ts';
import { inkedEdges, nightOver } from './scenery.ts';
import { script } from './writing.ts';

const SHEET: Colour = [214, 196, 160];
const FADED: Colour = [92, 74, 56];
const WAX: Colour = [120, 118, 116];
const LEATHER: Colour = [46, 36, 30];
const IRON: Colour = [82, 84, 88];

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

/** The gloved hand holding the sheet's right edge at `grip`, `size` its length: a leather glove with its cuff and an
 *  iron plate over its knuckles, the grey tunic's sleeve, and its fingers, all behind the sheet (`part` 'behind', drawn
 *  before it); or the thumb over the paper, pressing it (`part` 'thumb', drawn after). */
function glove(
  context: Ink2D,
  grip: Point,
  size: number,
  light: Point,
  random: Random,
  part: 'behind' | 'thumb',
): void {
  const spot = (x: number, y: number): Point => [grip[0] + x * size, grip[1] + y * size];
  if (part === 'thumb') {
    const thumb = limb(spot(0.24, -0.3), spot(0.04, -0.4), spot(-0.16, -0.34), size * 0.15);
    const tip = ellipseArc(spot(-0.16, -0.34), size * 0.07, size * 0.065, 0, Math.PI * 2, 12);
    for (const shape of [thumb, tip]) solid(context, shape, LEATHER);
    lay(context, thumb, random, { angle: 0.8, spacing: Math.max(1.2, size * 0.018), alpha: 0.5 });
    for (const shape of [thumb, tip]) contour(context, shape, size * 0.016, light, random);
    strokes(context, [[spot(0.18, -0.36), spot(0.0, -0.43), spot(-0.16, -0.41)]], size * 0.012, {
      colour: [210, 160, 100],
      alpha: 0.5,
      mode: 'screen',
    });
    return;
  }
  // The sleeve and the cuff, coming in from the right edge of the plate.
  const sleeve: Point[] = [spot(0.55, -0.32), spot(1.5, -0.5), spot(1.55, 0.58), spot(0.6, 0.38)];
  solid(context, sleeve, [58, 58, 60]);
  follow(
    context,
    rowsBetween([sleeve[0] as Point, sleeve[1] as Point], [sleeve[3] as Point, sleeve[2] as Point], 9),
    random,
    {
      width: size * 0.012,
      colour: INK,
      alpha: 0.7,
    },
  );
  const cuff: Point[] = [spot(0.35, -0.36), spot(0.68, -0.4), spot(0.74, 0.42), spot(0.4, 0.38)];
  solid(context, cuff, LEATHER);
  lay(context, cuff, random, { angle: 1.4, spacing: Math.max(1.2, size * 0.02), alpha: 0.6 });
  contour(context, cuff, size * 0.014, light, random);
  // The fingers under the sheet, their ends showing past its edge below.
  for (const [down, long] of [
    [0.1, 0.26],
    [0.22, 0.24],
    [0.33, 0.2],
  ] as const) {
    const finger = limb(spot(0.3, down), spot(0.12, down + 0.05), spot(0.0 - long * 0.2, down + 0.1), size * 0.13);
    solid(context, finger, darker(LEATHER, 0.15));
    contour(context, finger, size * 0.012, light, random);
  }
  // The back of the glove, its seams stitched, the iron plate over the knuckles riveted.
  const back: Point[] = smoothed(
    [spot(0.38, -0.32), spot(0.12, -0.3), spot(0.04, -0.12), spot(0.1, 0.12), spot(0.4, 0.22)],
    1,
  );
  solid(context, back, LEATHER);
  wash(context, back, darker(LEATHER, 0.5), random, {
    alpha: 0.8,
    layers: 1,
    grains: 1,
    edge: 0,
    fade: [spot(0.1, -0.3), spot(0.3, 0.2)],
  });
  const stitches: Point[][] = [];
  for (let stitch = 0; stitch < 10; stitch++) {
    const share = stitch / 9;
    const stitchAt = spot(0.36 - share * 0.26, -0.24 + share * 0.04);
    stitches.push([stitchAt, [stitchAt[0] + size * 0.012, stitchAt[1] + size * 0.008]]);
  }
  strokes(context, stitches, size * 0.008, { colour: [150, 130, 100], alpha: 0.7, mode: 'source-over' });
  const plate: Point[] = [spot(0.1, -0.2), spot(0.24, -0.24), spot(0.27, 0.12), spot(0.12, 0.14)];
  solid(context, plate, IRON);
  lay(context, plate, random, { angle: 0.3, spacing: Math.max(1.2, size * 0.015), alpha: 0.5 });
  for (const rivet of [spot(0.14, -0.15), spot(0.22, -0.18), spot(0.15, 0.08), spot(0.23, 0.06)])
    solid(context, ellipseArc(rivet, size * 0.012, size * 0.012, 0, Math.PI * 2, 8), [170, 168, 164]);
  strokes(context, [[spot(0.11, -0.21), spot(0.24, -0.25)]], size * 0.012, {
    colour: [220, 170, 110],
    alpha: 0.6,
    mode: 'screen',
  });
  contour(context, plate, size * 0.012, light, random);
  contour(context, back, size * 0.016, light, random);
}

export function drawOrders(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(context, width, height, random, { age: 0.8 });
  // The dig's dark: rock behind, a lamp hung on the timber at the left throwing its light.
  wash(
    context,
    [
      [-9, -9],
      [width + 9, -9],
      [width + 9, height + 9],
      [-9, height + 9],
    ],
    [22, 18, 16],
    random,
    { alpha: 0.95, layers: 1, grains: 3, edge: 0 },
  );
  const rock: Point[][] = [];
  for (let seam = 0; seam < 26; seam++) {
    const y = height * between(random, 0, 1);
    const x = width * between(random, -0.1, 0.9);
    rock.push(
      Array.from({ length: 6 }, (_none, step): Point => [
        x + step * unit * 0.06,
        y + Math.sin(step + seam) * unit * 0.02,
      ]),
    );
  }
  strokes(context, rock, unit * 0.004, { colour: [60, 48, 40], alpha: 0.5, mode: 'screen' });
  const post: Point[] = [
    [width * 0.08, -9],
    [width * 0.13, -9],
    [width * 0.14, height + 9],
    [width * 0.09, height + 9],
  ];
  solid(context, post, [40, 30, 22]);
  lay(context, post, random, { angle: 1.52, spacing: unit * 0.006, alpha: 0.7 });
  const flame = oilLamp(context, [width * 0.16, height * 0.36], unit * 0.2, random);
  lightPool(context, flame, unit * 1.1, [236, 180, 110], 0.5);
  context = layers.middle;
  // The sheet, held up toward the lamp, a little turned: folded in three and opened, its creases across it.
  const corners: Point[] = [
    [width * 0.27, height * 0.1],
    [width * 0.79, height * 0.15],
    [width * 0.77, height * 0.93],
    [width * 0.3, height * 0.96],
  ];
  const bow = unit * 0.035;
  const spot = (across: number, down: number) => onSheet(corners, across, down, bow);
  const edge = (from: number, to: number, down: number) =>
    Array.from({ length: 13 }, (_none, step) => spot(from + ((to - from) * step) / 12, down));
  const outline = [...edge(0, 1, 0), ...edge(1, 0, 1)].map(([x, y], index): Point => {
    // A ragged edge where the seal tore it, at the foot.
    const torn = index > 13 && index < 20 ? between(random, -1, 1) * unit * 0.004 : 0;
    return [x, y + torn];
  });
  // The hand holding it, behind it, past its right edge.
  glove(context, spot(0.95, 0.45), unit * 0.46, flame, random, 'behind');
  // Its shadow on the dark behind, away from the lamp.
  solid(
    context,
    outline.map(([x, y]): Point => [x + unit * 0.03, y + unit * 0.03]),
    INK,
    0.45,
  );
  solid(context, outline, SHEET);
  wash(context, outline, [170, 140, 100], random, { alpha: 0.5, layers: 2, grains: 4, edge: 0.6 });
  // Each third shaded as it bows from its creases, the side away from the lamp darker.
  for (let third = 0; third < 3; third++) {
    const panel = [...edge(0, 1, third / 3 + 0.001), ...edge(1, 0, (third + 1) / 3 - 0.001)];
    wash(context, panel, [90, 66, 44], random, {
      alpha: 0.55,
      layers: 1,
      grains: 0,
      edge: 0,
      fade: [spot(0.2, third / 3 + 0.05), spot(0.9, (third + 1) / 3)],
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
  for (let row = 0; row < 21; row++) {
    const down = 0.08 + row * 0.038;
    const from = spot(0.08 + (row === 0 ? 0.04 : 0), down);
    const to = spot(0.9 - between(random, 0, 0.2), down);
    const words = script(from, to[0] - from[0], unit * 0.016, random, row % 5 === 0).map((word) =>
      word.map(([x, y]): Point => [x, y + ((x - from[0]) / Math.max(1, to[0] - from[0])) * (to[1] - from[1])]),
    );
    if (row === kept) underlined = words;
    else faded.push(...words);
  }
  strokes(context, faded, unit * 0.0022, { colour: FADED, alpha: 0.4 });
  strokes(context, underlined, unit * 0.003, { colour: [30, 20, 14], alpha: 0.95 });
  const lineDown = 0.08 + kept * 0.038 + 0.012;
  const rule = (lift: number) =>
    Array.from({ length: 9 }, (_none, step): Point => {
      const along = spot(0.08 + step * 0.09, lineDown + lift);
      return [along[0], along[1] + Math.sin(step * 1.3) * unit * 0.002];
    });
  strokes(context, [rule(0), rule(0.012)], unit * 0.003, { colour: [30, 20, 14], alpha: 0.9 });
  // The seal at the foot, broken; a smear of wax on the paper round it.
  seal(context, spot(0.5, 0.93), unit * 0.11, random);
  // The dig's dust on it: grit, a thumb's smudge, a drift along the lower crease.
  stipple(context, outline, 2600, unit * 0.0014, random, {
    colour: [96, 84, 70],
    alpha: 0.6,
    density: (x, y) => 0.3 + 0.7 * Math.max(0, 1 - Math.abs(y - (spot(0.5, 2 / 3)[1] ?? 0)) / (unit * 0.08)),
  });
  wash(context, ellipseArc(spot(0.2, 0.5), unit * 0.05, unit * 0.035, 0, Math.PI * 2, 14), [110, 92, 72], random, {
    alpha: 0.35,
    layers: 1,
    grains: 2,
    edge: 0.6,
  });
  contour(context, outline, unit * 0.003, flame, random);
  context = layers.near;
  // The gloved hand holding it, coming in from the right.
  glove(context, spot(0.95, 0.45), unit * 0.46, flame, random, 'thumb');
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
  nightOver(layers, width, height, flame, width * 0.72, 0.92);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 6, darker(INK, 0));
}
