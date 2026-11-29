// Fire and smoke as the plates draw them: tongues of flame laid as light, dull red outside and pale at their hearts,
// licking up and tearing off; and smoke rolling up in billows, hatched round its curves, lit from below.
import { between, type Colour, css, INK, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { ellipseArc, follow, lightPool, strokes } from '../inkForm.ts';

export const FIRE: Colour = [196, 84, 34];
export const FLAME: Colour = [236, 172, 88];

/** A shape round `spine`, `wide` at its root and narrowing to a point at its end, swelling a little first: a flame's
 *  tongue, a brush's lick. */
export function taper(spine: readonly Point[], wide: number): Point[] {
  const left: Point[] = [];
  const right: Point[] = [];
  for (const [index, point] of spine.entries()) {
    const share = index / Math.max(1, spine.length - 1);
    const next = spine[Math.min(spine.length - 1, index + 1)] as Point;
    const before = spine[Math.max(0, index - 1)] as Point;
    const [stepX, stepY] = [next[0] - before[0], next[1] - before[1]];
    const length = Math.hypot(stepX, stepY) || 1;
    const half = (wide / 2) * Math.pow(1 - share, 0.8) * (1 + Math.sin(share * Math.PI) * 0.3);
    left.push([point[0] - (stepY / length) * half, point[1] + (stepX / length) * half]);
    right.push([point[0] + (stepY / length) * half, point[1] - (stepX / length) * half]);
  }
  return [...left, ...right.reverse()];
}

/** Fire: tongues licking up from `base`, `wide` across and `tall`, dull red outside and pale gold at their hearts,
 *  laid as light over the ink, with the glow they throw round them. */
export function flames(context: Ink2D, base: Point, wide: number, tall: number, random: Random, smoky = true): void {
  lightPool(context, [base[0], base[1] - tall * 0.3], Math.max(wide, tall) * 1.5, FIRE, 0.4);
  const tongues = 4 + Math.floor(random() * 4);
  const layers: [number, number, Colour, number][] = [
    [1, 1, [190, 70, 30], 0.6],
    [0.7, 0.85, [226, 120, 50], 0.8],
    [0.45, 0.6, FLAME, 0.9],
    [0.22, 0.35, [255, 236, 190], 0.95],
  ];
  const smokeTips: Point[][] = [];
  for (let tongue = 0; tongue < tongues; tongue++) {
    const share = (tongue + 0.5) / tongues;
    const root: Point = [base[0] + (share - 0.5) * wide * 0.9, base[1]];
    const high = tall * between(random, 0.4, 1) * (1 - Math.abs(share - 0.5) * 0.9);
    const sway = between(random, -0.3, 0.3);
    const phase = random() * 6;
    const spine = (reach: number): Point[] =>
      Array.from({ length: 10 }, (_none, step): Point => {
        const up = (step / 9) * reach;
        return [root[0] + Math.sin(phase + up / (high * 0.35)) * high * 0.08 + sway * up, root[1] - up];
      });
    // Each tongue laid in brush strokes from its broad dull foot to its pale heart, each shorter and brighter.
    for (const [reach, thick, colour, alpha] of layers) {
      const shape = taper(spine(high * reach), (wide / tongues) * thick * 1.5);
      context.save();
      context.globalCompositeOperation = 'screen';
      context.fillStyle = css(colour, alpha);
      context.beginPath();
      for (const [index, point] of shape.entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
      context.closePath();
      context.fill();
      context.restore();
    }
    // A wisp torn off above it, and the smoke the tongue runs into.
    if (random() < 0.5) {
      const wisp = spine(high * 1.3).slice(7);
      strokes(context, [wisp], (wide / tongues) * 0.3, { colour: FIRE, alpha: 0.7, mode: 'screen' });
    }
    smokeTips.push(spine(high * 1.8).slice(6));
  }
  if (smoky) strokes(context, smokeTips, wide * 0.08, { colour: [40, 30, 28], alpha: 0.35 });
}

/** Smoke in billows from `base`, rising `tall` and drifting `drift` across: each puff a round mass of dark wash,
 *  hatched round its curve, lit dull red underneath where the fire is under it. */
export function smoke(context: Ink2D, base: Point, wide: number, tall: number, drift: number, random: Random): void {
  const puffs = Math.max(6, Math.round(tall / (wide * 0.35)));
  for (let puff = puffs - 1; puff >= 0; puff--) {
    const share = puff / puffs;
    const radius = wide * (0.35 + share * 0.9) * between(random, 0.8, 1.2);
    const spot: Point = [
      base[0] + drift * share ** 1.4 + between(random, -0.3, 0.3) * radius,
      Math.max(radius * 0.6, base[1] - tall * share),
    ];
    const rim = ellipseArc(spot, radius, radius * 0.78, 0, Math.PI * 2, 28).map(([x, y], index): Point => {
      const bump = 1 + 0.12 * Math.sin(index * 1.7 + puff);
      return [spot[0] + (x - spot[0]) * bump, spot[1] + (y - spot[1]) * bump];
    });
    wash(context, rim, [92, 76, 68], random, { alpha: 0.85 - share * 0.3, layers: 2, grains: 2, edge: 0.7 });
    // Its round hatched in arcs, the lower half lit by what burns under it.
    const arcs: Point[][] = [];
    // A few broken arcs round the billow's shadowed side, each starting and ending somewhere of its own.
    for (let ring = 0; ring < 2; ring++) {
      const start = Math.PI * between(random, 1.0, 1.4);
      const reach = radius * between(random, 0.6, 0.95);
      arcs.push(
        ellipseArc(
          [spot[0] + between(random, -0.1, 0.1) * radius, spot[1]],
          reach,
          reach * 0.78,
          start,
          start + Math.PI * between(random, 0.3, 0.6),
          8,
        ),
      );
    }
    follow(context, arcs, random, {
      width: Math.max(0.6, radius * 0.015),
      colour: INK,
      alpha: 0.35,
      density: () => 0.6,
    });
    if (share < 0.55) {
      const under = ellipseArc(spot, radius * 0.95, radius * 0.6, Math.PI * 0.1, Math.PI * 0.9, 12);
      strokes(context, [under], Math.max(1, radius * 0.25), {
        colour: [170, 74, 34],
        alpha: 0.55 * (1 - share),
        mode: 'screen',
      });
      strokes(context, [under.slice(3, 10)], Math.max(1, radius * 0.08), {
        colour: [230, 140, 70],
        alpha: 0.5 * (1 - share),
        mode: 'screen',
      });
    }
  }
}
