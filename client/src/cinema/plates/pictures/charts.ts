// Two charts laid one over the other on a dark table, their coasts disagreeing: under, Saltmere as it is, on
// parchment; over it, on thin vellum the coast shows through, an older hand's Saltmere falling short past its town
// (the old chart's coast the captain's chart shows, prologue/chart.ts). A pair of dividers lies open across both, and
// an ink blot has spread where the pen was set down.
import layout from '../../../../../content/world/layout.json' with { type: 'json' };
import { chartLines } from '../../chartLines.ts';
import {
  between,
  CHART_INK,
  type Colour,
  css,
  darker,
  dryBrush,
  INK,
  type Ink2D,
  blot,
  pen,
  PARCHMENT,
  type Point,
  randomOf,
  type Random,
  spatter,
  trace,
  wash,
  WASH,
} from '../inkKit.ts';
import type { PlateLayers } from './layers.ts';
import { paper } from '../inkPaper.ts';
import { box, offshore, smoothed } from '../shapes.ts';
import { compassRose, rhumbLines } from './chartParts.ts';
import { inkedEdges } from './scenery.ts';

/** Saltmere's coast, and the old chart's beside it, in world metres. */
function saltmere(): { coast: Point[]; old: Point[] } {
  const outline = (layout.continents[0]?.outline ?? []) as [number, number][];
  const town = outline.reduce((west, point) => (point[0] < west[0] ? point : west), outline[0] ?? [0, 0]);
  const lines = chartLines(outline, town, town, town);
  return { coast: [...lines.coast], old: [...lines.old] };
}

/** `coast` fitted into a sheet `wide` by `tall`, its middle at the sheet's, `fill` of it across. */
function fitted(coast: readonly Point[], frame: readonly Point[], wide: number, tall: number, fill: number): Point[] {
  const xValues = frame.map((point) => point[0]);
  const yValues = frame.map((point) => point[1]);
  const [left, top] = [Math.min(...xValues), Math.min(...yValues)];
  const [spanX, spanY] = [Math.max(...xValues) - left || 1, Math.max(...yValues) - top || 1];
  const scale = Math.min((wide * fill) / spanX, (tall * fill) / spanY);
  return coast.map(([x, y]): Point => [
    (wide - spanX * scale) / 2 + (x - left) * scale - wide / 2,
    (tall - spanY * scale) / 2 + (y - top) * scale - tall / 2,
  ]);
}

/** Draws inside a sheet turned `turn` round `middle`, its own origin at its middle. */
function onSheet(context: Ink2D, middle: Point, turn: number, draw: () => void): void {
  context.save();
  context.translate(middle[0], middle[1]);
  context.rotate(turn);
  draw();
  context.restore();
}

/** A sheet `wide` by `tall` round the origin: its paper, a shadow under it, and its coast inked and ringed. */
function chartSheet(
  context: Ink2D,
  wide: number,
  tall: number,
  coast: readonly Point[],
  ink: Colour,
  see: number,
  random: Random,
  unit: number,
) {
  const sheet = box(-wide / 2, -tall / 2, wide, tall);
  context.save();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = css(INK, 0.5);
  trace(context, box(-wide / 2 + unit * 0.012, -tall / 2 + unit * 0.016, wide, tall), true);
  context.fill();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(see < 1 ? [238, 232, 214] : PARCHMENT, see);
  trace(context, sheet, true);
  context.fill();
  context.restore();
  wash(context, sheet, WASH.sepia, random, { alpha: 0.3 * see, grains: 4, edge: 1 });
  // Browned where hands held it, at its corners.
  for (const corner of sheet)
    wash(context, sheet, WASH.umber, random, {
      alpha: 0.35 * see,
      grains: 0,
      edge: 0,
      layers: 1,
      fade: [corner, [corner[0] * 0.4, corner[1] * 0.4]],
    });
  context.save();
  trace(context, sheet, true);
  context.clip();
  rhumbLines(context, [wide * 0.28, tall * 0.22], [-wide / 2, -tall / 2, wide / 2, tall / 2], unit, random, 0.6);
  for (let ring = 1; ring <= 3; ring++)
    for (const run of offshore(coast, unit * 0.007 * ring, [coast]))
      pen(context, run, unit * 0.0013, random, { colour: ink, alpha: 0.6 - ring * 0.12, tremble: unit * 0.0006 });
  wash(context, coast, WASH.sepia, random, { alpha: 0.3, grains: 5 });
  dryBrush(context, [...coast, coast[0] as Point], unit * 0.005, random, {
    colour: ink,
    dryness: 0.3,
    pressure: () => 0.85,
  });
  context.restore();
  pen(context, [...sheet, sheet[0] as Point], unit * 0.0015, random, { colour: darker(PARCHMENT, 0.4), alpha: 0.8 });
}

/** A pair of dividers lying open from `hinge`, its legs to `first` and `second`: brass, inked, its shadow under. */
export function dividers(
  context: Ink2D,
  hinge: Point,
  first: Point,
  second: Point,
  random: Random,
  unit: number,
): void {
  const leg = (tip: Point): Point[] => {
    const [stepX, stepY] = [tip[0] - hinge[0], tip[1] - hinge[1]];
    const length = Math.hypot(stepX, stepY);
    const [sideX, sideY] = [-stepY / length, stepX / length];
    const wide = unit * 0.011;
    return [
      [hinge[0] + sideX * wide, hinge[1] + sideY * wide],
      [hinge[0] + stepX * 0.85 + sideX * wide * 0.5, hinge[1] + stepY * 0.85 + sideY * wide * 0.5],
      tip,
      [hinge[0] + stepX * 0.85 - sideX * wide * 0.5, hinge[1] + stepY * 0.85 - sideY * wide * 0.5],
      [hinge[0] - sideX * wide, hinge[1] - sideY * wide],
    ];
  };
  const shadow = (shape: Point[]) => shape.map(([x, y]): Point => [x + unit * 0.014, y + unit * 0.02]);
  for (const tip of [first, second]) wash(context, shadow(leg(tip)), INK, random, { alpha: 0.45, grains: 0, edge: 0 });
  for (const tip of [first, second]) {
    const shape = leg(tip);
    context.save();
    context.globalCompositeOperation = 'source-over';
    context.fillStyle = css(WASH.gold);
    trace(context, shape, true);
    context.fill();
    context.restore();
    wash(context, shape, darker(WASH.gold, 0.4), random, { alpha: 0.5, grains: 3, edge: 0.8, fade: [tip, hinge] });
    pen(context, [...shape, shape[0] as Point], unit * 0.0022, random, { colour: INK });
    pen(context, [hinge, [(hinge[0] + tip[0] * 3) / 4, (hinge[1] + tip[1] * 3) / 4]], unit * 0.0016, random, {
      colour: [240, 214, 150],
      alpha: 0.7,
    });
  }
  context.save();
  context.fillStyle = css(darker(WASH.gold, 0.2));
  context.beginPath();
  context.arc(hinge[0], hinge[1], unit * 0.022, 0, Math.PI * 2);
  context.fill();
  context.restore();
  pen(
    context,
    Array.from({ length: 25 }, (_none, step): Point => [
      hinge[0] + Math.cos(step / 3.82) * unit * 0.022,
      hinge[1] + Math.sin(step / 3.82) * unit * 0.022,
    ]),
    unit * 0.0025,
    random,
    { colour: INK },
  );
}

/** The table under a plate's papers: dark timber, its grain running across. */
export function table(context: Ink2D, width: number, height: number, random: Random, unit: number): void {
  const top = box(-unit * 0.02, -unit * 0.02, width + unit * 0.04, height + unit * 0.04);
  wash(context, top, WASH.umber, random, { alpha: 0.95, grains: 6, edge: 0 });
  wash(context, top, INK, random, { alpha: 0.55, grains: 0, edge: 0 });
  for (let grain = 0; grain < 70; grain++) {
    const y = random() * height;
    const line = smoothed(
      [
        [-10, y],
        [width * 0.3, y + between(random, -1, 1) * unit * 0.02],
        [width * 0.7, y + between(random, -1, 1) * unit * 0.02],
        [width + 10, y],
      ],
      2,
      true,
    );
    pen(context, line, unit * between(random, 0.001, 0.003), random, { colour: INK, alpha: 0.5 });
  }
}

export function drawCharts(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  paper(context, width, height, random, { age: 0.4 });
  table(context, width, height, random, unit);
  const { coast, old } = saltmere();
  const [wide, tall] = [width * 0.56, height * 0.72];
  const under: Point = [width * 0.44, height * 0.5];
  const over: Point = [width * 0.58, height * 0.47];
  context = layers.middle;
  onSheet(context, under, -0.06, () => {
    chartSheet(context, wide, tall, fitted(coast, coast, wide, tall, 0.72), INK, 1, random, unit);
    compassRose(context, [-wide * 0.34, tall * 0.28], unit * 0.07, unit, random);
  });
  context = layers.near;
  onSheet(context, over, 0.05, () => {
    // The vellum's coast is laid where the parchment's lies under it, so the two disagree only where the land does.
    const turnBack = -0.11;
    const offset: Point = [under[0] - over[0], under[1] - over[1]];
    const placed = fitted(old, coast, wide, tall, 0.72).map(([x, y]): Point => [
      x * Math.cos(turnBack) - y * Math.sin(turnBack) + offset[0] * 0.9,
      x * Math.sin(turnBack) + y * Math.cos(turnBack) + offset[1] * 0.9,
    ]);
    chartSheet(context, wide * 0.9, tall * 0.92, placed, CHART_INK, 0.55, random, unit);
    blot(context, [wide * 0.3, -tall * 0.25], unit * 0.035, random);
  });
  dividers(
    context,
    [width * 0.72, height * 0.24],
    [width * 0.46, height * 0.66],
    [width * 0.6, height * 0.78],
    random,
    unit,
  );
  inkedEdges(context, width, height, random, 0.8);
  spatter(context, width, height, random, 6);
}
