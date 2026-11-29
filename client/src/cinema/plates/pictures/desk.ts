// What lies on the table under the plates of charts and books: the table itself, dark planks with their grain; a
// candle burning down in its dish, wax run down its side and pooled; a quill and its inkpot; a hand holding a pen to
// the page. Each drawn for a light falling across it from one side.
import { between, type Colour, darker, INK, type Ink2D, type Point, type Random, scrape, wash } from '../inkKit.ts';
import { contour, ellipseArc, follow, lay, lightPool, rowsBetween, solid, strokes } from '../inkForm.ts';
import { smoothed } from '../shapes.ts';
import { limb } from './figures.ts';

const WAX: Colour = [222, 208, 176];
const BRASS: Colour = [150, 112, 56];
const FLAME: Colour = [252, 224, 160];

/** The table under a plate's papers: dark planks running across, each seam a black line, the grain wandering along
 *  them, a knot here and there. */
export function table(context: Ink2D, width: number, height: number, random: Random, unit: number): void {
  const top: Point[] = [
    [-9, -9],
    [width + 9, -9],
    [width + 9, height + 9],
    [-9, height + 9],
  ];
  solid(context, top, [58, 40, 26]);
  wash(context, top, [40, 28, 20], random, { alpha: 0.6, layers: 1, grains: 6, edge: 0 });
  const plank = height / 7;
  for (let row = 0; row < 8; row++) {
    const y = row * plank + between(random, -1, 1) * plank * 0.05;
    strokes(
      context,
      [
        [
          [-9, y],
          [width + 9, y + between(random, -1, 1) * unit * 0.004],
        ],
      ],
      unit * 0.004,
      { colour: [10, 6, 4], alpha: 0.95 },
    );
    const grain: Point[][] = [];
    for (let fibre = 0; fibre < 14; fibre++) {
      const spot = y + (plank * (fibre + 0.5)) / 14;
      grain.push(
        smoothed(
          [
            [-9, spot],
            [width * 0.3, spot + between(random, -1, 1) * plank * 0.08],
            [width * 0.7, spot + between(random, -1, 1) * plank * 0.08],
            [width + 9, spot],
          ],
          2,
          true,
        ),
      );
    }
    follow(context, grain, random, { width: unit * 0.0016, colour: [20, 12, 8], alpha: 0.55, density: () => 0.55 });
    if (random() < 0.6) {
      const knot: Point = [width * random(), y + plank * between(random, 0.3, 0.7)];
      for (let ring = 1; ring < 4; ring++)
        strokes(
          context,
          [ellipseArc(knot, unit * 0.012 * ring, unit * 0.004 * ring, 0, Math.PI * 2, 16)],
          unit * 0.0015,
          { colour: [16, 10, 6], alpha: 0.7 },
        );
    }
  }
}

/** A candle burning in its dish at `base`, `tall` high: the dish and its handle, the candle's round shaded, wax run
 *  down its side in drips and pooled, the wick, the flame with its blue root and white heart, its light round it.
 *  Answers the flame's middle. */
export function candle(context: Ink2D, base: Point, tall: number, random: Random): Point {
  const wide = tall * 0.2;
  // The dish, a shallow brass bowl seen from a little above, its handle's ring.
  const dish = ellipseArc(base, wide * 2.2, wide * 0.55, 0, Math.PI * 2, 28);
  solid(context, dish, darker(BRASS, 0.35));
  solid(context, ellipseArc([base[0], base[1] - wide * 0.12], wide * 1.9, wide * 0.42, 0, Math.PI * 2, 28), BRASS);
  strokes(
    context,
    [ellipseArc([base[0] + wide * 2.5, base[1] + wide * 0.05], wide * 0.5, wide * 0.3, 0, Math.PI * 2, 16)],
    wide * 0.15,
    { colour: darker(BRASS, 0.3), alpha: 1, mode: 'source-over' },
  );
  // Wax pooled in the dish.
  solid(
    context,
    smoothed(
      ellipseArc([base[0] - wide * 0.2, base[1] - wide * 0.1], wide * 1.3, wide * 0.3, 0, Math.PI * 2, 12).map(
        ([x, y]): Point => [x + between(random, -1, 1) * wide * 0.15, y],
      ),
      2,
    ),
    WAX,
  );
  // The candle: a column, its top melted into a cup.
  const top = base[1] - tall;
  const column: Point[] = [
    ...ellipseArc([base[0], base[1] - wide * 0.2], wide, wide * 0.25, 0, Math.PI, 12),
    ...ellipseArc([base[0], top], wide, wide * 0.25, Math.PI, 0, 12),
  ];
  solid(context, column, WAX);
  // The far side from the flame's own light is the shadowed side: the round's hatching follows the column down.
  follow(
    context,
    Array.from({ length: 14 }, (_none, line): Point[] => {
      const x = base[0] - wide + (line / 13) * wide * 2;
      return [
        [x, top + wide * 0.2],
        [x, base[1] - wide * 0.2],
      ];
    }),
    random,
    {
      width: Math.max(0.5, wide * 0.03),
      colour: [120, 96, 70],
      alpha: 0.7,
      density: (x) => Math.max(0, Math.abs(x - base[0]) / wide - 0.35) * 1.6,
    },
  );
  // Drips run down from the rim, each a lobe widening to its foot, and one long run down to the dish.
  for (let drip = 0; drip < 5; drip++) {
    const x = base[0] + between(random, -0.85, 0.85) * wide;
    const long = tall * between(random, 0.08, drip === 0 ? 0.95 : 0.4);
    const half = wide * between(random, 0.08, 0.16);
    const run: Point[] = [
      [x - half * 0.6, top],
      [x - half * 0.5, top + long * 0.7],
      ...ellipseArc([x, top + long], half, half * 1.2, Math.PI, 0, 8),
      [x + half * 0.5, top + long * 0.7],
      [x + half * 0.6, top],
    ];
    solid(context, run, [230, 218, 190]);
    strokes(
      context,
      [
        [
          [x + half * 0.5, top],
          [x + half * 0.6, top + long],
        ],
      ],
      Math.max(0.5, wide * 0.03),
      { colour: [130, 108, 80], alpha: 0.7 },
    );
  }
  solid(context, ellipseArc([base[0], top], wide, wide * 0.25, 0, Math.PI * 2, 18), [200, 182, 148]);
  solid(
    context,
    ellipseArc([base[0], top + wide * 0.04], wide * 0.65, wide * 0.15, 0, Math.PI * 2, 18),
    [236, 220, 184],
  );
  contour(context, column, Math.max(0.8, wide * 0.05), [base[0], top - tall], random);
  // The wick, and the flame: a long tear, blue at its root, white at its heart.
  const wick: Point = [base[0] + wide * 0.05, top - wide * 0.05];
  strokes(
    context,
    [[[base[0], top + wide * 0.02], wick, [wick[0] + wide * 0.08, wick[1] - wide * 0.2]]],
    Math.max(0.8, wide * 0.06),
    { colour: INK, alpha: 1, mode: 'source-over' },
  );
  const flameMiddle: Point = [wick[0] + wide * 0.04, wick[1] - wide * 0.9];
  lightPool(context, flameMiddle, tall * 2.6, [236, 170, 90], 0.5);
  lightPool(context, flameMiddle, tall * 0.7, [252, 214, 150], 0.7);
  const tear = (scale: number): Point[] => [
    ...ellipseArc([wick[0], wick[1] - wide * 0.35 * scale], wide * 0.32 * scale, wide * 0.4 * scale, 0, Math.PI, 10),
    [wick[0] - wide * 0.2 * scale, wick[1] - wide * 0.9 * scale],
    [wick[0] + wide * 0.06, wick[1] - wide * 1.9 * scale],
    [wick[0] + wide * 0.28 * scale, wick[1] - wide * 0.9 * scale],
  ];
  solid(context, smoothed(tear(1), 2), [240, 160, 70], 0.9);
  solid(context, smoothed(tear(0.7), 2), FLAME, 0.95);
  solid(context, smoothed(tear(0.4), 2), [255, 250, 236], 1);
  solid(
    context,
    ellipseArc([wick[0], wick[1] - wide * 0.15], wide * 0.16, wide * 0.12, 0, Math.PI * 2, 10),
    [90, 110, 160],
    0.8,
  );
  return flameMiddle;
}

/** An oil lamp standing at `base`, `tall` high: a brass foot and font, the glass chimney over the flame, its light
 *  thrown wide round it. Answers the flame's middle. */
export function oilLamp(context: Ink2D, base: Point, tall: number, random: Random): Point {
  const wide = tall * 0.32;
  const foot = ellipseArc(base, wide * 0.8, wide * 0.18, 0, Math.PI * 2, 24);
  solid(
    context,
    foot.map(([x, y]): Point => [x + wide * 0.4, y + wide * 0.1]),
    INK,
    0.4,
  );
  solid(context, foot, darker(BRASS, 0.4));
  // The stem and the font: a turned brass body, banded, the light along its near edge.
  const body: Point[] = smoothed(
    [
      [base[0] - wide * 0.7, base[1]],
      [base[0] - wide * 0.2, base[1] - tall * 0.12],
      [base[0] - wide * 0.15, base[1] - tall * 0.3],
      [base[0] - wide * 0.6, base[1] - tall * 0.42],
      [base[0] - wide * 0.3, base[1] - tall * 0.55],
      [base[0] + wide * 0.3, base[1] - tall * 0.55],
      [base[0] + wide * 0.6, base[1] - tall * 0.42],
      [base[0] + wide * 0.15, base[1] - tall * 0.3],
      [base[0] + wide * 0.2, base[1] - tall * 0.12],
      [base[0] + wide * 0.7, base[1]],
    ],
    2,
  );
  solid(context, body, BRASS);
  lay(context, body, random, {
    angle: Math.PI / 2,
    spacing: Math.max(1.2, wide * 0.03),
    colour: [60, 40, 16],
    alpha: 0.7,
    density: (x) => Math.max(0, (x - base[0]) / wide + 0.3),
  });
  for (const band of [0.12, 0.3, 0.42])
    strokes(
      context,
      [ellipseArc([base[0], base[1] - tall * band], wide * (band === 0.42 ? 0.6 : 0.2), wide * 0.05, 0, Math.PI, 10)],
      wide * 0.03,
      { colour: [60, 40, 16], alpha: 0.9 },
    );
  strokes(
    context,
    [
      [
        [base[0] - wide * 0.45, base[1] - tall * 0.44],
        [base[0] - wide * 0.2, base[1] - tall * 0.53],
      ],
    ],
    wide * 0.05,
    { colour: [250, 226, 170], alpha: 0.8, mode: 'screen' },
  );
  contour(context, body, Math.max(0.8, wide * 0.02), [base[0] - tall, base[1] - tall], random);
  // The chimney: glass, a bulb round the flame, the light through it.
  const neck = base[1] - tall * 0.55;
  const glass: Point[] = smoothed(
    [
      [base[0] - wide * 0.18, neck],
      [base[0] - wide * 0.34, neck - tall * 0.12],
      [base[0] - wide * 0.14, neck - tall * 0.26],
      [base[0] - wide * 0.12, neck - tall * 0.45],
      [base[0] + wide * 0.12, neck - tall * 0.45],
      [base[0] + wide * 0.14, neck - tall * 0.26],
      [base[0] + wide * 0.34, neck - tall * 0.12],
      [base[0] + wide * 0.18, neck],
    ],
    2,
  );
  const flame: Point = [base[0], neck - tall * 0.1];
  lightPool(context, flame, tall * 3, [236, 176, 96], 0.5);
  lightPool(context, flame, tall * 0.5, [252, 220, 160], 0.7);
  solid(context, glass, [250, 236, 200], 0.35);
  solid(
    context,
    smoothed(
      [
        [flame[0] - wide * 0.08, flame[1] + tall * 0.04],
        [flame[0], flame[1] - tall * 0.12],
        [flame[0] + wide * 0.08, flame[1] + tall * 0.04],
      ],
      2,
    ),
    FLAME,
  );
  solid(
    context,
    smoothed(
      [
        [flame[0] - wide * 0.04, flame[1] + tall * 0.03],
        [flame[0], flame[1] - tall * 0.06],
        [flame[0] + wide * 0.04, flame[1] + tall * 0.03],
      ],
      2,
    ),
    [255, 252, 240],
  );
  strokes(context, [[...glass, glass[0] as Point]], Math.max(0.8, wide * 0.02), { colour: [90, 70, 40], alpha: 0.7 });
  strokes(
    context,
    [
      [
        [base[0] - wide * 0.24, neck - tall * 0.1],
        [base[0] - wide * 0.1, neck - tall * 0.38],
      ],
    ],
    wide * 0.03,
    { colour: [255, 255, 240], alpha: 0.8, mode: 'screen' },
  );
  return flame;
}

/** A quill lying from its nib at `nib` to its feather's end at `end`: the shaft, the vanes either side combed into
 *  barbs, the nib wet and black. */
export function quill(context: Ink2D, nib: Point, end: Point, light: Point, random: Random): void {
  const [stepX, stepY] = [end[0] - nib[0], end[1] - nib[1]];
  const length = Math.hypot(stepX, stepY);
  const [acrossX, acrossY] = [-stepY / length, stepX / length];
  const along = (share: number, side = 0): Point => [
    nib[0] + stepX * share + acrossX * side,
    nib[1] + stepY * share + acrossY * side,
  ];
  // Its shadow on the table, then the vanes: broad toward the end, the near vane wider.
  const vane = (side: number): Point[] => [
    along(0.22, 0),
    ...Array.from({ length: 10 }, (_none, step) =>
      along(0.3 + step * 0.075, side * length * 0.09 * Math.sin(((step + 1) / 11) * Math.PI) ** 0.6),
    ),
    along(1, 0),
  ];
  for (const side of [1, -0.7]) {
    const shape = vane(side);
    solid(
      context,
      shape.map(([x, y]): Point => [x + length * 0.03, y + length * 0.04]),
      INK,
      0.35,
    );
    solid(context, shape, side > 0 ? [206, 196, 176] : [176, 166, 148]);
    follow(
      context,
      Array.from({ length: 26 }, (_none, barb): Point[] => {
        const share = 0.28 + barb * 0.027;
        return [along(share), along(share + 0.05, side * length * 0.09 * Math.sin(((barb + 2) / 28) * Math.PI) ** 0.6)];
      }),
      random,
      { width: Math.max(0.5, length * 0.0025), colour: [96, 86, 70], alpha: 0.6, tremble: 0 },
    );
    contour(context, shape, Math.max(0.6, length * 0.004), light, random);
  }
  strokes(context, [[along(0.04), along(1)]], Math.max(1, length * 0.012), {
    colour: [220, 210, 186],
    alpha: 1,
    mode: 'source-over',
  });
  strokes(context, [[along(0), along(0.12)]], Math.max(1, length * 0.014), {
    colour: INK,
    alpha: 1,
    mode: 'source-over',
  });
  scrape(context, [along(0.02), along(0.1)], Math.max(0.5, length * 0.003), random, [200, 200, 200]);
}

/** An inkpot at `spot`, `size` across: squat dark glass, the ink's black in its mouth, a hard highlight. */
export function inkpot(context: Ink2D, spot: Point, size: number, light: Point, random: Random): void {
  const body: Point[] = [
    ...ellipseArc(spot, size * 0.5, size * 0.14, 0, Math.PI, 14),
    [spot[0] - size * 0.5, spot[1] - size * 0.45],
    [spot[0] - size * 0.22, spot[1] - size * 0.6],
    [spot[0] + size * 0.22, spot[1] - size * 0.6],
    [spot[0] + size * 0.5, spot[1] - size * 0.45],
  ];
  solid(
    context,
    body.map(([x, y]): Point => [x + size * 0.15, y + size * 0.1]),
    INK,
    0.4,
  );
  solid(context, body, [36, 34, 40]);
  lay(context, body, random, {
    angle: 1.4,
    spacing: Math.max(1.2, size * 0.03),
    colour: [10, 10, 12],
    alpha: 0.8,
    density: (x) => (x > spot[0] ? 0.9 : 0.2),
  });
  solid(context, ellipseArc([spot[0], spot[1] - size * 0.6], size * 0.22, size * 0.06, 0, Math.PI * 2, 12), [8, 8, 10]);
  scrape(
    context,
    [
      [spot[0] - size * 0.35, spot[1] - size * 0.42],
      [spot[0] - size * 0.38, spot[1] - size * 0.1],
    ],
    Math.max(1, size * 0.04),
    random,
    [230, 222, 200],
  );
  contour(context, body, Math.max(0.8, size * 0.02), light, random);
}

/** A hand coming in from the right holding a pen to the page at `nib`, `size` the hand's length: the cuff of a dark
 *  sleeve, the back of the hand with its knuckles, the fingers closed on the pen, the pen's shaft up past them. */
export function writingHand(context: Ink2D, nib: Point, size: number, light: Point, random: Random): void {
  const skin: Colour = [190, 160, 128];
  const spot = (x: number, y: number): Point => [nib[0] + x * size, nib[1] + y * size];
  const wrist = spot(1.05, -0.15);
  // A finger from its knuckle through its middle joint to its tip, `thick` at the knuckle, washed, hatched along its
  // underside and inked; its joints creased.
  const finger = (joints: readonly Point[], thick: number, tone: number) => {
    const [knuckle, middle, tip] = joints as [Point, Point, Point];
    // Rounded at the joint and the tip, as a finger is, never a box.
    const shape = limb(knuckle, middle, tip, size * thick);
    solid(
      context,
      ellipseArc(middle, size * thick * 0.52, size * thick * 0.52, 0, Math.PI * 2, 10),
      darker(skin, tone),
    );
    solid(context, ellipseArc(tip, size * thick * 0.42, size * thick * 0.42, 0, Math.PI * 2, 10), darker(skin, tone));
    solid(context, limb(knuckle, middle, tip, size * thick), darker(skin, tone));
    lay(context, shape, random, {
      angle: 0.9,
      spacing: Math.max(1.2, size * 0.016),
      colour: [80, 54, 40],
      alpha: 0.45,
      density: (_atX, y) => Math.max(0, (y - middle[1]) / (size * 0.12) + 0.3),
    });
    contour(context, shape, size * 0.011, light, random);
    strokes(
      context,
      [ellipseArc(middle, size * thick * 0.4, size * thick * 0.18, Math.PI * 1.1, Math.PI * 1.9, 6)],
      size * 0.006,
      { colour: [110, 76, 56], alpha: 0.75 },
    );
  };
  const back: Point[] = smoothed(
    [
      spot(1.05, -0.36),
      spot(0.8, -0.42),
      spot(0.56, -0.47),
      spot(0.5, -0.3),
      spot(0.5, -0.16),
      spot(0.55, 0.0),
      spot(0.8, 0.0),
      spot(1.05, -0.02),
    ],
    1,
  );
  // Its shadow on the page, toward the side from the light.
  solid(
    context,
    back.map(([x, y]): Point => [x - size * 0.12, y + size * 0.18]),
    INK,
    0.2,
  );
  // The thumb on the pen's far side, its tip pressed to it above the first finger's.
  finger([spot(0.66, -0.5), spot(0.4, -0.54), spot(0.2, -0.38)], 0.14, 0.35);
  // The pen's shaft from the nib up past the hand, a light along it.
  const penTop = spot(0.75, -1.25);
  strokes(context, [[nib, penTop]], size * 0.05, { colour: [30, 24, 20], alpha: 1, mode: 'source-over' });
  strokes(context, [[spot(0.02, -0.04), penTop]], size * 0.012, { colour: [150, 120, 90], alpha: 0.7, mode: 'screen' });
  // The sleeve from off the plate to the wrist, its cuff turned back.
  const sleeve: Point[] = [
    [wrist[0] + size * 0.05, wrist[1] - size * 0.4],
    [wrist[0] + size * 1.6, wrist[1] - size * 0.6],
    [wrist[0] + size * 1.7, wrist[1] + size * 0.45],
    [wrist[0] + size * 0.1, wrist[1] + size * 0.35],
  ];
  solid(context, sleeve, [44, 34, 30]);
  follow(
    context,
    rowsBetween([sleeve[0] as Point, sleeve[1] as Point], [sleeve[3] as Point, sleeve[2] as Point], 8),
    random,
    { width: size * 0.012, colour: [14, 10, 10], alpha: 0.8 },
  );
  // The middle finger under the pen, the last two curled under the palm onto the page, each knuckle in its row.
  finger([spot(0.5, -0.3), spot(0.32, -0.19), spot(0.14, -0.05)], 0.14, 0.25);
  finger([spot(0.5, -0.17), spot(0.36, -0.04), spot(0.44, 0.07)], 0.13, 0.3);
  finger([spot(0.55, -0.04), spot(0.46, 0.06), spot(0.54, 0.13)], 0.11, 0.32);
  // The back of the hand, sloping from the wrist down to its knuckles, washed from the lit side, its tendons.
  solid(context, back, skin);
  wash(context, back, darker(skin, 0.55), random, {
    alpha: 0.75,
    layers: 1,
    grains: 0,
    edge: 0,
    fade: [spot(0.7, 0.2), spot(0.7, -0.3)],
  });
  lay(context, back, random, {
    angle: 0.7,
    spacing: Math.max(1.2, size * 0.02),
    colour: [80, 54, 40],
    alpha: 0.45,
    density: (_atX, y) => Math.max(0, (y - nib[1]) / (size * 0.25)),
  });
  strokes(
    context,
    [
      [spot(0.98, -0.38), spot(0.58, -0.4)],
      [spot(0.98, -0.28), spot(0.56, -0.28)],
      [spot(0.98, -0.18), spot(0.56, -0.15)],
      [spot(0.98, -0.08), spot(0.6, -0.03)],
    ],
    size * 0.006,
    { colour: [130, 100, 76], alpha: 0.55 },
  );
  for (const [knuckleX, knuckleY] of [
    [0.56, -0.43],
    [0.52, -0.3],
    [0.52, -0.17],
    [0.57, -0.05],
  ] as const)
    strokes(
      context,
      [ellipseArc(spot(knuckleX, knuckleY), size * 0.035, size * 0.025, Math.PI * 0.6, Math.PI * 1.4, 6)],
      size * 0.008,
      {
        colour: [110, 80, 60],
        alpha: 0.75,
      },
    );
  contour(context, back, size * 0.014, light, random);
  // The first finger over the pen, bent at its middle joint, its nail catching the light at the tip.
  finger([spot(0.55, -0.43), spot(0.33, -0.43), spot(0.12, -0.2)], 0.15, 0);
  solid(context, ellipseArc(spot(0.15, -0.23), size * 0.035, size * 0.022, 0, Math.PI * 2, 10), [226, 200, 176]);
  // The cuff over the wrist.
  const cuff: Point[] = [
    [wrist[0] - size * 0.02, wrist[1] - size * 0.4],
    [wrist[0] + size * 0.22, wrist[1] - size * 0.44],
    [wrist[0] + size * 0.28, wrist[1] + size * 0.38],
    [wrist[0] + size * 0.02, wrist[1] + size * 0.36],
  ];
  solid(context, cuff, [214, 206, 188]);
  follow(
    context,
    Array.from({ length: 5 }, (_none, fold): Point[] => [
      [wrist[0] + size * 0.04 * fold, wrist[1] - size * 0.4],
      [wrist[0] + size * 0.05 * fold, wrist[1] + size * 0.36],
    ]),
    random,
    { width: size * 0.008, colour: [120, 110, 96], alpha: 0.7 },
  );
  contour(context, cuff, size * 0.012, light, random);
}
