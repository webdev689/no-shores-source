// An old harbour crowded with masts: a stone quay along the left, tall warehouses on it and a treadwheel crane at its
// edge, and moored off it ship after ship, their sails furled on their yards, the masts standing as thick as a wood;
// farther ships paler in the haze, the water broken under them.
import {
  between,
  CHART_INK,
  type Colour,
  dryBrush,
  hatch,
  INK,
  type Ink2D,
  inkMass,
  pen,
  type Point,
  randomOf,
  type Random,
  spatter,
  wash,
  WASH,
} from '../inkKit.ts';
import { paper } from '../inkPaper.ts';
import type { PlateLayers } from './layers.ts';
import { box, ridge, smoothed } from '../shapes.ts';
import { house, inkedEdges, knockOut, reflection, sky, water } from './scenery.ts';
import { drawShip } from './ships.ts';

/** The ink of something `far` into the haze, 0 near to 1 at the horizon. */
export const hazed = (far: number): Colour => [
  INK[0] + (150 - INK[0]) * far,
  INK[1] + (138 - INK[1]) * far,
  INK[2] + (118 - INK[2]) * far,
];

/** The quay's crane: a post, a jib leaning out over the water, the rope and hook hanging, the treadwheel at its
 *  foot. */
function crane(context: Ink2D, foot: Point, tall: number, random: Random, unit: number): void {
  const top: Point = [foot[0], foot[1] - tall];
  const jib: Point = [foot[0] + tall * 0.55, foot[1] - tall * 1.08];
  dryBrush(context, [foot, top], unit * 0.012, random, { dryness: 0.25, pressure: () => 0.9 });
  dryBrush(context, [[foot[0], foot[1] - tall * 0.55], jib], unit * 0.009, random, {
    dryness: 0.3,
    pressure: () => 0.85,
  });
  pen(
    context,
    [
      [foot[0] - tall * 0.2, foot[1]],
      [foot[0], foot[1] - tall * 0.35],
      [foot[0] + tall * 0.2, foot[1]],
    ],
    unit * 0.004,
    random,
  );
  pen(context, [jib, [jib[0], foot[1] - tall * 0.35]], unit * 0.0015, random);
  pen(
    context,
    [
      [jib[0] - unit * 0.006, foot[1] - tall * 0.35],
      [jib[0], foot[1] - tall * 0.33],
      [jib[0] + unit * 0.004, foot[1] - tall * 0.36],
    ],
    unit * 0.003,
    random,
  );
  // A bale slung on the hook.
  inkMass(context, box(jib[0] - unit * 0.012, foot[1] - tall * 0.33, unit * 0.024, unit * 0.02), unit * 0.002, random);
  const wheel: Point = [foot[0] - tall * 0.12, foot[1] - tall * 0.16];
  const rim = Array.from({ length: 37 }, (_none, index): Point => [
    wheel[0] + Math.cos((index / 36) * Math.PI * 2) * tall * 0.15,
    wheel[1] + Math.sin((index / 36) * Math.PI * 2) * tall * 0.15,
  ]);
  pen(context, rim, unit * 0.004, random);
  for (let spoke = 0; spoke < 8; spoke++) {
    const angle = (spoke / 8) * Math.PI * 2;
    pen(
      context,
      [wheel, [wheel[0] + Math.cos(angle) * tall * 0.15, wheel[1] + Math.sin(angle) * tall * 0.15]],
      unit * 0.0016,
      random,
    );
  }
}

/** What stands on the quay waiting to be loaded: barrels on their ends and on their sides, crates roped shut, and a
 *  coil of hawser. */
function cargo(context: Ink2D, edge: number, top: number, random: Random, unit: number): void {
  for (let piece = 0; piece < 9; piece++) {
    const x = between(random, 0.05, 0.9) * edge;
    const foot = top - unit * between(random, 0.008, 0.02);
    const size = unit * between(random, 0.022, 0.034);
    if (piece % 3 === 0) {
      const crate = box(x, foot - size, size * 1.2, size);
      knockOut(context, crate);
      wash(context, crate, WASH.sepia, random, { alpha: 0.7, grains: 3 });
      hatch(context, crate, random, { angle: 0.8, spacing: unit * 0.004, alpha: 0.5 });
      pen(context, [...crate, crate[0] as Point], unit * 0.002, random);
      pen(
        context,
        [
          [x, foot - size],
          [x + size * 1.2, foot],
        ],
        unit * 0.0016,
        random,
        { alpha: 0.7 },
      );
    } else {
      const barrel = smoothed(box(x, foot - size * 1.3, size, size * 1.3), 2);
      knockOut(context, barrel);
      wash(context, barrel, WASH.umber, random, { alpha: 0.75, grains: 3 });
      hatch(context, box(x + size * 0.6, foot - size * 1.3, size * 0.4, size * 1.3), random, {
        angle: 1.4,
        spacing: unit * 0.003,
        alpha: 0.6,
      });
      for (const hoop of [0.2, 0.8])
        pen(
          context,
          [
            [x, foot - size * 1.3 * hoop],
            [x + size, foot - size * 1.3 * hoop],
          ],
          unit * 0.002,
          random,
        );
      pen(context, [...barrel, barrel[0] as Point], unit * 0.002, random);
    }
  }
  // The coil: rings of rope, one inside the next.
  const coil: Point = [edge * 0.7, top - unit * 0.01];
  for (let turn = 0; turn < 5; turn++) {
    const reach = unit * (0.006 + turn * 0.004);
    const ring = Array.from({ length: 25 }, (_none, step): Point => [
      coil[0] + Math.cos((step / 24) * Math.PI * 2) * reach,
      coil[1] + Math.sin((step / 24) * Math.PI * 2) * reach * 0.35,
    ]);
    pen(context, ring, unit * 0.0022, random, { alpha: 0.8 });
  }
}

/** The quay: dressed stone from the left to `edge`, its face coursed and in shadow, bollards along its lip. */
function quay(context: Ink2D, edge: number, top: number, waterline: number, random: Random, unit: number): void {
  const face = box(0, top, edge, waterline - top);
  wash(context, face, WASH.umber, random, { alpha: 0.7, grains: 8 });
  hatch(context, face, random, { angle: 0.15, spacing: unit * 0.005, alpha: 0.5, cross: 1.4 });
  for (let course = top + unit * 0.02; course < waterline; course += unit * 0.022)
    pen(
      context,
      [
        [0, course],
        [edge, course],
      ],
      unit * 0.0018,
      random,
      { alpha: 0.7 },
    );
  dryBrush(
    context,
    [
      [0, top],
      [edge, top],
      [edge, waterline + unit * 0.01],
    ],
    unit * 0.008,
    random,
    { dryness: 0.2, pressure: () => 0.9 },
  );
  // Its paved top, paler, running back to the warehouses' feet.
  const paving = box(0, top - unit * 0.03, edge, unit * 0.03);
  wash(context, paving, WASH.sepia, random, { alpha: 0.45, grains: 6 });
  hatch(context, paving, random, { angle: 0.05, spacing: unit * 0.006, alpha: 0.35 });
  for (let x = unit * 0.05; x < edge - unit * 0.02; x += unit * between(random, 0.1, 0.16))
    inkMass(context, box(x, top - unit * 0.012, unit * 0.009, unit * 0.012), unit * 0.002, random);
}

export function drawCoast(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const horizon = height * 0.5;
  const waterline = height * 0.7;
  const quayTop = height * 0.62;
  const quayEdge = width * 0.46;
  paper(context, width, height, random, { age: 0.6 });
  sky(context, width, horizon, WASH.sepia, random, 0.32);
  // The far shore: hills in a pale wash, and a town's roofs along it in the haze.
  const hills = ridge([-10, horizon - height * 0.02], [width + 10, horizon - height * 0.05], 24, height * 0.06, seed);
  wash(context, [...hills, [width + 10, horizon], [-10, horizon]], WASH.greyGreen, random, { alpha: 0.35, grains: 3 });
  pen(context, hills, unit * 0.0015, random, { colour: hazed(0.7), alpha: 0.6 });
  water(context, width, height, horizon, WASH.sea, random);
  // The far anchorage: masts as thick as reeds along the horizon, pale.
  for (let far = 0; far < 14; far++) {
    const x = width * (0.48 + far * 0.04) + between(random, -1, 1) * unit * 0.01;
    drawShip(
      context,
      {
        at: [x, horizon + height * 0.02],
        length: unit * between(random, 0.08, 0.12),
        facing: random() < 0.5 ? 1 : -1,
        masts: 2,
        sails: 'furled',
        ink: hazed(0.75),
        canvas: [176, 166, 144],
      },
      random,
      unit,
    );
  }
  context = layers.middle;
  // The middle anchorage, nearer and darker, then the ships moored along the quay, darkest.
  for (let middle = 0; middle < 6; middle++) {
    const x = width * (0.5 + middle * 0.1) + between(random, -1, 1) * unit * 0.02;
    const length = unit * between(random, 0.2, 0.28);
    const moorAt: Point = [x, horizon + height * 0.08];
    drawShip(
      context,
      {
        at: moorAt,
        length,
        facing: middle % 2 ? 1 : -1,
        masts: 3,
        sails: 'furled',
        ink: hazed(0.4),
        canvas: [166, 148, 116],
      },
      random,
      unit,
    );
  }
  quay(context, quayEdge, quayTop, waterline, random, unit);
  // The warehouses along the quay, tall and narrow, their gables to the water; one's front with a hoist door.
  let left = -unit * 0.02;
  while (left < quayEdge - unit * 0.12) {
    const wide = unit * between(random, 0.1, 0.16);
    const tall = height * between(random, 0.17, 0.28);
    house(context, left, quayTop - unit * 0.03, wide, tall, random, unit, {
      wall: random() < 0.5 ? [176, 146, 104] : [150, 132, 108],
      roof: random() < 0.75 ? 'gable' : 'stepped',
    });
    left += wide * between(random, 0.98, 1.05);
  }
  crane(context, [quayEdge - unit * 0.05, quayTop - unit * 0.02], height * 0.3, random, unit);
  cargo(context, quayEdge, quayTop, random, unit);
  context = layers.near;
  // The ships moored at the quay, bows out, their hulls hard against each other and the stone.
  for (let near = 0; near < 4; near++) {
    const x = quayEdge + width * (0.06 + near * 0.12) + between(random, -1, 1) * unit * 0.02;
    const length = unit * between(random, 0.42, 0.52);
    const moorAt: Point = [x, waterline + height * (0.02 + near * 0.025)];
    drawShip(
      context,
      { at: moorAt, length, facing: near % 2 ? -1 : 1, masts: near === 1 ? 2 : 3, sails: 'furled', rise: 1.15 },
      random,
      unit,
    );
    reflection(
      context,
      box(moorAt[0] - length / 2, moorAt[1] - length * 0.15, length, length * 0.15),
      moorAt[1] + length * 0.04,
      random,
      unit,
      INK,
      0.55,
    );
  }
  // Gulls over the masts.
  for (let gull = 0; gull < 7; gull++) {
    const [x, y] = [between(random, 0.3, 0.95) * width, between(random, 0.08, 0.3) * height];
    const span = unit * between(random, 0.008, 0.016);
    pen(
      context,
      [
        [x - span, y - span * 0.3],
        [x - span * 0.3, y - span * 0.05],
        [x, y + span * 0.2],
        [x + span * 0.3, y - span * 0.05],
        [x + span, y - span * 0.35],
      ],
      unit * 0.0018,
      random,
      { colour: CHART_INK },
    );
  }
  // Pilings in the foreground at the left, in heavy ink.
  for (let pile = 0; pile < 3; pile++) {
    const x = width * (0.04 + pile * 0.07);
    const foot = height * 1.02;
    dryBrush(
      context,
      [
        [x, foot],
        [x + unit * 0.004, height * (0.74 - pile * 0.02)],
      ],
      unit * 0.03,
      random,
      { dryness: 0.35, pressure: () => 0.95 },
    );
  }
  inkedEdges(context, width, height, random, 0.7);
  spatter(context, width, height, random, 8);
}
