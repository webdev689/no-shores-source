// The Lattice's crystal as the plates draw it: jagged many-faceted shards, each a prism broken off at a slant, its
// faces inked in hatching from the lit red to the dark, the light caught broken along the lit ridge; growing in
// clusters out of stone and out of people, and throwing its own dull red light on what is round it.
import { between, type Colour, css, darker, INK, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { lay, lightPool, strokes } from '../inkForm.ts';

export const CRYSTAL_DARK: Colour = [56, 10, 16];
export const CRYSTAL: Colour = [118, 26, 32];
export const CRYSTAL_LIT: Colour = [176, 58, 56];
export const CRYSTAL_PURPLE: Colour = [86, 40, 92];

/** Fills `shape` in `colour`, laid over what is under it. */
function face(context: Ink2D, shape: readonly Point[], colour: Colour, alpha: number): void {
  context.save();
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = css(colour, alpha);
  context.beginPath();
  for (const [index, point] of shape.entries()) context[index ? 'lineTo' : 'moveTo'](point[0], point[1]);
  context.closePath();
  context.fill();
  context.restore();
}

/** A shard from its root at `base` to `tip`, `wide` across: two faces either side of its ridge, the lit one to the
 *  light, a pale highlight hard along the ridge, the broken tip cut at a slant, its edges in ink. */
export function shard(
  context: Ink2D,
  base: Point,
  tip: Point,
  wide: number,
  light: Point,
  random: Random,
  purple = false,
) {
  const [stepX, stepY] = [tip[0] - base[0], tip[1] - base[1]];
  const length = Math.hypot(stepX, stepY) || 1;
  const [alongX, alongY] = [stepX / length, stepY / length];
  const [acrossX, acrossY] = [-alongY, alongX];
  const spot = (along: number, across: number): Point => [
    base[0] + alongX * along * length + acrossX * across * wide,
    base[1] + alongY * along * length + acrossY * across * wide,
  ];
  // A prism seen side on, many-faceted: four faces up its length, each running into the point at its tip, the point
  // set off its middle so the facets differ, each face inked in hatching (denser away from the light) over its red.
  const shoulder = between(random, 0.62, 0.8);
  const lean = between(random, -0.18, 0.18);
  const point = spot(1, lean);
  const edges = [-0.5, -0.24, 0, 0.26, 0.5].map((edge, index) =>
    index % 4 ? edge + between(random, -0.06, 0.06) : edge,
  );
  const lightSide = (light[0] - base[0]) * acrossX + (light[1] - base[1]) * acrossY > 0 ? 1 : -1;
  const body = purple ? CRYSTAL_PURPLE : CRYSTAL;
  const tones = [CRYSTAL_LIT, darker(CRYSTAL_LIT, 0.2), body, darker(body, 0.6)];
  if (lightSide < 0) tones.reverse();
  const angle = Math.atan2(alongY, alongX);
  for (let side = 0; side < 4; side++) {
    const [from, to] = [edges[side] ?? 0, edges[side + 1] ?? 0];
    const facet: Point[] = [
      spot(0, from),
      spot(0, to),
      spot(shoulder + to * 0.1, to * 0.98),
      point,
      spot(shoulder + from * 0.1, from * 0.98),
    ];
    const tone = tones[side] ?? body;
    face(context, facet, tone, 0.95);
    const shade = lightSide > 0 ? side / 3 : 1 - side / 3;
    if (wide > 3)
      lay(context, facet, random, {
        angle: angle + (side % 2 ? 0.25 : -0.25),
        spacing: Math.max(1.1, wide * 0.09),
        colour: darker(tone, 0.6),
        alpha: 0.3 + shade * 0.45,
        ...(shade > 0.6 ? { cross: [angle + Math.PI / 2] } : {}),
      });
  }
  // The light caught along the lit ridge, broken where the ink crosses it.
  const ridge = lightSide > 0 ? (edges[1] ?? 0) : (edges[3] ?? 0);
  strokes(
    context,
    [
      [spot(0.06, ridge), spot(shoulder * 0.45, ridge)],
      [spot(shoulder * 0.55, ridge), spot(shoulder + ridge * 0.1, ridge * 0.98), point],
    ],
    Math.max(0.5, wide * 0.035),
    {
      colour: [240, 196, 186],
      alpha: 0.75,
      mode: 'source-over',
    },
  );
  if (random() < 0.6) {
    const crack = between(random, 0.25, 0.55);
    strokes(
      context,
      [[spot(crack, -0.45), spot(crack + 0.08, 0), spot(crack + 0.04, 0.4)]],
      Math.max(0.5, wide * 0.035),
      {
        colour: [236, 170, 166],
        alpha: 0.7,
        mode: 'source-over',
      },
    );
  }
  const outline = [spot(0, -0.5), spot(shoulder - 0.05, -0.49), point, spot(shoulder + 0.05, 0.49), spot(0, 0.5)];
  strokes(context, [outline], Math.max(0.7, wide * 0.05), { colour: INK, alpha: 0.95 });
  strokes(
    context,
    [1, 2, 3].map((edge): Point[] => [spot(0, edges[edge] ?? 0), point]),
    Math.max(0.5, wide * 0.025),
    { colour: INK, alpha: 0.7 },
  );
}

/** A cluster of `count` shards rooted round `root`, fanning out `size` long about the direction `angle`, larger in
 *  its middle; laid back to front, so the near shards stand over the far. With its red light round it. */
export function cluster(
  context: Ink2D,
  root: Point,
  size: number,
  angle: number,
  count: number,
  light: Point,
  random: Random,
  glow = 0.35,
): void {
  if (glow > 0)
    lightPool(
      context,
      [root[0] + Math.cos(angle) * size * 0.4, root[1] + Math.sin(angle) * size * 0.4],
      size * 1.6,
      [170, 40, 44],
      glow,
    );
  const shards = Array.from({ length: count }, (_none, index) => {
    const spread = (index / Math.max(1, count - 1) - 0.5) * 1.5 + between(random, -0.2, 0.2);
    const long = size * (1 - Math.abs(spread) * 0.45) * between(random, 0.55, 1.1);
    const spot: Point = [
      root[0] + between(random, -0.2, 0.2) * size * 0.4,
      root[1] + between(random, -0.1, 0.1) * size * 0.3,
    ];
    return {
      at: spot,
      spread,
      long,
      wide: long * between(random, 0.3, 0.48),
      purple: random() < 0.07 && long < size * 0.6,
    };
  }).sort((a, b) => Math.abs(b.spread) - Math.abs(a.spread));
  for (const { at: spot, spread, long, wide, purple } of shards) {
    const direction = angle + spread * 0.8;
    shard(
      context,
      spot,
      [spot[0] + Math.cos(direction) * long, spot[1] + Math.sin(direction) * long],
      wide,
      light,
      random,
      purple,
    );
  }
}

/** Crystal creeping over `shape`: a crust of small shards rooted along it, washed in the red underneath. */
export function crust(context: Ink2D, path: readonly Point[], size: number, light: Point, random: Random): void {
  for (let index = 0; index < path.length; index++) {
    const spot = path[index] as Point;
    const next = path[Math.min(path.length - 1, index + 1)] as Point;
    const outward = Math.atan2(next[1] - spot[1], next[0] - spot[0]) - Math.PI / 2 + between(random, -0.5, 0.5);
    cluster(context, spot, size * between(random, 0.5, 1.2), outward, 2 + Math.floor(random() * 3), light, random, 0);
  }
  wash(context, path.length > 2 ? path : [], CRYSTAL_DARK, random, { alpha: 0.25, layers: 1, grains: 0, edge: 0 });
}
