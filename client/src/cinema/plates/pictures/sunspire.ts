// Sunspire's panel: a ziggurat of five tiers over a walled town in the dunes, its golden dome and the needle spire
// from it some three hundred and forty metres into the dusk, the air over the sand trembling, a caravan on the near
// dune.
import { between, type Colour, darker, INK, type Ink2D, type Point, type Random, scrape } from '../inkKit.ts';
import { contour, courses, ellipseArc, follow, lay, lightPool, rowsBetween, solid, strokes } from '../inkForm.ts';
import { box, ridge, smoothed } from '../shapes.ts';
import { type Panel, panelSky } from './panels.ts';

const SUN: Colour = [236, 186, 110];
const SAND: Colour = [196, 160, 110];

export function sunspire(context: Ink2D, panel: Panel, random: Random, unit: number): void {
  const [left, top, wide, tall] = panel;
  const horizon = top + tall * 0.66;
  const middle = left + wide * 0.5;
  const sun: Point = [left + wide * 0.2, horizon - tall * 0.04];
  panelSky(context, panel, horizon, [110, 70, 40], sun, SUN, random);
  // Far dunes against the low sun, each ridge lit along its crest.
  for (let range = 0; range < 3; range++) {
    const y = horizon - tall * (0.02 - range * 0.03);
    const line = ridge([left - 9, y], [left + wide + 9, y - tall * 0.01], 16, tall * 0.02, 40 + range);
    solid(
      context,
      [...line, [left + wide + 9, top + tall + 9], [left - 9, top + tall + 9]],
      darker(SAND, 0.45 + range * 0.12),
    );
    strokes(context, [line], unit * 0.002, { colour: SUN, alpha: 0.7 - range * 0.15, mode: 'screen' });
  }
  // The ziggurat: five tiers, each its ramp, the side from the sun in deep shadow.
  const base = horizon + tall * 0.03;
  let tierTop = base;
  for (let tier = 0; tier < 5; tier++) {
    const halfWide = wide * (0.34 - tier * 0.058);
    const high = tall * 0.055;
    const face: Point[] = [
      [middle - halfWide, tierTop],
      [middle - halfWide * 0.97, tierTop - high],
      [middle + halfWide * 0.97, tierTop - high],
      [middle + halfWide, tierTop],
    ];
    solid(context, face, darker(SAND, 0.42));
    courses(context, face, high * 0.18, random, { long: 3, alpha: 0.55 });
    lay(context, face, random, {
      angle: 1.2,
      spacing: unit * 0.003,
      alpha: 0.75,
      density: (x) => Math.min(1, Math.max(0, (x - middle + halfWide * 0.3) / (halfWide * 1.2))),
      cross: [2.3],
    });
    // Rows of doors along each tier, dark; the stair up the middle.
    const doors: Point[][] = [];
    for (let door = -5; door <= 5; door += 2)
      doors.push([
        [middle + (door / 7) * halfWide, tierTop - high * 0.15],
        [middle + (door / 7) * halfWide, tierTop - high * 0.6],
      ]);
    strokes(context, doors, Math.max(1, wide * 0.006), {
      colour: [26, 18, 14],
      alpha: 0.9,
      mode: 'source-over',
      cap: 'butt',
    });
    scrape(
      context,
      [
        [middle - halfWide * 0.97, tierTop - high],
        [middle + halfWide * 0.2, tierTop - high],
      ],
      unit * 0.002,
      random,
      SUN,
    );
    contour(context, face, unit * 0.0025, sun, random);
    tierTop -= high;
  }
  const stair: Point[] = [
    [middle - wide * 0.025, base],
    [middle - wide * 0.012, tierTop],
    [middle + wide * 0.012, tierTop],
    [middle + wide * 0.025, base],
  ];
  solid(context, stair, darker(SAND, 0.15));
  follow(
    context,
    Array.from({ length: 22 }, (_none, step): Point[] => {
      const y = base - ((base - tierTop) * step) / 22;
      const half = wide * (0.025 - (0.013 * step) / 22);
      return [
        [middle - half, y],
        [middle + half, y],
      ];
    }),
    random,
    { width: unit * 0.0015, alpha: 0.8 },
  );
  // The dome, gold, its light side catching the sun; the needle spire rising from it to the panel's top.
  const domeBase = tierTop;
  const dome = ellipseArc([middle, domeBase], wide * 0.06, tall * 0.07, Math.PI, Math.PI * 2, 20);
  solid(context, dome, [160, 118, 50]);
  follow(
    context,
    rowsBetween(
      ellipseArc([middle, domeBase], wide * 0.06, tall * 0.07, Math.PI, Math.PI * 1.5, 10),
      ellipseArc([middle, domeBase], wide * 0.06, tall * 0.07, Math.PI * 2, Math.PI * 1.5, 10),
      9,
    ),
    random,
    { width: unit * 0.0015, colour: [70, 46, 20], alpha: 0.7, density: (x) => (x > middle ? 0.9 : 0.3) },
  );
  lightPool(context, [middle - wide * 0.03, domeBase - tall * 0.05], wide * 0.05, SUN, 0.7);
  contour(context, dome, unit * 0.003, sun, random);
  const spireFoot = domeBase - tall * 0.07;
  const spire: Point[] = [
    [middle - wide * 0.008, spireFoot],
    [middle, top + tall * 0.02],
    [middle + wide * 0.008, spireFoot],
  ];
  solid(context, spire, [120, 90, 44]);
  strokes(
    context,
    [
      [
        [middle - wide * 0.004, spireFoot],
        [middle - wide * 0.0005, top + tall * 0.06],
      ],
    ],
    unit * 0.0015,
    { colour: SUN, alpha: 0.8, mode: 'screen' },
  );
  for (let ring = 1; ring < 6; ring++) {
    const y = spireFoot - (spireFoot - top - tall * 0.02) * (ring / 6);
    const half = wide * 0.008 * (1 - ring / 6) + wide * 0.003;
    strokes(
      context,
      [
        [
          [middle - half, y],
          [middle + half, y],
        ],
      ],
      unit * 0.002,
      { colour: INK, alpha: 0.9 },
    );
  }
  contour(context, spire, unit * 0.0018, sun, random);
  // The town round its foot: flat-roofed houses in rows behind the wall, parapets and stairs on their roofs, small dark
  // doors and windows, the sun on their faces toward it and the rest in shadow.
  for (let row = 0; row < 4; row++) {
    const y = base + tall * (0.03 + row * 0.022);
    for (let x = left - wide * 0.02; x < left + wide;) {
      const size = wide * between(random, 0.03, 0.05) * (1 + row * 0.12);
      const high = size * between(random, 0.6, 1.1);
      if (Math.abs(x + size / 2 - middle) < wide * (0.33 - row * 0.03) && row < 2) {
        x += size;
        continue;
      }
      const front = box(x, y - high, size * 0.75, high);
      const side: Point[] = [
        [x + size * 0.75, y - high],
        [x + size, y - high - size * 0.08],
        [x + size, y - size * 0.08],
        [x + size * 0.75, y],
      ];
      solid(context, front, darker(SAND, 0.5 + row * 0.05));
      solid(context, side, darker(SAND, 0.75));
      lay(context, side, random, { angle: 1.3, spacing: unit * 0.0022, alpha: 0.7 });
      strokes(
        context,
        [
          [
            [x - size * 0.02, y - high],
            [x + size * 0.77, y - high],
          ],
        ],
        unit * 0.0025,
        { alpha: 0.9 },
      );
      const marks: Point[][] = [
        [
          [x + size * 0.25, y],
          [x + size * 0.25, y - high * 0.4],
        ],
      ];
      if (random() < 0.6)
        marks.push([
          [x + size * 0.55, y - high * 0.6],
          [x + size * 0.55, y - high * 0.75],
        ]);
      strokes(context, marks, size * 0.12, { colour: [24, 16, 12], alpha: 0.95, mode: 'source-over', cap: 'butt' });
      contour(context, [...front, ...side.slice(1, 3)], unit * 0.0015, sun, random);
      x += size * between(random, 0.95, 1.2);
    }
  }
  const wallTop = base + tall * 0.1;
  const wall = box(left - 9, wallTop, wide + 18, tall * 0.035);
  solid(context, wall, darker(SAND, 0.4));
  courses(context, wall, tall * 0.01, random, { long: 3 });
  for (let merlon = left; merlon < left + wide; merlon += wide * 0.025)
    solid(context, box(merlon, wallTop - tall * 0.008, wide * 0.012, tall * 0.008), darker(SAND, 0.4));
  // Heat over the sand: the air trembling in pale wavering lines.
  const shimmer: Point[][] = [];
  for (let line = 0; line < 26; line++) {
    const y = horizon + tall * between(random, -0.02, 0.15);
    const x = left + wide * random();
    shimmer.push(
      Array.from({ length: 8 }, (_none, step): Point => [
        x + step * wide * 0.012,
        y + Math.sin(step * 1.6) * tall * 0.002,
      ]),
    );
  }
  strokes(context, shimmer, unit * 0.0015, { colour: SUN, alpha: 0.35, mode: 'screen' });
}

/** Sunspire's near dune: a dark crest across the panel's foot and the caravan on it, beasts and walkers. */
export function sunspireNear(context: Ink2D, panel: Panel, random: Random, unit: number): void {
  const [left, top, wide, tall] = panel;
  const crest = smoothed(
    [
      [left - 9, top + tall * 0.86],
      [left + wide * 0.4, top + tall * 0.8],
      [left + wide * 0.75, top + tall * 0.84],
      [left + wide + 9, top + tall * 0.92],
    ],
    3,
    true,
  );
  solid(context, [...crest, [left + wide + 9, top + tall + 9], [left - 9, top + tall + 9]], [44, 30, 22]);
  follow(
    context,
    rowsBetween(
      crest,
      crest.map(([x, y]): Point => [x, y + tall * 0.2]),
      12,
    ),
    random,
    { width: unit * 0.0018, colour: [120, 84, 50], alpha: 0.6, mode: 'screen', density: () => 0.5 },
  );
  strokes(context, [crest], unit * 0.003, { colour: SUN, alpha: 0.7, mode: 'screen' });
  // The wind's ripples across the dune's face, each lit on its crest toward the sun and dark in its lee.
  const ripples: Point[][] = [];
  const lees: Point[][] = [];
  for (let ripple = 0; ripple < 40; ripple++) {
    const y = top + tall * between(random, 0.88, 1.0);
    const x = left + wide * between(random, -0.05, 0.95);
    const long = wide * between(random, 0.08, 0.22);
    const line: Point[] = Array.from({ length: 7 }, (_none, step): Point => [
      x + (long * step) / 6,
      y + Math.sin((step / 6) * Math.PI) * tall * -0.006,
    ]);
    ripples.push(line);
    lees.push(line.map(([pointX, pointY]): Point => [pointX, pointY + tall * 0.004]));
  }
  strokes(context, ripples, unit * 0.0022, { colour: [180, 128, 70], alpha: 0.55, mode: 'screen' });
  strokes(context, lees, unit * 0.003, { colour: [14, 8, 6], alpha: 0.7 });
  // The caravan along the crest: beasts laden with packs and walkers between them, black against the sky.
  for (let beast = 0; beast < 5; beast++) {
    const share = 0.22 + beast * 0.11;
    const index = Math.floor(share * (crest.length - 1));
    const [x, y] = crest[index] ?? [left, top];
    const size = unit * 0.03;
    // A beast of burden: a long body with its hump and the pack lashed on it, a long neck curving forward and down
    // to its head, four thin legs mid-stride.
    const body: Point[] = smoothed(
      [
        [x - size * 1.1, y - size * 1.7],
        [x - size * 0.5, y - size * 2.5],
        [x + size * 0.1, y - size * 2.2],
        [x + size * 0.8, y - size * 1.9],
        [x + size * 1.25, y - size * 2.6],
        [x + size * 1.6, y - size * 2.7],
        [x + size * 1.75, y - size * 2.45],
        [x + size * 1.45, y - size * 2.35],
        [x + size * 1.05, y - size * 1.5],
        [x - size * 0.9, y - size * 1.3],
      ],
      1,
    );
    solid(context, body, [22, 16, 14]);
    const legs: Point[][] = [
      [
        [x - size * 0.8, y - size * 1.4],
        [x - size * 1.0, y - size * 0.7],
        [x - size * 0.9, y],
      ],
      [
        [x - size * 0.5, y - size * 1.4],
        [x - size * 0.4, y - size * 0.7],
        [x - size * 0.6, y],
      ],
      [
        [x + size * 0.6, y - size * 1.5],
        [x + size * 0.8, y - size * 0.7],
        [x + size * 0.7, y],
      ],
      [
        [x + size * 0.85, y - size * 1.5],
        [x + size * 1.0, y - size * 0.7],
        [x + size * 1.1, y],
      ],
    ];
    strokes(context, legs, size * 0.16, { colour: [22, 16, 14], alpha: 1, mode: 'source-over' });
    strokes(
      context,
      [
        [
          [x - size * 0.6, y - size * 2.45],
          [x - size * 0.4, y - size * 2.9],
          [x + size * 0.2, y - size * 2.4],
        ],
      ],
      size * 0.25,
      { colour: [22, 16, 14], alpha: 1, mode: 'source-over' },
    );
    strokes(
      context,
      [
        [
          [x - size * 0.9, y - size * 2.0],
          [x + size * 0.6, y - size * 2.1],
        ],
      ],
      size * 0.06,
      { colour: SUN, alpha: 0.6, mode: 'screen' },
    );
    // Its driver walking ahead, staff in hand.
    const walker: Point = [x + size * 2.4, y];
    solid(
      context,
      [
        [walker[0] - size * 0.3, walker[1]],
        [walker[0] - size * 0.18, walker[1] - size * 1.5],
        [walker[0] + size * 0.18, walker[1] - size * 1.5],
        [walker[0] + size * 0.3, walker[1]],
      ],
      [22, 16, 14],
    );
    solid(
      context,
      ellipseArc([walker[0], walker[1] - size * 1.72], size * 0.2, size * 0.24, 0, Math.PI * 2, 10),
      [22, 16, 14],
    );
    strokes(
      context,
      [
        [
          [walker[0] + size * 0.3, walker[1] - size * 1.9],
          [walker[0] + size * 0.45, walker[1]],
        ],
      ],
      size * 0.07,
      { colour: [22, 16, 14], alpha: 1, mode: 'source-over' },
    );
  }
}
