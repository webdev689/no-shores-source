// The parts the plates share: water laid in broken strokes that crowd together toward the eye with light scraped across
// it, a reflection broken on the water under whatever stands over it, a shape knocked out of what lies behind it, an
// edge of the plate sunk in ink, the night and a light's glow laid over all three layers, and banks of cloud.
import {
  between,
  type Colour,
  css,
  darker,
  dryBrush,
  INK,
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
