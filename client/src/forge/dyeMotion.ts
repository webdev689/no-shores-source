// The dyes that move (a cosmetic's `moves` in content/gear/cosmetics.json): Stormcaller Blue's lightning, Lamplighter
// Gold's sun, Veiled Dusk's shadow, Drowned Embers' embers and Moonscale's shimmer. A frame is composed once, as for
// any dye; each texel the moving dye lies on is marked in its alpha with the motion and the step of the dye's ramp it
// took (`markAlpha`), and the shader that draws the picture moves it (`dyeMotionWgsl.ts`): the scene's figures, the
// Test Ground's, the first person and the interface's pictures all draw it with the same WGSL. Every motion keeps the
// pixel look: whole texels, whole steps of the dye's own ramp (or, for the embers, of the palette), at a stepped time.

import { COSMETICS } from './cosmetics.ts';

/** The motions, in the order their numbers name them, 1 first: 0 is none. */
export const MOTIONS = ['lightning', 'sun', 'shadow', 'embers', 'shimmer'] as const;
export type Motion = (typeof MOTIONS)[number];

/** Each moving dye's motion by its id. */
const MOVING = new Map(
  COSMETICS.filter((each) => each.moves).map((each) => [each.id, MOTIONS.indexOf(each.moves as Motion) + 1]),
);
/** The motion a dye's id moves with (1 to 5), or 0 for a still dye, a garment's dye or none. */
export const motionOf = (id: string | null | undefined): number => MOVING.get(id ?? '') ?? 0;

/** The dye that moves with each motion, in their order. */
export const MOVING_DYES: readonly string[] = MOTIONS.map(
  (motion) => COSMETICS.find((each) => each.moves === motion)?.id ?? '',
);

/** The alpha of the first mark: a marked texel's alpha is this, plus 16 for each motion past the first, plus its
 *  step. Every mark is drawn (over half alpha) and none is 255, a texel nothing moves. */
export const MARK_BASE = 160;

/** The alpha a texel takes where a moving dye's ramp lies on it at `step` (0 to 15), `motion` 1 to 5. */
export const markAlpha = (motion: number, step: number): number => MARK_BASE + (motion - 1) * 16 + step;

/** The motion (1 to 5) and the step an alpha marks, or null for an unmarked one. */
export function markOf(alpha: number): readonly [motion: number, step: number] | null {
  if (alpha < MARK_BASE || alpha >= MARK_BASE + MOTIONS.length * 16) return null;
  return [1 + ((alpha - MARK_BASE) >> 4), (alpha - MARK_BASE) & 15];
}

/** The motions a picture's texels are marked with, a bit each (1 lightning, 2 sun, 4 shadow, 8 embers, 16 shimmer):
 *  none for a picture no moving dye lies on, which its shader then draws as plainly as ever. */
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
/** A bit added to a picture's motions where they are drawn still, for a player who asks for less motion: the dye then
 *  draws as a still dye does. */
export const STILL = 32;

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
/** Shimmer: a pale band sweeps across the dye on the slant, this many texels a second, coming round every
 *  `SHIMMER_PERIOD` texels; its middle `SHIMMER_WIDE` texels wide, raised `SHIMMER_LIFT` steps of the ramp, a step
 *  either side of it. */
export const SHIMMER_SPEED = 12;
export const SHIMMER_PERIOD = 96;
export const SHIMMER_WIDE = 3;
export const SHIMMER_LIFT = 4;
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

/** A number as a WGSL float literal, which the formulas' evaluator reads too. */
const float = (value: number): string => (Number.isInteger(value) ? `${value}.0` : String(value));

/**
 * Each motion's timing, written once: the WGSL that draws (`dyeMotionWgsl.ts`) embeds these expressions as they are,
 * and the tests evaluate the same text, so what they hold is what is drawn. They use only floats, + - * / %, the
 * comparisons, `floor`, `fract`, `round` (half to even), `cos`, `clamp`, `select` and `hash` (`dyeHash`, WGSL
 * `dye_hashf`), over the names each lists: `time` on the wrapped clock; a spark's `column`, `lane`, `seed` (the
 * column's and lane's), `lap`, `age` and the picture's `wide` and `high`; a bolt's `window`; the cloth's `light`.
 */
export const DYE_FORMULAS = {
  /** The bolt's window: each strikes or not. */
  strikeWindow: `floor(time / ${float(STRIKE_S)})`,
  /** The strike's frame at 12 a second within its window, below 0 before it or where the window does not strike. */
  strikeFrame:
    `select(-1.0, floor((time - window * ${float(STRIKE_S)} - hash(window * 16.0 + 1.0) * ${float(STRIKE_S - 0.4)})` +
    ` * 12.0), hash(window * 16.0) < ${float(STRIKE_SHARE)})`,
  /** How many steps the gold stands above (1) or below (to -4) its own. */
  sunShift: `round(2.5 * cos(time / ${float(SUN_S)} * 6.2831853) - 1.5)`,
  /** The smoke's drift, whole texels across and up. */
  shadowX: `floor(time * ${float(SHADOW_DRIFT[0])})`,
  shadowY: `floor(time * ${float(SHADOW_DRIFT[1])})`,
  /** A column's lane's own number, and whether it sparks at all (1) or rests (0). */
  sparkSeed: `column * 8.0 + lane * 2.0`,
  sparkOn: `select(0.0, 1.0, hash(seed + 2.0) < ${float(EMBER_SHARE)})`,
  /** Its loop, and its age through the loop: it lives while the age is under the life's share. */
  sparkLap: `time / ${float(EMBER_S)} + hash(seed + 1.0)`,
  sparkAge: `fract(lap)`,
  /** How far it has risen, and how far drifted out from the picture's middle, in whole texels. */
  sparkRise: `floor(age / ${float(EMBER_LIFE)} * ${float(EMBER_RISE)})`,
  sparkOut: `select(-1.0, 1.0, column * 2.0 >= wide) * floor(age / ${float(EMBER_LIFE)} * ${float(EMBER_DRIFT + 1)})`,
  /** The row it is born in: in the figure's upper three fifths below the pad, the loop counted whole over the wrap. */
  sparkOrigin:
    `${float(EMBER_PAD.top)} + floor((0.15 + 0.6 * hash(seed * 7919.0 + (floor(lap) % ${float(DYE_WRAP_S / EMBER_S)})` +
    ` * 31.0 + 5.0)) * (high - ${float(EMBER_PAD.top)}))`,
  /** Young (0), burning (1) or dying (2). */
  sparkStage: `select(select(2.0, 1.0, age / ${float(EMBER_LIFE)} < 0.65), 0.0, age / ${float(EMBER_LIFE)} < 0.3)`,
  /** Where the shimmer's band stands along its slant, whole texels. */
  shimmerAt: `floor(time * ${float(SHIMMER_SPEED)}) % ${float(SHIMMER_PERIOD)}`,
  /** The Lamplighters' cloth: the step of Lamplighter Gold's ramp a weave's light takes, its brightest gold. */
  clothStep: `floor(clamp((light - 0.88) / 0.14, 0.0, 1.0) * 15.0)`,
} as const;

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
