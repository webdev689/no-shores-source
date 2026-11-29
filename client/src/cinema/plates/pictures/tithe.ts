// The Grey Tithe's ships coming out of the fog: the nearest whole and dark under grey canvas set and drawing, the
// balance of its scales on the flag at its main, its stern lantern hung dark; the ones behind it no more than shapes
// in the fog, the last barely there. The sea flat and cold under them.
import {
  between,
  type Colour,
  css,
  INK,
  type Ink2D,
  pen,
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
import { box } from '../shapes.ts';
import { hazed } from './coast.ts';
import { inkedEdges, reflection, sky, water } from './scenery.ts';
import { drawShip } from './ships.ts';

const GREY_CANVAS: Colour = [118, 118, 112];

/** A fog bank lying across the view at `middle`, `deep` through, at `thickness`: the paper's own pale laid back over
 *  what is behind it, thinning soft at its top and foot. */
export function fogBank(
  context: Ink2D,
  width: number,
  middle: number,
  deep: number,
  thickness: number,
  random: Random,
) {
  context.save();
  context.globalCompositeOperation = 'source-over';
  const gradient = context.createLinearGradient(0, middle - deep / 2, 0, middle + deep / 2);
  gradient.addColorStop(0, css(WASH.fog, 0));
  gradient.addColorStop(0.5, css(WASH.fog, thickness));
  gradient.addColorStop(1, css(WASH.fog, 0));
  context.fillStyle = gradient;
  context.fillRect(-width * 0.05, middle - deep / 2, width * 1.1, deep);
  // A few soft lobes over it, so the bank's top is not a ruled line.
  for (let lobe = 0; lobe < 7; lobe++) {
    const [x, y] = [between(random, 0, 1) * width, middle - deep * between(random, 0.1, 0.3)];
    const reach = deep * between(random, 0.3, 0.6);
    const round = context.createRadialGradient(x, y, 0, x, y, reach);
    round.addColorStop(0, css(WASH.fog, thickness * 0.6));
    round.addColorStop(1, css(WASH.fog, 0));
    context.fillStyle = round;
    context.fillRect(Math.max(0, x - reach), Math.max(0, y - reach), reach * 2, reach * 2);
  }
  context.restore();
}

/** The Grey Tithe's flag: grey cloth, its fly lifting, and on it in ink the balance, a beam on a post, a pan hung
 *  from each end. */
export function balanceFlag(context: Ink2D, corner: Point, wide: number, tall: number, random: Random, unit: number) {
  const [x, y] = corner;
  const cloth: Point[] = [
    [x, y],
    [x + wide * 0.5, y + tall * 0.08],
    [x + wide, y - tall * 0.05],
    [x + wide * 0.96, y + tall * 0.5],
    [x + wide * 1.02, y + tall * 0.95],
    [x + wide * 0.5, y + tall * 1.05],
    [x, y + tall],
  ];
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css([168, 166, 158]);
  trace(context, cloth, true);
  context.fill();
  context.restore();
  wash(context, cloth, [110, 110, 106], random, { alpha: 0.5, grains: 2, edge: 0.8 });
  pen(context, [...cloth, cloth[0] as Point], Math.max(0.8, unit * 0.0016), random);
  const middle: Point = [x + wide * 0.5, y + tall * 0.5];
  const beam = wide * 0.32;
  const line = Math.max(0.8, unit * 0.0018);
  pen(
    context,
    [
      [middle[0], middle[1] - tall * 0.32],
      [middle[0], middle[1] + tall * 0.34],
    ],
    line,
    random,
  );
  pen(
    context,
    [
      [middle[0] - beam, middle[1] - tall * 0.24],
      [middle[0] + beam, middle[1] - tall * 0.24],
    ],
    line,
    random,
  );
  for (const side of [-1, 1]) {
    const end: Point = [middle[0] + side * beam, middle[1] - tall * 0.24];
    const pan = middle[1] + tall * 0.12;
    pen(context, [[end[0] - wide * 0.08, pan], end, [end[0] + wide * 0.08, pan]], line * 0.7, random);
    pen(
      context,
      [
        [end[0] - wide * 0.1, pan],
        [end[0], pan + tall * 0.08],
        [end[0] + wide * 0.1, pan],
      ],
      line,
      random,
    );
  }
  pen(
    context,
    [
      [middle[0] - wide * 0.1, middle[1] + tall * 0.34],
      [middle[0] + wide * 0.1, middle[1] + tall * 0.34],
    ],
    line,
    random,
  );
}

/** The stern lantern, hung and not lit: an iron cage with nothing in it. */
function darkLantern(context: Ink2D, spot: Point, size: number, random: Random, unit: number): void {
  const cage = box(spot[0] - size / 2, spot[1], size, size * 1.4);
  wash(context, cage, INK, random, { alpha: 0.75, grains: 0, edge: 0 });
  pen(context, [...cage, cage[0] as Point], Math.max(0.8, unit * 0.0018), random);
  pen(
    context,
    [
      [spot[0], spot[1]],
      [spot[0], spot[1] + size * 1.4],
    ],
    Math.max(0.6, unit * 0.001),
    random,
  );
  pen(
    context,
    [
      [spot[0] - size * 0.6, spot[1]],
      [spot[0], spot[1] - size * 0.5],
      [spot[0] + size * 0.6, spot[1]],
    ],
    Math.max(0.8, unit * 0.0018),
    random,
  );
}

export function drawTithe(layers: PlateLayers, width: number, height: number, seed: number): void {
  let context: Ink2D = layers.far;
  const random = randomOf(seed);
  const unit = Math.min(width, height);
  const horizon = height * 0.6;
  paper(context, width, height, random, { age: 0.45 });
  sky(context, width, horizon, WASH.fog, random, 0.5);
  water(context, width, height, horizon, WASH.cold, random, 0.5);
  wash(context, box(-unit * 0.02, horizon, width + unit * 0.04, height - horizon + unit * 0.02), WASH.deepSea, random, {
    alpha: 0.45,
    grains: 3,
    edge: 0,
    fade: [
      [0, height],
      [0, horizon],
    ],
  });
  // The last ship barely there, then fog; the second a shape, then fog; then the nearest, whole.
  const flag = (context: Ink2D, corner: Point, wide: number, tall: number) =>
    balanceFlag(context, corner, wide, tall, random, unit);
  const far: Point = [width * 0.2, horizon + height * 0.015];
  drawShip(
    context,
    {
      at: far,
      length: unit * 0.3,
      facing: 1,
      masts: 3,
      sails: 'set',
      ink: hazed(0.8),
      canvas: [150, 150, 144],
      rise: 0.9,
    },
    random,
    unit,
  );
  fogBank(context, width, horizon - height * 0.08, height * 0.4, 0.55, random);
  context = layers.middle;
  const second: Point = [width * 0.42, horizon + height * 0.05];
  drawShip(
    context,
    {
      at: second,
      length: unit * 0.48,
      facing: 1,
      masts: 3,
      sails: 'set',
      ink: hazed(0.55),
      canvas: [136, 136, 130],
      flag,
      rise: 0.9,
    },
    random,
    unit,
  );
  fogBank(context, width, horizon - height * 0.05, height * 0.5, 0.45, random);
  context = layers.near;
  const near: Point = [width * 0.64, horizon + height * 0.17];
  const nearLength = unit * 0.62;
  reflection(
    context,
    box(near[0] - nearLength / 2, near[1] - nearLength * 0.2, nearLength, nearLength * 0.2),
    near[1] + unit * 0.01,
    random,
    unit,
    INK,
    0.6,
  );
  drawShip(
    context,
    { at: near, length: nearLength, facing: 1, masts: 3, sails: 'set', canvas: GREY_CANVAS, flag, rise: 0.92 },
    random,
    unit,
  );
  const lantern: Point = [near[0] - nearLength * 0.52, near[1] - nearLength * 0.25];
  pen(
    context,
    [
      [lantern[0] + nearLength * 0.03, lantern[1] + nearLength * 0.03],
      [lantern[0] + nearLength * 0.01, lantern[1] - nearLength * 0.012],
      [lantern[0], lantern[1] - nearLength * 0.012],
    ],
    unit * 0.003,
    random,
  );
  darkLantern(context, lantern, unit * 0.02, random, unit);
  // Fog still curling round the near hull's foot.
  fogBank(context, width, near[1] + height * 0.03, height * 0.12, 0.35, random);
  inkedEdges(context, width, height, random, 0.6);
  spatter(context, width, height, random, 6);
}
