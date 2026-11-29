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
import { drawnSize, fillWithin, nightfall, strokes } from '../inkForm.ts';
import { box } from '../shapes.ts';
import type { PlateLayers } from './layers.ts';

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

/** The night laid over every layer of a plate, clear at `light` and deepening to `strength` of ink `reach` out from
 *  it: multiplied into the far, and laid only over what is drawn on the middle and the near, so the clear parts of
 *  those let the far show through untouched. */
export function nightOver(
  layers: PlateLayers,
  width: number,
  height: number,
  light: Point,
  reach: number,
  strength: number,
): void {
  nightfall(layers.far, width, height, light, reach, strength);
  for (const context of [layers.middle, layers.near]) {
    context.save();
    context.globalCompositeOperation = 'source-atop';
    const gradient = context.createRadialGradient(light[0], light[1], reach * 0.08, light[0], light[1], reach);
    gradient.addColorStop(0, css(INK, 0));
    gradient.addColorStop(0.45, css(INK, strength * 0.45));
    gradient.addColorStop(1, css(INK, strength));
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    context.restore();
  }
}

/** A light's own glow laid over every layer of a plate at `spot`, `colour` at `strength` there, gone by `reach`: as
 *  light over the far, and over only what is drawn on the middle and the near, as a light seen through the air. */
export function lightOver(
  layers: PlateLayers,
  spot: Point,
  reach: number,
  colour: Colour,
  strength: number,
  squash = 1,
): void {
  for (const [index, context] of [layers.far, layers.middle, layers.near].entries()) {
    context.save();
    context.globalCompositeOperation = index === 0 ? 'screen' : 'source-atop';
    const [wide, tall] = drawnSize(context);
    context.translate(spot[0], spot[1]);
    context.scale(1, squash);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, reach);
    const alpha = index === 0 ? strength : strength * 0.55;
    gradient.addColorStop(0, css(colour, alpha));
    gradient.addColorStop(0.3, css(colour, alpha * 0.5));
    gradient.addColorStop(1, css(colour, 0));
    context.fillStyle = gradient;
    fillWithin(
      context,
      [-reach, -reach, reach, reach],
      [-spot[0], -spot[1] / squash, wide - spot[0], (tall - spot[1]) / squash],
    );
    context.restore();
  }
}

/** A bank of cloud `long` across and `thick` deep from `spot` (its left foot): lobes heaped along it, washed in
 *  `colour`, dry-brushed along their undersides, hatched in arcs round each lobe, and, where it lies toward `light`,
 *  their rims lit. */
export function cloudBank(
  context: Ink2D,
  spot: Point,
  long: number,
  thick: number,
  colour: Colour,
  light: Point,
  glow: Colour,
  random: Random,
): void {
  const lobes = 5 + Math.floor(random() * 5);
  const tops: Point[] = [];
  for (let lobe = 0; lobe <= lobes; lobe++) {
    const share = lobe / lobes;
    const rise = thick * Math.sin(share * Math.PI) ** 0.7 * between(random, 0.4, 1.1);
    tops.push([spot[0] + long * share, spot[1] - rise]);
  }
  // Each lobe its own size, flattened, so the bank heaps unevenly rather than in a row of scallops.
  const sizes = tops.slice(1).map((to, lobe) => {
    const from = tops[lobe] as Point;
    return {
      middle: [(from[0] + to[0]) / 2, Math.min(from[1], to[1])] as Point,
      radius: Math.max(4, (to[0] - from[0]) * between(random, 0.5, 1.15)),
    };
  });
  const outline: Point[] = [];
  for (const { middle, radius } of sizes)
    for (let step = 0; step <= 6; step++) {
      const angle = Math.PI + (step / 6) * Math.PI;
      outline.push([middle[0] + Math.cos(angle) * radius, middle[1] + Math.sin(angle) * radius * 0.55]);
    }
  outline.push([spot[0] + long, spot[1]], [spot[0] + long * 0.5, spot[1] + thick * 0.12], spot);
  wash(context, outline, colour, random, { alpha: 0.85, layers: 2, grains: 2, edge: 0.6 });
  // Its underside dragged out in dry brush, its body hatched along its length.
  dryBrush(
    context,
    [spot, [spot[0] + long * 0.5, spot[1] + thick * 0.1], [spot[0] + long, spot[1]]],
    thick * 0.45,
    random,
    {
      colour: darker(colour, 0.4),
      alpha: 0.7,
      dryness: 0.65,
    },
  );
  const streaks: Point[][] = [];
  for (let streak = 0; streak < 5; streak++) {
    const y = spot[1] - thick * between(random, 0.05, 0.6);
    const from = spot[0] + long * between(random, 0, 0.4);
    streaks.push([
      [from, y],
      [from + long * between(random, 0.3, 0.6), y + between(random, -1, 1) * thick * 0.05],
    ]);
  }
  strokes(context, streaks, Math.max(0.5, thick * 0.03), { colour: darker(colour, 0.6), alpha: 0.35 });
  // Where it lies toward the light, a few of its lobes' edges caught, broken, never the whole rim.
  const above = light[1] < spot[1] - thick;
  if (Math.hypot(spot[0] + long / 2 - light[0], spot[1] - light[1]) < long * 1.6)
    for (const { middle, radius } of sizes) {
      if (random() < 0.45) continue;
      const start = Math.PI * (above ? 1.15 : 0.15) + between(random, 0, 0.3) * Math.PI;
      const sweep = between(random, 0.2, 0.45) * Math.PI;
      pen(
        context,
        Array.from({ length: 6 }, (_none, step): Point => {
          const angle = start + (step / 5) * sweep;
          return [middle[0] + Math.cos(angle) * radius * 0.97, middle[1] + Math.sin(angle) * radius * 0.53];
        }),
        Math.max(0.6, thick * 0.035),
        random,
        { colour: glow, alpha: 0.5, mode: 'screen' },
      );
    }
}
