// The dyes that move (a cosmetic's `moves` in content/gear/cosmetics.json): Stormcaller Blue's lightning, Lamplighter
// Gold's sun, Veiled Dusk's shadow and Drowned Embers' embers. A frame is composed once, as for any dye; each texel
// the moving dye lies on is marked in its alpha with the motion and the step of the dye's ramp it took
// (`markAlpha`), and the shader that draws the picture moves it (`dyeMotionWgsl.ts`): the scene's figures, the Test
// Ground's, the first person and the interface's pictures all draw it with the same WGSL. Every motion keeps the
// pixel look: whole texels, whole steps of the dye's own ramp (or, for the embers, of the palette), at a stepped time.

import { COSMETICS } from './cosmetics.ts';

/** The motions, in the order their numbers name them, 1 first: 0 is none. */
export const MOTIONS = ['lightning', 'sun', 'shadow', 'embers'] as const;
export type Motion = (typeof MOTIONS)[number];

/** Each moving dye's motion by its id. */
const MOVING = new Map(
  COSMETICS.filter((each) => each.moves).map((each) => [each.id, MOTIONS.indexOf(each.moves as Motion) + 1]),
);
/** The motion a dye's id moves with (1 to 4), or 0 for a still dye, a garment's dye or none. */
export const motionOf = (id: string | null | undefined): number => MOVING.get(id ?? '') ?? 0;

/** The dye that moves with each motion, in their order. */
export const MOVING_DYES: readonly string[] = MOTIONS.map(
  (motion) => COSMETICS.find((each) => each.moves === motion)?.id ?? '',
);

/** The alpha of the first mark: a marked texel's alpha is this, plus 16 for each motion past the first, plus its
 *  step. Every mark is drawn (over half alpha) and none is 255, a texel nothing moves. */
export const MARK_BASE = 160;

/** The alpha a texel takes where a moving dye's ramp lies on it at `step` (0 to 15), `motion` 1 to 4. */
export const markAlpha = (motion: number, step: number): number => MARK_BASE + (motion - 1) * 16 + step;

/** The motion (1 to 4) and the step an alpha marks, or null for an unmarked one. */
export function markOf(alpha: number): readonly [motion: number, step: number] | null {
  if (alpha < MARK_BASE || alpha >= MARK_BASE + MOTIONS.length * 16) return null;
  return [1 + ((alpha - MARK_BASE) >> 4), (alpha - MARK_BASE) & 15];
}

/** The motions a picture's texels are marked with, a bit each (1 lightning, 2 sun, 4 shadow, 8 embers): none for a
 *  picture no moving dye lies on, which its shader then draws as plainly as ever. */
export function marksOf(pixels: Uint8Array | Uint8ClampedArray): number {
  let found = 0;
  for (let texel = 3; texel < pixels.length; texel += 4) {
    const mark = markOf(pixels[texel] ?? 0);
    if (mark) found |= 1 << (mark[0] - 1);
  }
  return found;
}

/** The bit `marksOf` sets for the embers, whose sparks rise past a picture's outline. */
export const EMBERS = 8;

/** Clears the marks of a picture in place, each marked texel drawn whole, for a page that draws it still. */
export function unmarked(pixels: Uint8Array | Uint8ClampedArray): void {
  for (let texel = 3; texel < pixels.length; texel += 4) if (markOf(pixels[texel] ?? 0)) pixels[texel] = 255;
}

/** The clock the motions run on wraps here, every motion whole over it. */
export const DYE_WRAP_S = 240;

/** Lightning: each window of this many seconds strikes or not, a bolt flickering at the strikes' 12 a second. */
export const STRIKE_S = 1.6;
/** The share of windows that strike: about one bolt every three seconds. */
export const STRIKE_SHARE = 0.55;
/** A strike's frames at 12 a second: lit, dark, lit, lit. */
export const STRIKE_LIT = [true, false, true, true];
/** Sun: the gold's rise and set, seconds, and the step from which the ramp is its gold. */
export const SUN_S = 6;
export const SUN_ACCENT = 10;
/** Shadow: how many texels a second the smoke drifts across and up: a patch moves a third of itself in a second and a
 *  half, and crosses a figure in some twenty-five. */
export const SHADOW_DRIFT = [4, 2] as const;
/** Embers: each column's two sparks rise this many texels over their life, drifting out from the figure's middle as
 *  far as `EMBER_DRIFT`, living this share of a loop of `EMBER_S` seconds; this share of them spark. */
export const EMBER_RISE = 28;
export const EMBER_DRIFT = 4;
export const EMBER_LIFE = 0.8;
export const EMBER_S = 2;
export const EMBER_SHARE = 0.9;
/** The clear texels a picture an embers dye lies on is grown by, above it and at each side, so its sparks rise past
 *  the outline without being cut. */
export const EMBER_PAD = { top: 28, side: 8 } as const;

/** A whole number's hash, 0 to 1, exactly as the WGSL's `dye_hash` makes it (a PCG step). */
export function dyeHash(value: number): number {
  let x = (Math.imul(value >>> 0, 747796405) + 2891336453) >>> 0;
  x = Math.imul((x >>> ((x >>> 28) + 4)) ^ x, 277803737) >>> 0;
  return (((x >>> 22) ^ x) >>> 0) / 4294967296;
}

/** Whether a bolt is lit at `time` (seconds on the wrapped clock), and the window it strikes in. */
export function strikeAt(time: number): { readonly lit: boolean; readonly window: number } {
  const window = Math.floor(time / STRIKE_S);
  if (dyeHash(window * 16) >= STRIKE_SHARE) return { lit: false, window };
  const start = dyeHash(window * 16 + 1) * (STRIKE_S - 0.4);
  const frame = Math.floor((time - window * STRIKE_S - start) * 12);
  return { lit: STRIKE_LIT[frame] ?? false, window };
}

/** How many steps the sun's gold stands above (1) or below (to -4) its own at `time`. */
export const sunShift = (time: number): number => Math.round(2.5 * Math.cos((time / SUN_S) * 2 * Math.PI) - 1.5);

/** The smoke's drift at `time`, whole texels across and up. */
export const shadowDrift = (time: number): readonly [number, number] => [
  Math.floor(time * SHADOW_DRIFT[0]),
  Math.floor(time * SHADOW_DRIFT[1]),
];

/** Where the spark `lane` (0 or 1) of a picture's `column` is at `time`, in a picture `wide` by `high` texels: its
 *  texel, its age's stage (0 young, 1 burning, 2 dying) and the texel it rose from, or null while it rests. It is born
 *  in the upper three fifths of the figure below the pad, rises and drifts out from the middle; it shows only where it
 *  rose from a texel the embers mark. */
export function sparkAt(
  column: number,
  lane: number,
  wide: number,
  high: number,
  time: number,
): { readonly at: readonly [number, number]; readonly stage: number; readonly from: readonly [number, number] } | null {
  const seed = column * 8 + lane * 2;
  if (dyeHash(seed + 2) >= EMBER_SHARE) return null;
  const lap = time / EMBER_S + dyeHash(seed + 1);
  const age = lap - Math.floor(lap);
  if (age >= EMBER_LIFE) return null;
  const share = age / EMBER_LIFE;
  const rise = Math.floor(share * EMBER_RISE);
  const out = (column * 2 >= wide ? 1 : -1) * Math.floor(share * (EMBER_DRIFT + 1));
  // Born in the figure's upper three fifths, measured below the pad its picture is grown by.
  const born = 0.15 + 0.6 * dyeHash(seed * 7919 + Math.floor(lap) * 31 + 5);
  const origin = EMBER_PAD.top + Math.floor(born * (high - EMBER_PAD.top));
  const stage = share < 0.3 ? 0 : share < 0.65 ? 1 : 2;
  return { at: [column + out, origin - rise], stage, from: [column, origin] };
}

/** A picture grown by `EMBER_PAD`'s clear texels (or `fill`'s, as a glow field's far texels), its feet (`root`) moved
 *  with it, for one an embers dye lies on. */
export function padForEmbers(
  pixels: Uint8Array,
  width: number,
  height: number,
  root: readonly [number, number],
  fill: readonly number[] = [0, 0, 0, 0],
): { pixels: Uint8Array; width: number; height: number; root: readonly [number, number] } {
  const { top, side } = EMBER_PAD;
  const [wide, high] = [width + side * 2, height + top];
  const grown = new Uint8Array(wide * high * 4);
  if (fill.some(Boolean)) for (let texel = 0; texel < grown.length; texel += 4) grown.set(fill, texel);
  for (let row = 0; row < height; row++)
    grown.set(pixels.subarray(row * width * 4, (row + 1) * width * 4), ((row + top) * wide + side) * 4);
  return { pixels: grown, width: wide, height: high, root: [root[0] + side, root[1] + top] };
}
