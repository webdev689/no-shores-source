// The Tithe's ledger open on a table in a dark room, a candle burning down beside it and its light falling off into
// the dark: the book seen a little from the front, its pages curving up into the gutter and their edges thick under
// them; ruled in columns, names and cargoes down them in a close hand, sums beside, some struck through, the Tithe's
// balance stamped in black at a page's foot. The pen is laid down across the page by the last entry, half made and its
// ink still wet, a blot where the nib rests; coins lie spilled at the book's foot, the inkpot by them.
import {
  between,
  type Colour,
  darker,
  INK,
  type Ink2D,
  PARCHMENT,
  type Point,
  randomOf,
  type Random,
  spatter,
  wash,
} from '../inkKit.ts';
import { contour, ellipseArc, follow, lay, lightPool, nightfall, rowsBetween, solid, strokes } from '../inkForm.ts';
import { paper } from '../inkPaper.ts';
import { smoothed } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';
import { candle, inkpot, quill, table } from './desk.ts';
import { inkedEdges, nightOver } from './scenery.ts';
import { figures, script } from './writing.ts';

const BROWN_INK: Colour = [44, 30, 20];
const BRASS: Colour = [160, 122, 60];

/** A point on the page with corners `page` (top left, top right, foot right, foot left) at `uShare` across and `vShare`
 *  down, lifted by `lift` toward the gutter at `gutterU`, where the page curves up into the binding. */
function onPage(page: readonly Point[], uShare: number, vShare: number, gutterU: number, lift: number): Point {
  const [a, b, cornerC, cornerD] = page as [Point, Point, Point, Point];
  const top: Point = [a[0] + (b[0] - a[0]) * uShare, a[1] + (b[1] - a[1]) * uShare];
  const foot: Point = [
    cornerD[0] + (cornerC[0] - cornerD[0]) * uShare,
    cornerD[1] + (cornerC[1] - cornerD[1]) * uShare,
  ];
  const near = Math.max(0, 1 - Math.abs(uShare - gutterU) / 0.18);
  return [top[0] + (foot[0] - top[0]) * vShare, top[1] + (foot[1] - top[1]) * vShare - lift * near * near];
}

/** One page of the book, its corners `page`, its gutter toward `gutterU`: ruled, columned, written. */
function writtenPage(
  context: Ink2D,
  page: readonly Point[],
  gutterU: number,
  unit: number,
  random: Random,
  stop = 22,
): Point {
  const spot = (uShare: number, vShare: number) => onPage(page, uShare, vShare, gutterU, unit * 0.03);
  const outline = [
    ...Array.from({ length: 13 }, (_none, step) => spot(step / 12, 0)),
    ...Array.from({ length: 13 }, (_none, step) => spot(1 - step / 12, 1)),
  ];
  solid(context, outline, PARCHMENT);
  wash(context, outline, [180, 150, 110], random, { alpha: 0.45, layers: 2, grains: 4, edge: 0.6 });
  // Darker into the gutter, where the page turns away from the light.
  const gutter = spot(gutterU, 0.5);
  const away = spot(gutterU > 0.5 ? gutterU - 0.25 : gutterU + 0.25, 0.5);
  wash(context, outline, [80, 58, 38], random, { alpha: 0.75, layers: 1, grains: 0, edge: 0, fade: [gutter, away] });
  // Rules across, the columns down, the heading.
  const rows = 22;
  const rules: Point[][] = [];
  for (let row = 3; row < rows; row++)
    rules.push(Array.from({ length: 9 }, (_none, step) => spot(0.05 + step * 0.1125, row / rows)));
  strokes(context, rules, Math.max(0.5, unit * 0.0009), { colour: [110, 120, 130], alpha: 0.5 });
  const columns: Point[][] = [];
  for (const uShare of [0.08, 0.56, 0.74, 0.9]) columns.push([spot(uShare, 2 / rows), spot(uShare, 0.97)]);
  strokes(context, columns, Math.max(0.6, unit * 0.0012), { colour: [120, 40, 30], alpha: 0.55 });
  const size = unit * 0.011;
  const ink: Point[][] = [];
  const heavy: Point[][] = [];
  let wet: Point[][] = [];
  let last = spot(0.1, 3 / rows);
  for (const word of script(spot(0.12, 1.6 / rows), unit * 0.12, size * 1.3, random, true)) heavy.push(word);
  // The entries: a ship's name, its cargo, the tenth taken in figures, the running count; some struck through.
  for (let row = 3; row < Math.min(stop, rows - 1); row++) {
    if (random() < 0.08 && row < stop - 1) continue;
    const base = spot(0.1, (row + 0.78) / rows);
    const end = spot(0.53, (row + 0.78) / rows);
    const words = script(base, (end[0] - base[0]) * between(random, 0.5, 0.98), size, random, true);
    // The last entry is the one just written: its ink still wet, and stopped at the name.
    if (row === stop - 1) {
      wet = words;
      last = words.at(-1)?.at(-1) ?? base;
      break;
    }
    ink.push(...words);
    if (random() < 0.12 && words.length) ink.push([base, [end[0] - (end[0] - base[0]) * 0.2, base[1] - size * 0.5]]);
    const sum = spot(0.58, (row + 0.78) / rows);
    ink.push(...figures(sum, 2 + Math.floor(random() * 3), size * 1.1, random));
    const count = spot(0.76, (row + 0.78) / rows);
    ink.push(...figures(count, 3 + Math.floor(random() * 2), size * 1.1, random));
    if (random() < 0.3) ink.push(...figures(spot(0.915, (row + 0.78) / rows), 1, size, random));
  }
  strokes(context, ink, Math.max(0.6, unit * 0.0013), { colour: BROWN_INK, alpha: 0.85 });
  strokes(context, heavy, Math.max(0.8, unit * 0.002), { colour: BROWN_INK, alpha: 0.9 });
  strokes(context, wet, Math.max(0.8, unit * 0.0017), { colour: [24, 14, 8], alpha: 1 });
  strokes(
    context,
    wet.map((word) => word.map(([x, y]): Point => [x - unit * 0.0006, y - unit * 0.0006])),
    Math.max(0.4, unit * 0.0006),
    { colour: [220, 200, 170], alpha: 0.55, mode: 'screen' },
  );
  contour(context, outline, unit * 0.002, [0, 0], random, { colour: darker(PARCHMENT, 0.5) });
  return last;
}

/** The Tithe's balance stamped in black at `middle`, `size` across, the ring round it broken where the stamp ran
 *  dry. */
function stamp(context: Ink2D, middle: Point, size: number, random: Random): void {
  const ring = ellipseArc(middle, size, size * 0.8, 0, Math.PI * 2, 40);
  follow(context, [ring, ellipseArc(middle, size * 0.85, size * 0.68, 0, Math.PI * 2, 40)], random, {
    width: size * 0.06,
    colour: [24, 20, 20],
    alpha: 0.85,
    density: () => 0.8,
    tremble: 0,
  });
  const beam: Point[][] = [
    [
      [middle[0], middle[1] - size * 0.5],
      [middle[0], middle[1] + size * 0.45],
    ],
    [
      [middle[0] - size * 0.5, middle[1] - size * 0.32],
      [middle[0] + size * 0.5, middle[1] - size * 0.32],
    ],
    [
      [middle[0] - size * 0.25, middle[1] + size * 0.45],
      [middle[0] + size * 0.25, middle[1] + size * 0.45],
    ],
  ];
  for (const side of [-1, 1]) {
    const end: Point = [middle[0] + side * size * 0.5, middle[1] - size * 0.32];
    beam.push([[end[0] - size * 0.15, end[1] + size * 0.35], end, [end[0] + size * 0.15, end[1] + size * 0.35]]);
    beam.push(ellipseArc([end[0], end[1] + size * 0.35], size * 0.18, size * 0.08, 0, Math.PI, 8));
  }
  strokes(context, beam, size * 0.07, { colour: [24, 20, 20], alpha: 0.85 });
}

/** A coin at `middle` lying flat, `size` across, a little tilted: its rim, its face's mark, its edge's thickness. */
function coin(context: Ink2D, middle: Point, size: number, light: Point, random: Random): void {
  const face = ellipseArc(middle, size, size * 0.55, 0, Math.PI * 2, 18);
  solid(
    context,
    face.map(([x, y]): Point => [x, y + size * 0.12]),
    darker(BRASS, 0.5),
  );
  solid(context, face, BRASS);
  strokes(context, [ellipseArc(middle, size * 0.72, size * 0.4, 0, Math.PI * 2, 16)], size * 0.06, {
    colour: darker(BRASS, 0.45),
    alpha: 0.8,
  });
  strokes(
    context,
    [
      [
        [middle[0] - size * 0.3, middle[1]],
        [middle[0] + size * 0.3, middle[1]],
      ],
      [
        [middle[0], middle[1] - size * 0.25],
        [middle[0], middle[1] + size * 0.2],
      ],
    ],
    size * 0.06,
    { colour: darker(BRASS, 0.5), alpha: 0.8 },
  );
  lightPool(context, [middle[0] - size * 0.3, middle[1] - size * 0.15], size * 0.5, [250, 220, 160], 0.5);
  contour(context, face, Math.max(0.6, size * 0.05), light, random);
}

export function drawLedger(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  // The candle's flame, where its glow breathes (pictures.ts): the candle burns under it beside the book.
  const flame: Point = [width * 0.193, height * 0.243];
  paper(context, width, height, random, { age: 0.4 });
  table(context, width, height, random, unit);
  nightfall(context, width, height, flame, width * 0.75, 0.85);
  context = layers.middle;
  // The book, seen a little from the front: boards, the thick block of pages under them, the two pages curving up
  // into the gutter.
  const [left, right, far, near] = [width * 0.29, width * 0.9, height * 0.1, height * 0.86];
  const inset = width * 0.03;
  const gutterX = (left + right) / 2;
  const boards: Point[] = [
    [left + inset - unit * 0.02, far - unit * 0.02],
    [right - inset + unit * 0.02, far - unit * 0.02],
    [right + unit * 0.025, near + unit * 0.05],
    [left - unit * 0.025, near + unit * 0.05],
  ];
  solid(
    context,
    boards.map(([x, y]): Point => [x + unit * 0.03, y + unit * 0.035]),
    INK,
    0.6,
  );
  solid(context, boards, [70, 34, 26]);
  lay(context, boards, random, { angle: 0.3, spacing: unit * 0.004, alpha: 0.6, cross: [1.9] });
  const block: Point[] = [
    [left, near],
    [right, near],
    [right + unit * 0.005, near + unit * 0.035],
    [left - unit * 0.005, near + unit * 0.035],
  ];
  solid(context, block, [214, 200, 168]);
  follow(
    context,
    rowsBetween(
      [
        [left, near],
        [gutterX, near + unit * 0.01],
        [right, near],
      ],
      [
        [left, near + unit * 0.035],
        [gutterX, near + unit * 0.04],
        [right, near + unit * 0.035],
      ],
      9,
    ),
    random,
    { width: unit * 0.001, colour: [110, 90, 66], alpha: 0.8, tremble: 0 },
  );
  const leftPage: Point[] = [
    [left + inset, far],
    [gutterX, far + unit * 0.01],
    [gutterX, near + unit * 0.01],
    [left, near],
  ];
  const rightPage: Point[] = [
    [gutterX, far + unit * 0.01],
    [right - inset, far],
    [right, near],
    [gutterX, near + unit * 0.01],
  ];
  writtenPage(context, leftPage, 1, unit, random);
  const written = writtenPage(context, rightPage, 0, unit, random, 12);
  strokes(
    context,
    [
      [
        [gutterX, far + unit * 0.01],
        [gutterX, near + unit * 0.01],
      ],
    ],
    unit * 0.006,
    { colour: [30, 22, 16], alpha: 0.9 },
  );
  stamp(context, onPage(leftPage, 0.72, 0.88, 1, 0), unit * 0.05, random);
  // A ribbon marker laid down the right page and hanging off its foot, its silk folded once.
  const ribbon = smoothed(
    [
      [gutterX + unit * 0.012, far + unit * 0.01],
      [gutterX + unit * 0.05, height * 0.45],
      [gutterX + unit * 0.035, near],
      [gutterX + unit * 0.07, near + unit * 0.13],
    ],
    2,
    true,
  );
  const silk = [
    ...ribbon.map(([x, y]): Point => [x - unit * 0.009, y]),
    ...[...ribbon].reverse().map(([x, y]): Point => [x + unit * 0.009, y]),
  ];
  solid(
    context,
    silk.map(([x, y]): Point => [x + unit * 0.006, y + unit * 0.006]),
    INK,
    0.35,
  );
  solid(context, silk, [96, 44, 34]);
  follow(context, [ribbon.map(([x, y]): Point => [x + unit * 0.004, y])], random, {
    width: unit * 0.003,
    colour: [40, 16, 12],
    alpha: 0.8,
  });
  // The pen laid down across the page, its nib by the last entry and a wet blot under it.
  const nib: Point = [written[0] + unit * 0.025, written[1] + unit * 0.012];
  const blot = ellipseArc(nib, unit * 0.007, unit * 0.005, 0, Math.PI * 2, 10).map(([x, y]): Point => [
    x + between(random, -1, 1) * unit * 0.0015,
    y,
  ]);
  solid(context, blot, [20, 12, 8]);
  strokes(context, [blot.slice(6, 9)], unit * 0.0012, { colour: [230, 210, 180], alpha: 0.6, mode: 'screen' });
  quill(context, nib, [width * 0.99, height * 0.9], flame, random);
  candle(context, [width * 0.19, height * 0.6], unit * 0.3, random);
  context = layers.near;
  // The coins spilled at the book's foot and a stack beside them; the inkpot.
  for (let piece = 0; piece < 8; piece++)
    coin(
      context,
      [width * between(random, 0.05, 0.3), height * between(random, 0.86, 0.98)],
      unit * between(random, 0.022, 0.03),
      flame,
      random,
    );
  for (let stacked = 0; stacked < 7; stacked++)
    coin(context, [width * 0.08, height * 0.72 - stacked * unit * 0.01], unit * 0.032, flame, random);
  inkpot(context, [width * 0.2, height * 0.8], unit * 0.1, flame, random);
  nightOver(layers, width, height, flame, width * 0.9, 0.7);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 6);
}
