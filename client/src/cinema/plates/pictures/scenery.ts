// The parts the harbour plates share: a sky washed in, water laid in broken strokes that crowd together toward the eye
// with light scraped across it, a reflection broken on the water under whatever stands over it, a building's front
// washed and inked with its shadowed side hatched, and an edge of the plate sunk in ink.
import {
  between,
  type Colour,
  css,
  darker,
  dryBrush,
  hatch,
  INK,
  inkMass,
  type Ink2D,
  PARCHMENT,
  pen,
  type Point,
  type Random,
  scrape,
  trace,
  wash,
} from '../inkKit.ts';
import { box } from '../shapes.ts';

/** A sky over `horizon`, `colour` deepening up from it, with a few long cloud strokes in a paler wash. */
export function sky(context: Ink2D, width: number, horizon: number, colour: Colour, random: Random, strength = 0.5) {
  wash(context, box(-width * 0.015, -width * 0.015, width * 1.03, horizon + width * 0.015), colour, random, {
    alpha: strength,
    grains: 3,
    edge: 0,
    fade: [
      [0, 0],
      [0, horizon * 1.1],
    ],
  });
  for (let cloud = 0; cloud < 7; cloud++) {
    const y = between(random, 0.08, 0.7) * horizon;
    const long = width * between(random, 0.15, 0.4);
    const x = between(random, -0.08 * width, width * 1.08 - long);
    const tall = horizon * between(random, 0.03, 0.08);
    const shape: Point[] = [
      [x, y],
      [x + long * 0.3, y - tall],
      [x + long * 0.7, y - tall * 0.7],
      [x + long, y],
      [x + long * 0.6, y + tall * 0.3],
    ];
    wash(context, shape, colour, random, { alpha: strength * 0.45, grains: 2, edge: 0.6 });
  }
}

/** Water from `top` down to the plate's foot: a wash deepening toward the eye, broken level strokes that crowd and
 *  thicken nearer, and light scraped across it in short glints. */
export function water(
  context: Ink2D,
  width: number,
  height: number,
  top: number,
  colour: Colour,
  random: Random,
  glints = 1,
) {
  const unit = Math.min(width, height);
  const sheet = box(-unit * 0.015, top, width + unit * 0.03, height - top + unit * 0.015);
  wash(context, sheet, colour, random, { alpha: 0.55, grains: 5, edge: 0 });
  wash(context, sheet, darker(colour, 0.5), random, {
    alpha: 0.4,
    grains: 0,
    edge: 0,
    fade: [
      [0, height],
      [0, top],
    ],
  });
  for (let row = 0; row < 90; row++) {
    const depth = Math.pow(row / 90, 1.6);
    const y = top + depth * (height - top) + between(random, -2, 2);
    for (let stroke = 0; stroke < 3 + depth * 6; stroke++) {
      const x = random() * width;
      const long = unit * between(random, 0.02, 0.07) * (0.4 + depth);
      pen(
        context,
        [
          [x, y],
          [x + long * 0.5, y - unit * 0.002 * depth],
          [x + long, y],
        ],
        unit * (0.0008 + depth * 0.0024),
        random,
        {
          alpha: 0.35 + depth * 0.45,
          tremble: unit * 0.001,
        },
      );
    }
  }
  for (let glint = 0; glint < 40 * glints; glint++) {
    const y = top + Math.pow(random(), 1.3) * (height - top);
    const x = random() * width;
    const long = unit * between(random, 0.01, 0.04);
    scrape(
      context,
      [
        [x, y],
        [x + long, y],
      ],
      unit * 0.0012,
      random,
    );
  }
}

/** The reflection of `shape`, standing on the water at `waterline`, broken into level strokes of `ink` under it. */
export function reflection(
  context: Ink2D,
  shape: readonly Point[],
  waterline: number,
  random: Random,
  unit: number,
  ink: Colour = INK,
  alpha = 0.5,
) {
  const xValues = shape.map((point) => point[0]);
  const [left, right] = [Math.min(...xValues), Math.max(...xValues)];
  const tall = Math.max(...shape.map((point) => waterline - point[1]));
  if (!(right > left) || !(tall > 0)) return;
  for (let y = waterline + unit * 0.003; y < waterline + tall * 0.75; y += unit * between(random, 0.004, 0.008)) {
    const fading = 1 - (y - waterline) / (tall * 0.75);
    const height = waterline - (y - waterline) / 0.75;
    // Where the shape stands as tall as the mirror's depth here, across.
    const covered = xValues.filter((_across, index) => (shape[index] as Point)[1] <= height + unit * 0.01);
    if (covered.length === 0) continue;
    const [from, to] = [Math.min(...covered), Math.max(...covered)];
    for (let x = from; x < to; x += unit * between(random, 0.01, 0.03)) {
      const long = Math.min(to - x, unit * between(random, 0.006, 0.025));
      if (random() < 0.3) continue;
      pen(
        context,
        [
          [x + between(random, -1, 1) * unit * 0.004, y],
          [x + long, y],
        ],
        unit * 0.003,
        random,
        {
          colour: ink,
          alpha: alpha * fading,
          tremble: unit * 0.001,
        },
      );
    }
  }
}

export interface HouseAsked {
  readonly ink?: Colour;
  readonly wall?: Colour;
  readonly roof?: 'gable' | 'flat' | 'stepped';
  /** Its windows: dark, lit by a fire within, or none. */
  readonly windows?: 'dark' | 'lit' | 'none';
}

/** A building's front, `wide` by `tall` from its foot at `base`, its roof over: answers its outline. */
export function house(
  context: Ink2D,
  left: number,
  base: number,
  wide: number,
  tall: number,
  random: Random,
  unit: number,
  asked: HouseAsked = {},
) {
  const { ink = INK, wall = [170, 140, 100], roof = 'gable', windows = 'dark' } = asked;
  const top = base - tall;
  const peak = roof === 'gable' ? wide * 0.55 : 0;
  const outline: Point[] =
    roof === 'gable'
      ? [
          [left, base],
          [left, top],
          [left + wide / 2, top - peak],
          [left + wide, top],
          [left + wide, base],
        ]
      : roof === 'stepped'
        ? [
            [left, base],
            [left, top],
            [left + wide * 0.2, top],
            [left + wide * 0.2, top - wide * 0.15],
            [left + wide * 0.8, top - wide * 0.15],
            [left + wide * 0.8, top],
            [left + wide, top],
            [left + wide, base],
          ]
        : box(left, top, wide, tall);
  knockOut(context, outline);
  wash(context, outline, wall, random, { alpha: 0.75, grains: 6, edge: 0.6 });
  // Grime rising from the street, and streaks run down from the eaves.
  wash(context, outline, darker(wall, 0.45), random, {
    alpha: 0.4,
    grains: 3,
    edge: 0,
    fade: [
      [left, base],
      [left, top],
    ],
  });
  for (let streak = 0; streak < 3; streak++) {
    const x = left + wide * between(random, 0.1, 0.9);
    wash(
      context,
      box(x, top, wide * between(random, 0.04, 0.1), tall * between(random, 0.3, 0.7)),
      darker(wall, 0.3),
      random,
      {
        alpha: 0.25,
        grains: 0,
        edge: 0.3,
        fade: [
          [x, top],
          [x, top + tall * 0.7],
        ],
      },
    );
  }
  // The side away from the light in shadow.
  hatch(context, box(left + wide * 0.62, top, wide * 0.38, tall), random, {
    angle: 1.15,
    spacing: Math.max(2, unit * 0.0045),
    colour: ink,
    alpha: 0.55,
  });
  if (roof === 'gable') {
    const eaves: Point[] = [
      [left - wide * 0.06, top + wide * 0.03],
      [left + wide / 2, top - peak],
      [left + wide * 1.06, top + wide * 0.03],
    ];
    dryBrush(context, eaves, Math.max(2, unit * 0.006), random, { colour: ink, dryness: 0.3 });
    hatch(
      context,
      [
        [left, top],
        [left + wide / 2, top - peak],
        [left + wide, top],
      ],
      random,
      {
        angle: -0.4,
        spacing: Math.max(2, unit * 0.004),
        colour: ink,
        alpha: 0.6,
        cross: 0.9,
      },
    );
  }
  if (windows !== 'none') {
    const across = Math.max(1, Math.round(wide / (unit * 0.04)));
    const down = Math.max(1, Math.round(tall / (unit * 0.065)));
    context.save();
    context.globalCompositeOperation = windows === 'lit' ? 'source-over' : 'multiply';
    for (let row = 0; row < down; row++)
      for (let column = 0; column < across; column++) {
        if (random() < 0.3 || row === down - 1) continue;
        const [x, y] = [left + ((column + 0.5) / across) * wide, top + ((row + 0.45) / down) * tall];
        const lit = windows === 'lit' && random() < 0.6;
        context.fillStyle = lit ? css([226, 142, 60], 0.9) : css(ink, 0.85);
        context.fillRect(x - unit * 0.005, y - unit * 0.009, unit * 0.01, unit * 0.018);
      }
    context.restore();
    // A wide door at its foot, and a hoist beam out from its gable.
    inkMass(context, box(left + wide * 0.35, base - tall * 0.22, wide * 0.3, tall * 0.22), unit * 0.002, random, ink);
  }
  pen(context, [...outline, outline[0] as Point], Math.max(1, unit * 0.0022), random, { colour: ink });
  return outline;
}

/** Paints `shape` over in the paper's own colour, so what stands behind it no longer shows through its washes. */
export function knockOut(context: Ink2D, shape: readonly Point[]): void {
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(PARCHMENT);
  trace(context, shape, true);
  context.fill();
  context.restore();
}

/** The plate's edges sunk in ink, deepest in its corners, as a wash pooled where the paper curled. */
export function inkedEdges(context: Ink2D, width: number, height: number, random: Random, strength = 0.7) {
  const unit = Math.min(width, height);
  for (const [from, to] of [
    [
      [0, 0],
      [unit * 0.22, 0],
    ],
    [
      [width, 0],
      [width - unit * 0.22, 0],
    ],
    [
      [0, height],
      [0, height - unit * 0.2],
    ],
    [
      [0, 0],
      [0, unit * 0.16],
    ],
  ] as [Point, Point][])
    wash(context, box(-unit * 0.015, -unit * 0.015, width + unit * 0.03, height + unit * 0.03), INK, random, {
      alpha: strength * 0.6,
      grains: 0,
      edge: 0,
      layers: 1,
      fade: [from, to],
    });
}
