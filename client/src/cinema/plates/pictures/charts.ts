// Two charts laid one over the other on a dark table, their coasts disagreeing: under, Saltmere as it is, on
// parchment; over it, on thin vellum the coast shows through, an older hand's Saltmere falling short past its town
// (the old chart's coast the captain's chart shows, prologue/chart.ts). A pair of dividers lies open across both, and
// an ink blot has spread where the pen was set down.
import layout from '../../../../../content/world/layout.json' with { type: 'json' };
import { chartLines } from '../../chartLines.ts';
import {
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
import { box, inside, offshore, smoothed } from '../shapes.ts';
import { follow, lay, strokes } from '../inkForm.ts';
import { compassRose, rhumbLines } from './chartParts.ts';
import { inkpot, oilLamp, quill, table } from './desk.ts';
import { inkedEdges, nightOver } from './scenery.ts';
import { script } from './writing.ts';

/** The ink the second hand drew its coast in: iron-gall gone slate. */
const SECOND_INK: Colour = [52, 86, 128];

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

export function drawCharts(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  // The lamp's flame, where its glow breathes (pictures.ts): the lamp stands under it on the table.
  const lamp: Point = [width * 0.145, height * 0.347];
  table(context, width, height, random, unit);
  const { coast, old } = saltmere();
  const [wide, tall] = [width * 0.6, height * 0.76];
  const under: Point = [width * 0.5, height * 0.52];
  context = layers.middle;
  // A second chart under the first, its corner showing past it, an older hand's on browner paper.
  onSheet(context, [width * 0.86, height * 0.2], 0.18, () => {
    chartSheet(
      context,
      wide * 0.6,
      tall * 0.55,
      fitted(old, old, wide * 0.6, tall * 0.55, 0.7),
      SECOND_INK,
      1,
      random,
      unit,
    );
  });
  onSheet(context, under, -0.04, () => {
    const placed = fitted(coast, coast, wide, tall, 0.72);
    chartSheet(context, wide, tall, placed, INK, 1, random, unit);
    compassRose(context, [-wide * 0.36, tall * 0.28], unit * 0.07, unit, random);
    // The other coast, drawn over this one in another ink by another hand: where it runs short of the land, the
    // water between hatched in that ink, and a note beside it with an arrow to the place.
    const second = fitted(old, coast, wide, tall, 0.72);
    context.save();
    trace(context, box(-wide / 2, -tall / 2, wide, tall), true);
    context.clip();
    lay(context, placed, random, {
      angle: -0.7,
      spacing: unit * 0.005,
      colour: SECOND_INK,
      alpha: 0.6,
      density: (x, y) => (inside(second, [x, y]) ? 0 : 0.9),
    });
    // The other hand draws its coast in short hard dashes, as a copyist's quick pen, not the first hand's brush.
    follow(context, [[...second, second[0] as Point]], random, {
      width: unit * 0.0035,
      colour: SECOND_INK,
      alpha: 0.95,
      density: () => 0.72,
      tremble: unit * 0.0012,
    });
    for (const run of offshore(second, unit * 0.008, [second]))
      pen(context, run, unit * 0.0012, random, { colour: SECOND_INK, alpha: 0.55, tremble: unit * 0.0008 });
    const note: Point = [wide * 0.12, -tall * 0.36];
    strokes(context, script(note, wide * 0.24, unit * 0.012, random, true), unit * 0.0016, {
      colour: SECOND_INK,
      alpha: 0.9,
    });
    strokes(context, script([note[0], note[1] + unit * 0.03], wide * 0.18, unit * 0.01, random, false), unit * 0.0014, {
      colour: SECOND_INK,
      alpha: 0.9,
    });
    const target = second.reduce((west, point) => (point[0] < west[0] ? point : west), second[0] ?? [0, 0]);
    const towards = (share: number): Point => [
      note[0] + (target[0] - note[0]) * share,
      note[1] + (target[1] - note[1]) * share,
    ];
    const arrow = smoothed([[note[0] - unit * 0.01, note[1] + unit * 0.012], towards(0.3), towards(0.55)], 2, true);
    const head = towards(0.55);
    strokes(
      context,
      [
        arrow,
        [[head[0] + unit * 0.018, head[1] - unit * 0.002], head, [head[0] + unit * 0.004, head[1] - unit * 0.018]],
      ],
      unit * 0.0018,
      { colour: SECOND_INK, alpha: 0.9 },
    );
    context.restore();
    blot(context, [wide * 0.3, -tall * 0.22], unit * 0.03, random);
  });
  oilLamp(context, [lamp[0], height * 0.62], unit * 0.42, random);
  context = layers.near;
  // The dividers open across both coasts, their shadow thrown from the lamp; the quill by its inkpot; the lamp.
  dividers(
    context,
    [width * 0.72, height * 0.26],
    [width * 0.44, height * 0.64],
    [width * 0.58, height * 0.76],
    random,
    unit,
  );
  inkpot(context, [width * 0.2, height * 0.9], unit * 0.12, lamp, random);
  quill(context, [width * 0.8, height * 0.68], [width * 1.02, height * 0.35], lamp, random);
  nightOver(layers, width, height, lamp, width * 0.95, 0.85);
  inkedEdges(context, width, height, random, 0.8);
  spatter(context, width, height, random, 6);
}
