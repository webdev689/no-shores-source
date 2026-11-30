// Rimeholt's panel: a dark harbour, its sea wall across the mouth, and from the wall's ends two great curved tusks of
// whalebone rising to meet some two hundred and fifty metres up, ships passing under them small as toys, the town
// white with snow behind, snow falling, the moon broken through behind the arch; ice floes near the eye.
import { between, type Colour, type Ink2D, type Point, type Random, scrape, wash } from '../inkKit.ts';
import { birds, contour, courses, follow, lay, rowsBetween, solid, strokes, within } from '../inkForm.ts';
import { box, smoothed } from '../shapes.ts';
import { water } from './scenery.ts';
import { drawShip } from './ships.ts';
import { type Panel, panelSky } from './panels.ts';

const BONE: Colour = [214, 204, 182];
const SNOW: Colour = [222, 224, 226];

export function rimeholt(context: Ink2D, panel: Panel, random: Random, unit: number): void {
  const [left, top, wide, tall] = panel;
  const sea = top + tall * 0.64;
  const middle = left + wide * 0.5;
  const moon: Point = [middle + wide * 0.04, top + tall * 0.26];
  panelSky(context, panel, sea, [70, 80, 92], moon, [214, 222, 230], random);
  // Ice-hung cliffs either side and the town white with snow climbing them.
  for (const side of [-1, 1]) {
    const cliff: Point[] = smoothed(
      [
        [middle + side * wide * 0.62, sea + 9],
        [middle + side * wide * 0.62, top + tall * 0.3],
        [middle + side * wide * 0.4, top + tall * 0.38],
        [middle + side * wide * 0.3, top + tall * 0.5],
        [middle + side * wide * 0.26, sea + 9],
      ],
      2,
    );
    solid(context, cliff, [40, 44, 52]);
    // The cliff's strata stepping across it, snow lying on each ledge, the rock between hatched down into the dark.
    within(context, cliff, () => {
      lay(context, cliff, random, {
        angle: 1.45,
        spacing: unit * 0.004,
        colour: [14, 16, 22],
        alpha: 0.7,
        cross: [2.1],
      });
      for (let ledge = 0; ledge < 14; ledge++) {
        const y = top + tall * (0.36 + ledge * 0.022) + between(random, -1, 1) * tall * 0.005;
        const from = middle + side * wide * between(random, 0.26, 0.45);
        const line: Point[] = Array.from({ length: 6 }, (_none, step): Point => [
          from + side * step * wide * 0.035,
          y + step * tall * 0.002 * side + Math.sin(step + ledge) * tall * 0.002,
        ]);
        strokes(context, [line], unit * 0.003, { colour: SNOW, alpha: 0.7, mode: 'screen' });
      }
    });
    for (let house = 0; house < 16; house++) {
      const x = middle + side * wide * between(random, 0.3, 0.55);
      const y = top + tall * between(random, 0.38, 0.6);
      const size = wide * between(random, 0.025, 0.045);
      const shape: Point[] = [
        [x, y],
        [x, y - size],
        [x + size / 2, y - size * 1.6],
        [x + size, y - size],
        [x + size, y],
      ];
      solid(context, shape, [34, 36, 42]);
      solid(
        context,
        [
          [x - size * 0.05, y - size * 0.95],
          [x + size / 2, y - size * 1.65],
          [x + size * 1.05, y - size * 0.95],
          [x + size * 0.5, y - size * 1.3],
        ],
        SNOW,
      );
      if (random() < 0.5)
        strokes(
          context,
          [
            [
              [x + size * 0.5, y - size * 0.6],
              [x + size * 0.5, y - size * 0.35],
            ],
          ],
          size * 0.18,
          { colour: [226, 170, 96], alpha: 0.95, mode: 'source-over', cap: 'butt' },
        );
    }
  }
  water(context, left + wide + 9, top + tall + 9, sea, [30, 38, 46], random, 0.3);
  // The moon's light on the water through the arch.
  const moonOnWater: Point[][] = [];
  for (let glint = 0; glint < 90; glint++) {
    const y = sea + Math.pow(random(), 1.3) * (top + tall - sea);
    const x = moon[0] + between(random, -1, 1) * wide * (0.03 + ((y - sea) / tall) * 0.3);
    moonOnWater.push([
      [x, y],
      [x + wide * between(random, 0.01, 0.04), y],
    ]);
  }
  strokes(context, moonOnWater, unit * 0.002, { colour: [200, 210, 220], alpha: 0.6, mode: 'screen' });
  // The sea wall across the harbour's mouth, its gap in the middle, its lanterns.
  const wallTop = sea - tall * 0.04;
  for (const side of [-1, 1]) {
    const wall = box(side < 0 ? left - 9 : middle + wide * 0.12, wallTop, wide * 0.38 + 9, tall * 0.06);
    solid(context, wall, [52, 56, 62]);
    courses(context, wall, tall * 0.012, random, { long: 2.6, colour: [16, 16, 20] });
    solid(context, box(wall[0]?.[0] ?? left, wallTop - tall * 0.006, wide * 0.38 + 9, tall * 0.008), SNOW);
  }
  // The tusks: from collars of stone at the gap's either side, curving up and in to meet, banded and cracked, the
  // side from the moon in shadow.
  for (const side of [-1, 1] as const) {
    const root: Point = [middle + side * wide * 0.15, wallTop];
    const tipAt: Point = [middle + side * wide * 0.006, top + tall * 0.08];
    const spine = Array.from({ length: 20 }, (_none, step): Point => {
      const share = step / 19;
      const bow = Math.sin(share * Math.PI) * wide * 0.2;
      return [root[0] + (tipAt[0] - root[0]) * share + side * bow, root[1] + (tipAt[1] - root[1]) * share];
    });
    const outer: Point[] = [];
    const inner: Point[] = [];
    for (const [index, point] of spine.entries()) {
      const half = wide * 0.045 * (1 - (index / 19) * 0.85);
      outer.push([point[0] + side * half, point[1]]);
      inner.push([point[0] - side * half, point[1]]);
    }
    const tusk = [...outer, ...[...inner].reverse()];
    solid(context, tusk, BONE);
    // Its banding across, and the shade down its outer side, the moon's light along its inner edge.
    follow(
      context,
      Array.from({ length: 19 }, (_none, band): Point[] => [outer[band] as Point, inner[band] as Point]),
      random,
      { width: unit * 0.0018, colour: [90, 84, 72], alpha: 0.7, density: () => 0.8 },
    );
    follow(context, rowsBetween(outer, spine, 7), random, { width: unit * 0.0025, colour: [40, 40, 44], alpha: 0.85 });
    wash(context, [...outer, ...[...spine].reverse()], [60, 58, 54], random, {
      alpha: 0.7,
      layers: 1,
      grains: 0,
      edge: 0,
    });
    lay(context, tusk, random, {
      angle: side > 0 ? 2.3 : 0.8,
      spacing: unit * 0.003,
      alpha: 0.5,
      density: (x) => Math.min(1, Math.abs(x - middle) / (wide * 0.3)),
    });
    scrape(context, inner.slice(2, 18), unit * 0.0025, random, [236, 240, 244]);
    contour(context, tusk, unit * 0.003, moon, random);
    // Its collar: a drum of stone banded in iron.
    const collar = box(root[0] - wide * 0.06, wallTop - tall * 0.06, wide * 0.12, tall * 0.07);
    solid(context, collar, [60, 62, 68]);
    courses(context, collar, tall * 0.014, random, { long: 2, colour: [14, 14, 18] });
    strokes(
      context,
      [
        [
          [root[0] - wide * 0.06, wallTop - tall * 0.04],
          [root[0] + wide * 0.06, wallTop - tall * 0.04],
        ],
      ],
      unit * 0.004,
      { colour: [20, 20, 24], alpha: 1 },
    );
    solid(context, box(root[0] - wide * 0.062, wallTop - tall * 0.066, wide * 0.124, tall * 0.008), SNOW);
  }
  // The ships under the arch, small as toys, and gulls.
  for (const [x, size] of [
    [0.47, 0.05],
    [0.55, 0.035],
  ] as const)
    drawShip(
      context,
      {
        at: [left + wide * x, sea + tall * 0.03],
        length: unit * size,
        facing: 1,
        masts: 3,
        sails: 'set',
        ink: [20, 22, 26],
        hull: [20, 22, 26],
        canvas: [120, 126, 134],
        unit,
      },
      random,
    );
  birds(
    context,
    [left + wide * 0.2, top + tall * 0.15, left + wide * 0.8, top + tall * 0.35],
    7,
    unit * 0.006,
    random,
    [30, 30, 34],
  );
  const flakes: Point[][] = [];
  for (let flake = 0; flake < 260; flake++) {
    const [x, y] = [left + wide * random(), top + tall * random()];
    flakes.push([
      [x, y],
      [x + 0.6, y + 0.8],
    ]);
  }
  strokes(context, flakes, unit * between(random, 0.002, 0.003), {
    colour: [230, 234, 238],
    alpha: 0.7,
    mode: 'screen',
  });
}

/** Rimeholt's near ice: floes heaped across the panel's foot, snow on them, dark water between. */
export function rimeholtNear(context: Ink2D, panel: Panel, random: Random, unit: number): void {
  const [left, top, wide, tall] = panel;
  for (let floe = 0; floe < 7; floe++) {
    const x = left + wide * (floe / 6) + between(random, -1, 1) * wide * 0.05;
    const y = top + tall * between(random, 0.9, 0.98);
    const size = wide * between(random, 0.08, 0.16);
    const rim: Point[] = Array.from({ length: 7 }, (_none, corner): Point => {
      const angle = Math.PI + (corner / 6) * Math.PI;
      return [x + Math.cos(angle) * size, y + Math.sin(angle) * size * between(random, 0.25, 0.5)];
    });
    const floeShape: Point[] = [...rim, [x + size, y + tall * 0.1], [x - size, y + tall * 0.1]];
    solid(context, floeShape, [52, 60, 70]);
    solid(context, [...rim, [x + size * 0.9, y - size * 0.05], [x - size * 0.9, y - size * 0.05]], [196, 202, 208]);
    lay(context, floeShape, random, {
      angle: 0.3,
      spacing: unit * 0.003,
      colour: [20, 26, 34],
      alpha: 0.7,
      density: (_px, pointY) => Math.min(1, Math.max(0, (pointY - (y - size * 0.1)) / (size * 0.4))),
      cross: [1.9],
    });
    contour(context, floeShape, unit * 0.003, [left + wide / 2, top], random, { colour: [20, 24, 30] });
  }
}
