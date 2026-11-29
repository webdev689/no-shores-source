// The Lattice's crystal as the plates draw it: jagged faceted shards, each a prism broken off at a slant, one face
// in the dark of the red, one lit, a hard pale highlight along the ridge where the light catches; growing in clusters
// out of stone and out of people, and throwing its own dull red light on what is round it.
import { between, type Colour, css, darker, INK, type Ink2D, type Point, type Random, wash } from '../inkKit.ts';
import { lightPool, strokes } from '../inkForm.ts';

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
  // A hexagonal prism seen side on: three faces up its length, each running into the point at its tip, the point
  // set off its middle so the facets differ.
  const shoulder = between(random, 0.62, 0.8);
  const lean = between(random, -0.18, 0.18);
  const point = spot(1, lean);
  const edges = [-0.5, -0.17 + between(random, -0.05, 0.05), 0.2 + between(random, -0.05, 0.05), 0.5];
  const lightSide = (light[0] - base[0]) * acrossX + (light[1] - base[1]) * acrossY > 0 ? 1 : -1;
  const body = purple ? CRYSTAL_PURPLE : CRYSTAL;
  const tones = lightSide > 0 ? [CRYSTAL_LIT, body, darker(body, 0.6)] : [darker(body, 0.6), body, CRYSTAL_LIT];
  for (let side = 0; side < 3; side++) {
    const [from, to] = [edges[side] ?? 0, edges[side + 1] ?? 0];
    const facet: Point[] = [
      spot(0, from),
      spot(0, to),
      spot(shoulder + to * 0.1, to * 0.98),
      point,
      spot(shoulder + from * 0.1, from * 0.98),
    ];
    face(context, facet, tones[side] ?? body, 0.97);
    // Banding inside each face, the light caught in its depth.
    if (wide > 6) {
      const bands: Point[][] = [];
      for (let band = 0.15; band < shoulder; band += between(random, 0.12, 0.25))
        bands.push([spot(band, from + 0.04), spot(band + between(random, -0.03, 0.05), to - 0.04)]);
      strokes(context, bands, Math.max(0.4, wide * 0.025), {
        colour: darker(tones[side] ?? body, 0.35),
        alpha: 0.6,
        mode: 'source-over',
      });
    }
  }
  // The hard highlight down the lit ridge and onto the point, a glint at the point, a fracture across.
  const ridge = lightSide > 0 ? (edges[1] ?? 0) : (edges[2] ?? 0);
  strokes(
    context,
    [[spot(0.04, ridge), spot(shoulder + ridge * 0.1, ridge * 0.98), point]],
    Math.max(0.6, wide * 0.06),
    {
      colour: [250, 222, 214],
      alpha: 0.95,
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
    [
      [spot(0, edges[1] ?? 0), point],
      [spot(0, edges[2] ?? 0), point],
    ],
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
