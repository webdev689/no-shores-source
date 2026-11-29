// An old chart of the Pale Expanse: the nine lands' own coasts from the world's layout, each ringed offshore with the
// lines an old chart draws round a coast, inked heavily and washed, the sea left pale; a compass rose and its rhumb
// lines run across the whole sheet, a ruled and graduated border, a scale of leagues, the sheet torn at its edges.
import layout from '../../../../../content/world/layout.json' with { type: 'json' };
import {
  between,
  CHART_INK,
  css,
  darker,
  dryBrush,
  hatch,
  INK,
  type Ink2D,
  pen,
  type Point,
  randomOf,
  type Random,
  spatter,
  wash,
  WASH,
} from '../inkKit.ts';
import type { PlateLayers } from './layers.ts';
import { paper, tornEdge } from '../inkPaper.ts';
import { box, distanceTo, inside as pointInsideTest, offshore, pointInside, smoothed } from '../shapes.ts';
import { lay, solid, strokes } from '../inkForm.ts';
import { compassRose, rhumbLines } from './chartParts.ts';
import { dividers } from './charts.ts';
import { quill, table } from './desk.ts';
import { lightOver, nightOver } from './scenery.ts';
import { drawShip } from './ships.ts';
import { figures, script } from './writing.ts';

/** The table the sheet lies on, beyond its torn edge. */
export const TABLE: readonly [number, number, number] = [16, 12, 8];

/** The nine lands' coasts laid on a sheet `width` by `height`, inside `margin` of it. */
export function landsOn(width: number, height: number, margin: number): Point[][] {
  const coasts = layout.continents.map((land) => land.outline as [number, number][]);
  const all = coasts.flat();
  const [left, top] = [Math.min(...all.map((point) => point[0])), Math.min(...all.map((point) => point[1]))];
  const [wide, tall] = [
    Math.max(...all.map((point) => point[0])) - left,
    Math.max(...all.map((point) => point[1])) - top,
  ];
  const scale = Math.min((width - 2 * margin) / wide, (height - 2 * margin) / tall);
  const [offX, offY] = [(width - wide * scale) / 2, (height - tall * scale) / 2];
  return coasts.map((coast) =>
    smoothed(
      coast.map(([x, y]): Point => [offX + (x - left) * scale, offY + (y - top) * scale]),
      1,
    ),
  );
}

/** The open sea farthest from any land, and from each of `taken`, among a few places on the sheet: where a rose is
 *  drawn. */
function openSea(
  coasts: readonly Point[][],
  width: number,
  height: number,
  keep: number,
  taken: readonly Point[] = [],
): Point {
  let best: Point = [width * 0.5, height * 0.5];
  let room = -1;
  for (let across = 0; across <= 10; across++)
    for (let down = 0; down <= 6; down++) {
      const spot: Point = [keep + (across / 10) * (width - 2 * keep), keep + (down / 6) * (height - 2 * keep)];
      const near = Math.min(
        ...coasts.map((coast) => distanceTo(coast, spot)),
        ...taken.map((other) => Math.hypot(other[0] - spot[0], other[1] - spot[1]) / 3),
      );
      if (near > room) [best, room] = [spot, near];
    }
  return best;
}

/** High ground on a land, as an old chart draws it: a few ranges of humps, each hump's shaded side hatched. */
function hills(context: Ink2D, coast: readonly Point[], unit: number, random: Random): void {
  const ranges = Math.round(between(random, 1, 3));
  for (let range = 0; range < ranges; range++) {
    const start = Array.from({ length: 12 }, () => pointInside(coast, random)).find(
      (point) => point && distanceTo(coast, point) > unit * 0.04,
    );
    if (!start) continue;
    const heading = random() * Math.PI;
    for (let hump = 0; hump < 3 + Math.floor(random() * 4); hump++) {
      const size = unit * between(random, 0.013, 0.022);
      const spot: Point = [
        start[0] + Math.cos(heading) * hump * size * 1.5,
        start[1] + Math.sin(heading) * hump * size * 1.5 * 0.4,
      ];
      if (distanceTo(coast, spot) < size * 1.6 || !pointInsideTest(coast, spot)) continue;
      const peak: Point = [spot[0] + size * between(random, -0.2, 0.2), spot[1] - size * between(random, 0.9, 1.3)];
      const left: Point = [spot[0] - size, spot[1]];
      const right: Point = [spot[0] + size, spot[1]];
      hatch(context, [peak, right, [spot[0] + size * 0.1, spot[1]]], random, {
        angle: 1.2,
        spacing: unit * 0.0032,
        colour: CHART_INK,
        alpha: 0.75,
      });
      pen(
        context,
        [
          left,
          [spot[0] - size * 0.45, spot[1] - size * 0.6],
          peak,
          [spot[0] + size * 0.5, spot[1] - size * 0.45],
          right,
        ],
        unit * 0.0018,
        random,
        { colour: CHART_INK },
      );
    }
  }
}

/** The chart's ruled border, graduated in alternate dark and light lengths, `inset` in from the sheet's edge. */
function border(context: Ink2D, width: number, height: number, inset: number, unit: number, random: Random): void {
  const band = unit * 0.012;
  for (const [step, lineWidth] of [
    [0, unit * 0.003],
    [band, unit * 0.0012],
  ] as const) {
    const edge = box(inset + step, inset + step, width - 2 * (inset + step), height - 2 * (inset + step));
    pen(context, [...edge, edge[0] as Point], lineWidth, random, { colour: CHART_INK, tremble: unit * 0.0006 });
  }
  const length = unit * 0.05;
  context.save();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = css(CHART_INK, 0.85);
  for (let x = inset + band, dark = true; x < width - inset - band; x += length, dark = !dark)
    if (dark)
      for (const y of [inset, height - inset - band])
        context.fillRect(x, y, Math.min(length, width - inset - band - x), band);
  for (let y = inset + band, dark = false; y < height - inset - band; y += length, dark = !dark)
    if (dark)
      for (const x of [inset, width - inset - band])
        context.fillRect(x, y, band, Math.min(length, height - inset - band - y));
  context.restore();
}

/** A scale of leagues: a bar of alternate blocks with its ticks, under a ruled line. */
function scaleBar(context: Ink2D, spot: Point, length: number, unit: number, random: Random): void {
  const tall = unit * 0.008;
  context.save();
  context.globalCompositeOperation = 'multiply';
  for (let block = 0; block < 5; block++) {
    context.fillStyle = css(CHART_INK, block % 2 ? 0.1 : 0.85);
    context.fillRect(spot[0] + (block * length) / 5, spot[1], length / 5, tall);
  }
  context.restore();
  pen(context, box(spot[0], spot[1], length, tall).concat([spot]), unit * 0.0012, random, { colour: CHART_INK });
  for (let tick = 0; tick <= 10; tick++) {
    const x = spot[0] + (tick * length) / 10;
    pen(
      context,
      [
        [x, spot[1]],
        [x, spot[1] - tall * (tick % 5 ? 0.6 : 1.4)],
      ],
      unit * 0.001,
      random,
      { colour: CHART_INK },
    );
  }
}

/** The chart's cartouche at `middle`, `wide` by `tall`: a scroll unrolled, its ends curled back on themselves, a
 *  double rule round its face and strapwork curling from its corners, the chart's title lettered across it large and a
 *  line under it small. */
function cartouche(context: Ink2D, middle: Point, wide: number, tall: number, random: Random, unit: number): void {
  const [left, top] = [middle[0] - wide / 2, middle[1] - tall / 2];
  const face = box(left, top, wide, tall);
  solid(
    context,
    face.map(([x, y]): Point => [x + unit * 0.008, y + unit * 0.01]),
    INK,
    0.25,
  );
  solid(context, face, [226, 210, 172]);
  wash(context, face, WASH.sepia, random, { alpha: 0.3, grains: 4, edge: 0.8 });
  // The rolled ends: a spiral at each side, the scroll's back showing darker inside it.
  for (const side of [-1, 1]) {
    const end: Point = [middle[0] + (side * wide) / 2, middle[1]];
    const roll: Point[] = [
      [end[0], top],
      [end[0] + side * tall * 0.25, top + tall * 0.1],
      [end[0] + side * tall * 0.3, middle[1] + tall * 0.45],
      [end[0], top + tall],
    ];
    solid(context, roll, [190, 166, 120]);
    lay(context, roll, random, { angle: 1.4, spacing: unit * 0.0025, colour: CHART_INK, alpha: 0.6 });
    const spiral = Array.from({ length: 30 }, (_none, step): Point => {
      const angle = step * 0.45;
      const reach = tall * 0.2 * (1 - step / 34);
      return [
        end[0] + side * tall * 0.14 + Math.cos(angle) * reach * side,
        middle[1] + tall * 0.25 + Math.sin(angle) * reach,
      ];
    });
    strokes(context, [spiral, roll], unit * 0.0018, { colour: CHART_INK, alpha: 0.9 });
  }
  for (const inset of [unit * 0.008, unit * 0.013]) {
    const rule = box(left + inset, top + inset, wide - inset * 2, tall - inset * 2);
    strokes(context, [[...rule, rule[0] as Point]], unit * (inset > unit * 0.01 ? 0.0009 : 0.0018), {
      colour: CHART_INK,
      alpha: 0.9,
    });
  }
  // Strapwork curling out from each corner.
  for (const [cornerX, cornerY] of face) {
    const outX = cornerX < middle[0] ? -1 : 1;
    const outY = cornerY < middle[1] ? -1 : 1;
    const curl = Array.from({ length: 16 }, (_none, step): Point => {
      const angle = step * 0.5;
      const reach = unit * 0.025 * (1 - step / 18);
      return [
        cornerX + outX * (unit * 0.02 + Math.cos(angle) * reach),
        cornerY + outY * (unit * 0.012 + Math.sin(angle) * reach * 0.6),
      ];
    });
    strokes(context, [curl], unit * 0.0018, { colour: CHART_INK, alpha: 0.85 });
  }
  const title = script([left + wide * 0.1, middle[1] - tall * 0.02], wide * 0.8, tall * 0.18, random, true);
  strokes(context, title, unit * 0.003, { colour: INK, alpha: 0.9 });
  const under = script([left + wide * 0.24, middle[1] + tall * 0.3], wide * 0.52, tall * 0.08, random, false);
  strokes(context, under, unit * 0.0012, { colour: CHART_INK, alpha: 0.85 });
}

export function drawExpanse(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const flame: Point = [-width * 0.04, -height * 0.06];
  // The table under the sheet, its timber dark.
  table(context, width, height, random, unit);
  const inset = unit * 0.1;
  context = layers.middle;
  paper(context, width, height, random, { age: 0.85, rings: 2 });
  const coasts = landsOn(width, height, inset + unit * 0.06);
  // The sea, washed pale and cold, deeper toward the sheet's foot; old stains where water and wine were spilled.
  const sheet = box(inset, inset, width - 2 * inset, height - 2 * inset);
  wash(context, sheet, WASH.sea, random, { alpha: 0.15, grains: 3, edge: 0 });
  wash(context, sheet, WASH.deepSea, random, {
    alpha: 0.12,
    grains: 2,
    edge: 0,
    fade: [
      [0, height],
      [0, height * 0.3],
    ],
  });
  for (let stain = 0; stain < 4; stain++) {
    const middle: Point = [width * between(random, 0.15, 0.85), height * between(random, 0.15, 0.85)];
    const rim = Array.from({ length: 20 }, (_none, step): Point => {
      const angle = (step / 20) * Math.PI * 2;
      const reach = unit * between(random, 0.06, 0.13) * (1 + Math.sin(angle * 3 + stain) * 0.2);
      return [middle[0] + Math.cos(angle) * reach, middle[1] + Math.sin(angle) * reach * 0.8];
    });
    wash(context, smoothed(rim, 2), [150, 110, 64], random, { alpha: 0.18, layers: 1, grains: 2, edge: 1.4 });
  }
  const rose = openSea(coasts, width, height, inset + unit * 0.15);
  rhumbLines(context, rose, [inset, inset, width - inset, height - inset], unit, random);
  const second = openSea(coasts, width, height, inset + unit * 0.15, [rose]);
  rhumbLines(context, second, [inset, inset, width - inset, height - inset], unit, random, 0.5);
  // Each coast's offshore lines, fainter the farther out, run from every other point of it: the pen's tremble is
  // coarser than the difference.
  const ringed = coasts.map((coast) => coast.filter((_point, place) => place % 2 === 0));
  for (const [index, coast] of coasts.entries()) {
    const others = coasts.filter((_other, place) => place !== index);
    for (let ring = 1; ring <= 5; ring++) {
      for (const run of offshore(ringed[index] ?? coast, unit * 0.0065 * ring, [coast, ...others]))
        pen(context, run, unit * (0.0016 - ring * 0.0002), random, {
          colour: CHART_INK,
          alpha: 0.75 - ring * 0.12,
          tremble: unit * 0.0007,
        });
    }
  }
  for (const coast of coasts) {
    wash(context, coast, WASH.sepia, random, { alpha: 0.38, grains: 7 });
    wash(context, coast, WASH.greyGreen, random, { alpha: 0.16, grains: 0, edge: 0.3 });
    hatch(context, coast, random, {
      angle: 0.95,
      spacing: unit * 0.0042,
      colour: CHART_INK,
      alpha: 0.55,
      density: (x, y) => Math.max(0, 1 - distanceTo(coast, [x, y]) / (unit * 0.028)),
    });
    hills(context, coast, unit, random);
    dryBrush(context, [...coast, coast[0] as Point], unit * 0.0062, random, {
      colour: INK,
      dryness: 0.3,
      pressure: () => 0.85,
    });
  }
  // Soundings in the open water, small figures scattered off the coasts, as a chart gives the depths.
  const soundings: Point[][] = [];
  for (let sounding = 0; sounding < 90; sounding++) {
    const spot: Point = [
      between(random, inset * 1.5, width - inset * 1.5),
      between(random, inset * 1.5, height - inset * 1.5),
    ];
    const near = Math.min(...coasts.map((coast) => distanceTo(coast, spot)));
    if (near < unit * 0.035 || near > unit * 0.12 || coasts.some((coast) => pointInsideTest(coast, spot))) continue;
    soundings.push(...figures(spot, 1 + Math.floor(random() * 2), unit * 0.008, random));
  }
  strokes(context, soundings, unit * 0.001, { colour: CHART_INK, alpha: 0.75 });
  // A ship drawn on the sea, as the chart-maker drew one sailing, her wake behind her.
  const shipAt = openSea(coasts, width, height, inset + unit * 0.2, [rose, second]);
  drawShip(
    context,
    {
      at: shipAt,
      length: unit * 0.07,
      facing: 1,
      masts: 3,
      sails: 'set',
      ink: CHART_INK,
      hull: [120, 96, 66],
      canvas: [214, 200, 168],
      unit: unit * 0.3,
    },
    random,
  );
  strokes(
    context,
    [
      [
        [shipAt[0] - unit * 0.04, shipAt[1] + unit * 0.002],
        [shipAt[0] - unit * 0.12, shipAt[1] + unit * 0.01],
      ],
      [
        [shipAt[0] - unit * 0.04, shipAt[1] + unit * 0.006],
        [shipAt[0] - unit * 0.1, shipAt[1] + unit * 0.02],
      ],
    ],
    unit * 0.0012,
    { colour: CHART_INK, alpha: 0.6 },
  );
  compassRose(context, rose, unit * 0.11, unit, random);
  // The cartouche in the sheet's top corner, breaking its border, as an old chart's title does.
  cartouche(context, [width * 0.155, height * 0.16], unit * 0.28, unit * 0.1, random, unit);
  scaleBar(context, [width - inset - unit * 0.32, height - inset - unit * 0.07], unit * 0.24, unit, random);
  border(context, width, height, inset + unit * 0.012, unit, random);
  // The sheet torn at its edges, the table showing past the tear; the candle's light falling across it from beyond
  // its top left corner and dying away into the dark; then over it, nearest, spatter from a flicked nib, a pair of
  // dividers laid across its corner and the quill by them.
  tornEdge(context, width, height, random, inset * 0.55, null);
  context = layers.near;
  spatter(context, width, height, random, 7, darker(CHART_INK, 0.3));
  dividers(
    context,
    [width * 0.83, height * 0.62],
    [width * 0.66, height * 0.9],
    [width * 0.76, height * 0.95],
    random,
    unit,
  );
  quill(context, [width * 0.58, height * 0.98], [width * 0.98, height * 0.72], flame, random);
  // Dark at the sheet's far corner, but the lamp's reach carried across, so the chart's right half still reads.
  nightOver(layers, width, height, flame, width * 0.95, 0.96);
  lightOver(layers, [width * 0.08, height * 0.08], unit * 0.7, [240, 200, 140], 0.35);
}
