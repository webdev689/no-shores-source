// An open ledger on a dark table: its two pages ruled in columns, names down them in a cramped hand and sums against
// them, tally marks in fives, a seal stamped over a page in dull red, coins spilled beside it, and a candle burning
// low at its corner. The hand is drawn, never written: no word on the page can be read.
import {
  between,
  type Colour,
  css,
  darker,
  dryBrush,
  glow,
  INK,
  type Ink2D,
  pen,
  PARCHMENT,
  type Point,
  randomOf,
  type Random,
  roughRound,
  spatter,
  trace,
  wash,
  WASH,
} from '../inkKit.ts';
import type { PlateLayers } from './layers.ts';
import { paper } from '../inkPaper.ts';
import { box, smoothed } from '../shapes.ts';
import { inkedEdges } from './scenery.ts';
import { table } from './charts.ts';

const RULE: Colour = [140, 60, 44];
const STAMP: Colour = [150, 44, 36];

/** A run of cramped handwriting from `from`, `long` across and `tall` high: loops and strokes that read as a hand,
 *  broken into words, and never as letters. */
function scrawl(context: Ink2D, from: Point, long: number, tall: number, random: Random, unit: number): void {
  let x = from[0];
  while (x < from[0] + long) {
    const word = Math.min(from[0] + long - x, tall * between(random, 1.5, 5));
    const points: Point[] = [];
    for (let step = 0; step <= word / (tall * 0.22); step++) {
      const along = x + step * tall * 0.22;
      const rise = (step % 2 ? -1 : 0.2) * tall * between(random, 0.35, 0.7) + (random() < 0.12 ? -tall * 0.6 : 0);
      points.push([along, from[1] + rise]);
    }
    if (points.length > 1)
      pen(context, smoothed(points, 1, true), Math.max(0.6, unit * 0.0012), random, {
        alpha: 0.85,
        tremble: tall * 0.05,
      });
    x += word + tall * between(random, 0.6, 1.1);
  }
}

/** Tally marks at `from`, `count` of them: four strokes and the fifth across them, a gap between fives. */
function tally(context: Ink2D, from: Point, count: number, tall: number, random: Random, unit: number): void {
  for (let mark = 0; mark < count; mark++) {
    const five = Math.floor(mark / 5);
    const x = from[0] + five * tall * 1.6 + (mark % 5) * tall * 0.28;
    if (mark % 5 === 4)
      pen(
        context,
        [
          [x - tall * 1.2, from[1] - tall * 0.1],
          [x + tall * 0.05, from[1] - tall * 0.85],
        ],
        Math.max(0.7, unit * 0.0015),
        random,
      );
    else
      pen(
        context,
        [
          [x, from[1]],
          [x + tall * 0.05, from[1] - tall],
        ],
        Math.max(0.7, unit * 0.0015),
        random,
      );
  }
}

/** A page `wide` by `tall` from its corner, ruled and filled; its spine side `spine` (-1 left, 1 right) shaded. */
function page(
  context: Ink2D,
  corner: Point,
  wide: number,
  tall: number,
  spine: -1 | 1,
  random: Random,
  unit: number,
): void {
  const sheet = box(corner[0], corner[1], wide, tall);
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(PARCHMENT);
  trace(context, sheet, true);
  context.fill();
  context.restore();
  wash(context, sheet, WASH.sepia, random, { alpha: 0.25, grains: 4, edge: 0.8 });
  const spineX = spine < 0 ? corner[0] : corner[0] + wide;
  wash(context, sheet, WASH.umber, random, {
    alpha: 0.55,
    grains: 0,
    edge: 0,
    layers: 1,
    fade: [
      [spineX, 0],
      [spineX - spine * wide * 0.18, 0],
    ],
  });
  const line = tall / 26;
  for (let row = 3; row < 25; row++)
    pen(
      context,
      [
        [corner[0] + wide * 0.04, corner[1] + row * line],
        [corner[0] + wide * 0.96, corner[1] + row * line],
      ],
      Math.max(0.5, unit * 0.0008),
      random,
      { colour: [120, 130, 140], alpha: 0.45 },
    );
  const columns = [0.08, 0.6, 0.78, 0.92];
  for (const share of columns) {
    const x = corner[0] + wide * share;
    for (const twin of [0, unit * 0.004])
      pen(
        context,
        [
          [x + twin, corner[1] + line * 1.5],
          [x + twin, corner[1] + tall - line],
        ],
        Math.max(0.6, unit * 0.001),
        random,
        { colour: RULE, alpha: 0.7 },
      );
  }
  scrawl(context, [corner[0] + wide * 0.12, corner[1] + line * 2.2], wide * 0.4, line * 0.6, random, unit);
  for (let row = 3; row < 24; row++) {
    if (random() < 0.12) continue;
    const y = corner[1] + (row + 0.75) * line;
    scrawl(context, [corner[0] + wide * 0.1, y], wide * between(random, 0.25, 0.46), line * 0.45, random, unit);
    scrawl(context, [corner[0] + wide * 0.63, y], wide * 0.1, line * 0.45, random, unit);
    if (random() < 0.55)
      tally(context, [corner[0] + wide * 0.8, y + line * 0.1], 1 + Math.floor(random() * 9), line * 0.55, random, unit);
  }
}

/** A seal stamped in dull red at `middle`: a ring, the balance inside it, the ink missing where the stamp met
 *  little. */
function seal(context: Ink2D, middle: Point, radius: number, random: Random): void {
  context.save();
  context.globalCompositeOperation = 'multiply';
  context.strokeStyle = css(STAMP, 0.85);
  for (const [reach, width] of [
    [radius, radius * 0.1],
    [radius * 0.78, radius * 0.05],
  ] as const) {
    context.lineWidth = width;
    trace(context, roughRound(middle, reach, 0.03, Math.floor(random() * 1e6)), true);
    context.stroke();
  }
  context.restore();
  const beam = radius * 0.45;
  const stroke = Math.max(1, radius * 0.06);
  pen(
    context,
    [
      [middle[0], middle[1] - radius * 0.5],
      [middle[0], middle[1] + radius * 0.45],
    ],
    stroke,
    random,
    { colour: STAMP },
  );
  pen(
    context,
    [
      [middle[0] - beam, middle[1] - radius * 0.35],
      [middle[0] + beam, middle[1] - radius * 0.35],
    ],
    stroke,
    random,
    { colour: STAMP },
  );
  for (const side of [-1, 1]) {
    const end: Point = [middle[0] + side * beam, middle[1] - radius * 0.35];
    pen(
      context,
      [[end[0] - radius * 0.15, middle[1] + radius * 0.05], end, [end[0] + radius * 0.15, middle[1] + radius * 0.05]],
      stroke * 0.6,
      random,
      { colour: STAMP },
    );
    pen(
      context,
      [
        [end[0] - radius * 0.18, middle[1] + radius * 0.05],
        [end[0], middle[1] + radius * 0.18],
        [end[0] + radius * 0.18, middle[1] + radius * 0.05],
      ],
      stroke,
      random,
      { colour: STAMP },
    );
  }
  // Where the stamp met the paper lightly, the ink did not take.
  context.save();
  context.globalCompositeOperation = 'source-over';
  for (let gap = 0; gap < 30; gap++) {
    const angle = random() * Math.PI * 2;
    const away = radius * Math.sqrt(random()) * 1.05;
    context.fillStyle = css(PARCHMENT, between(random, 0.3, 0.7));
    context.fillRect(
      middle[0] + Math.cos(angle) * away,
      middle[1] + Math.sin(angle) * away,
      radius * 0.08,
      radius * 0.05,
    );
  }
  context.restore();
}

/** A coin at `middle`: gold, a rim, a worn face, light on one side, a shadow under it. */
function coin(context: Ink2D, middle: Point, radius: number, random: Random, unit: number): void {
  const rim = roughRound(middle, radius, 0.02, Math.floor(random() * 1e6), 0.85);
  wash(
    context,
    rim.map(([x, y]): Point => [x + radius * 0.25, y + radius * 0.3]),
    INK,
    random,
    { alpha: 0.5, grains: 0, edge: 0 },
  );
  context.save();
  context.fillStyle = css(WASH.gold);
  trace(context, rim, true);
  context.fill();
  context.restore();
  wash(context, rim, darker(WASH.gold, 0.45), random, {
    alpha: 0.6,
    grains: 3,
    edge: 0.9,
    fade: [
      [middle[0] + radius, middle[1] + radius],
      [middle[0] - radius, middle[1] - radius],
    ],
  });
  pen(context, [...rim, rim[0] as Point], Math.max(0.8, unit * 0.002), random);
  const face = roughRound(middle, radius * 0.72, 0.02, 3, 0.85);
  pen(context, [...face, face[0] as Point], Math.max(0.6, unit * 0.001), random, { alpha: 0.6 });
  pen(
    context,
    [
      [middle[0] - radius * 0.5, middle[1] - radius * 0.5],
      [middle[0] - radius * 0.1, middle[1] - radius * 0.7],
    ],
    Math.max(0.6, unit * 0.0015),
    random,
    { colour: [250, 226, 160], alpha: 0.8 },
  );
}

/** A candle burned low in a dish at `foot`: wax run down it, its flame, and its light thrown round. */
function candle(context: Ink2D, foot: Point, tall: number, random: Random, unit: number): void {
  const wide = tall * 0.32;
  const dish = roughRound(foot, wide * 1.6, 0.03, 9, 0.35);
  context.save();
  context.fillStyle = css(darker(WASH.gold, 0.35));
  trace(context, dish, true);
  context.fill();
  context.restore();
  pen(context, [...dish, dish[0] as Point], unit * 0.002, random);
  const body = box(foot[0] - wide / 2, foot[1] - tall, wide, tall);
  context.save();
  context.fillStyle = css([226, 214, 186]);
  trace(context, body, true);
  context.fill();
  context.restore();
  wash(context, body, WASH.sepia, random, {
    alpha: 0.4,
    grains: 2,
    edge: 0.6,
    fade: [
      [foot[0] + wide / 2, 0],
      [foot[0] - wide / 2, 0],
    ],
  });
  dryBrush(
    context,
    [
      [foot[0] - wide * 0.2, foot[1] - tall],
      [foot[0] - wide * 0.25, foot[1] - tall * 0.5],
    ],
    wide * 0.22,
    random,
    { colour: [210, 196, 166], alpha: 0.9 },
  );
  pen(context, [...body, body[0] as Point], unit * 0.002, random);
  const flame: Point[] = smoothed(
    [
      [foot[0] - wide * 0.18, foot[1] - tall - wide * 0.1],
      [foot[0], foot[1] - tall - wide * 1.1],
      [foot[0] + wide * 0.18, foot[1] - tall - wide * 0.1],
      [foot[0], foot[1] - tall + wide * 0.05],
    ],
    2,
  );
  glow(context, [foot[0], foot[1] - tall - wide * 0.4], tall * 2.2, WASH.ember, 0.55);
  context.save();
  context.fillStyle = css([240, 200, 120], 0.95);
  trace(context, flame, true);
  context.fill();
  context.restore();
  pen(
    context,
    [
      [foot[0], foot[1] - tall],
      [foot[0], foot[1] - tall - wide * 0.25],
    ],
    unit * 0.002,
    random,
  );
}

export function drawLedger(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(context, width, height, random, { age: 0.4 });
  table(context, width, height, random, unit);
  context = layers.middle;
  // The book: its board under the pages, then the two pages, the gutter dark between them.
  const [wide, tall] = [width * 0.33, height * 0.78];
  const middle = width * 0.47;
  const top = height * 0.1;
  const boards = box(middle - wide - unit * 0.02, top - unit * 0.015, wide * 2 + unit * 0.04, tall + unit * 0.03);
  wash(
    context,
    boards.map(([x, y]): Point => [x + unit * 0.02, y + unit * 0.025]),
    INK,
    random,
    { alpha: 0.6, grains: 0, edge: 0 },
  );
  context.save();
  context.fillStyle = css([88, 40, 30]);
  trace(context, boards, true);
  context.fill();
  context.restore();
  pen(context, [...boards, boards[0] as Point], unit * 0.003, random);
  page(context, [middle - wide, top], wide, tall, 1, random, unit);
  page(context, [middle, top], wide, tall, -1, random, unit);
  dryBrush(
    context,
    [
      [middle, top],
      [middle, top + tall],
    ],
    unit * 0.006,
    random,
    { dryness: 0.1, pressure: () => 0.9 },
  );
  seal(context, [middle + wide * 0.62, top + tall * 0.78], unit * 0.07, random);
  context = layers.near;
  // Coins spilled at the book's foot and a stack of them.
  for (let one = 0; one < 9; one++)
    coin(
      context,
      [middle + wide * between(random, 0.75, 1.3), top + tall * between(random, 0.75, 1.05)],
      unit * between(random, 0.025, 0.032),
      random,
      unit,
    );
  for (let stacked = 0; stacked < 6; stacked++)
    coin(context, [middle + wide * 1.22, top + tall * 0.55 - stacked * unit * 0.008], unit * 0.034, random, unit);
  candle(context, [middle - wide * 1.12, top + tall * 0.3], unit * 0.16, random, unit);
  inkedEdges(context, width, height, random, 0.9);
  spatter(context, width, height, random, 6);
}
