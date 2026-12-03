// A ball aloft drawn by its load, after DFO's (navalRender.js ballPictures): round shot one iron ball; grapeshot a
// ring of small balls about its line, opening as the bag splits in flight; chain shot two half-balls tumbling about
// each other across its line, three links of the chain between; heated shot a red-hot ball in a glow, three fading
// glows trailing it back along its way. DFO laid each picture across its view; here each is laid across the line
// from the ball to the eye, which is the same to whoever looks.
import type { Aloft, Point } from '../rules/fightRules.ts';
import type { Mark } from './effects.ts';

/** A ball is drawn this many times its size, to be seen. */
export const BALL_DRAWN = 2;
/** A grapeshot's balls drawn, how far they open from its line (metres) over its first `GRAPE_OPEN_S` from the
 *  `GRAPE_SHUT_M` they leave the gun at, and a chain shot's half-span between its two halves (metres). */
export const GRAPE_PELLETS = 5;
export const GRAPE_SHUT_M = 0.08;
export const GRAPE_OPEN_M = 0.45;
export const GRAPE_OPEN_S = 1.2;
export const CHAIN_HALF_M = 0.45;
/** How fast a ball turns as it flies, radians a second. */
export const SPIN_PER_S = 12;
/** Heated shot's glows trail it this far apart, metres. */
const GLOW_APART_M = 0.7;

type Colour = readonly [number, number, number];
const IRON: Colour = [0.12, 0.12, 0.12];
const PELLET: Colour = [0.15, 0.15, 0.17];
const LINK: Colour = [0.13, 0.13, 0.14];
const RED_HOT: Colour = [0.6, 0.18, 0.05];
const HOT_GLOW: Colour = [1, 0.42, 0.12];
const HOT_TRAIL: Colour = [1, 0.38, 0.1];

/** How far round it has turned as it flies: from where its own launch set it, `SPIN_PER_S` a second. */
export function spinOf(ball: Pick<Aloft, 'flown' | 'launch'>): number {
  const [east, south, up] = ball.launch;
  const set = Math.abs(Math.sin(east * 12.9898 + south * 78.233 + up * 37.719) * 43_758.5453) % 1;
  return set * 2 * Math.PI + ball.flown * SPIN_PER_S;
}

/** How far a grapeshot's balls stand off its line after `flown` seconds, metres. */
export function grapeOpenM(flown: number): number {
  return GRAPE_SHUT_M + (GRAPE_OPEN_M - GRAPE_SHUT_M) * Math.min(1, Math.max(0, flown / GRAPE_OPEN_S));
}

const unit = (vector: Point): Point => {
  const length = Math.hypot(...vector) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
};

/** Two unit axes square to the line from `centre` to `eye` (window metres, heights as drawn): its right, level, and its
 *  up. */
function facing(centre: Point, eye: Point): readonly [Point, Point] {
  const look = unit([centre[0] - eye[0], centre[1] - eye[1], centre[2] - eye[2]]);
  // Looking straight down (or up), its right is east.
  const level = Math.hypot(look[0], look[1]) < 1e-6 ? ([1, 0, 0] as Point) : unit([-look[1], look[0], 0]);
  const up: Point = [
    level[1] * look[2] - level[2] * look[1],
    level[2] * look[0] - level[0] * look[2],
    level[0] * look[1] - level[1] * look[0],
  ];
  return [level, up];
}

/** The marks of `ball` drawn where `centre` says (window metres, heights as drawn, so `shown` times the world's), seen
 *  from `eye` (the same), `scale` times its size as the ships are drawn. */
export function ballPictures(ball: Aloft, centre: Point, eye: Point, scale = 1, shown = 1): Mark[] {
  const size = ball.radius * BALL_DRAWN * scale;
  const iron = (spot: Point, radius: number, colour: Colour): Mark => ({
    x: spot[0],
    y: spot[1],
    z: spot[2],
    radius,
    colour,
  });
  const off = (way: Point, metres: number): Point => [
    centre[0] + way[0] * metres * scale,
    centre[1] + way[1] * metres * scale,
    centre[2] + way[2] * metres * scale,
  ];
  if (ball.shot === 'round') return [iron(centre, size, IRON)];
  if (ball.shot === 'heated') {
    const back = unit([-ball.launch[0], -ball.launch[1], -(ball.launch[2] - 9.81 * ball.flown) * shown]);
    const glow = (spot: Point, radius: number, colour: Colour, alpha: number): Mark => ({
      ...iron(spot, radius, colour),
      blend: 'glow',
      alpha,
    });
    return [
      iron(centre, size, RED_HOT),
      glow(centre, size * 3.4, HOT_GLOW, 0.85),
      ...[1, 2, 3].map((step) =>
        glow(off(back, step * GLOW_APART_M), size * 2.6 * (1 - step * 0.2), HOT_TRAIL, 0.5 / step),
      ),
    ];
  }
  const [right, up] = facing(centre, eye);
  const across = (turn: number): Point => [
    right[0] * Math.cos(turn) + up[0] * Math.sin(turn),
    right[1] * Math.cos(turn) + up[1] * Math.sin(turn),
    right[2] * Math.cos(turn) + up[2] * Math.sin(turn),
  ];
  const spin = spinOf(ball);
  if (ball.shot === 'grape') {
    const open = grapeOpenM(ball.flown);
    return Array.from({ length: GRAPE_PELLETS }, (_unused, index) =>
      iron(
        off(across(spin * 0.08 + (index * 2 * Math.PI) / GRAPE_PELLETS), open * (0.7 + (0.3 * ((index * 7) % 3)) / 2)),
        size * 0.42,
        PELLET,
      ),
    );
  }
  const way = across(spin);
  return [
    iron(off(way, CHAIN_HALF_M), size * 0.8, IRON),
    iron(off(way, -CHAIN_HALF_M), size * 0.8, IRON),
    ...[-0.5, 0, 0.5].map((share) => iron(off(way, CHAIN_HALF_M * share), size * 0.24, LINK)),
  ];
}
