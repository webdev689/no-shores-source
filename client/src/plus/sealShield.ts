// A title's seal drawn as Destiny 2's Triumphs draw one: a shield, flat across its top, its sides falling straight and
// then curving to a point at its foot, in a rim two cells wide lit at its top left and shaded at its bottom right, an
// inner bevel sunk inside the rim, and the seal's sign embossed on its ground in three tones. A seal earned stands in a
// gold rim on its own ground; one not yet earned in a gunmetal rim on grey. An earned one catches a glint: a band of
// light running across it now and then, still under reduced motion. Also the title band's ends, fading out in three
// dithered steps.
import { type Rgb, dark, dither, mix, rgb } from './emblemGround.ts';
import { Cell, signCells } from './emblemSign.ts';

/** The shield's cells across and down, and the cells its sign stands on, square. */
export const SHIELD = { width: 36, height: 44 } as const;
const SIGN = 24;
/** Where the sides start curving to the foot, in cells down. */
const SHOULDER = 24;

/** A rim's three tones (lit, body, shade), gold or gunmetal. */
const GOLD: readonly [Rgb, Rgb, Rgb] = [rgb('#fbe3a0'), rgb('#d9a440'), rgb('#7a4f16')];
const GUNMETAL: readonly [Rgb, Rgb, Rgb] = [rgb('#a9b0b8'), rgb('#646b74'), rgb('#2c3036')];
/** A ground not earned: grey, falling darker to the foot. */
const GREY: readonly [Rgb, Rgb] = [rgb('#3a3d43'), rgb('#1c1e22')];
/** The outline round the whole shield. */
const OUTLINE: Rgb = rgb('#08090b');

/** How many frames the glint takes to cross, and how many seconds pass between its crossings. */
export const GLINT_FRAMES = 8;
export const GLINT_EVERY_S = 4;
const GLINT_RATE = 16;

/** The glint's frame at `seconds`: 0 for none (most of the time, and always under reduced motion), else 1 to its
 *  frames as it crosses. */
export function glintFrame(seconds: number, still: boolean): number {
  if (still) return 0;
  const into = seconds % GLINT_EVERY_S;
  const frame = Math.floor(into * GLINT_RATE);
  return frame < GLINT_FRAMES ? frame + 1 : 0;
}

/** Half the shield's width at row `y`, in cells: whole down to its shoulder, then curving in to its point. */
function halfAt(y: number): number {
  const half = SHIELD.width / 2;
  if (y < SHOULDER) return half;
  const fall = (y - SHOULDER + 1) / (SHIELD.height - SHOULDER);
  return half * Math.max(0, 1 - fall * fall);
}

/** Whether the cell at `x`, `y` lies on the shield, its two top corners cut. */
export function onShield(x: number, y: number): boolean {
  if (x < 0 || y < 0 || y >= SHIELD.height) return false;
  if (y === 0 && (x === 0 || x === SHIELD.width - 1)) return false;
  const middle = SHIELD.width / 2;
  return Math.abs(x + 0.5 - middle) <= halfAt(y);
}

/** How many cells in from the shield's edge a cell lies (0 on its edge), up to 4. */
function depth(x: number, y: number): number {
  for (let step = 0; step < 4; step++)
    for (const [stepX, stepY] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
    ] as const)
      if (!onShield(x + stepX * (step + 1), y + stepY * (step + 1))) return step;
  return 4;
}

/** A seal's shield as RGBA pixels, `SHIELD` cells: its ground (top and foot colours), its sign, earned or not, at a
 *  glint frame (0 none). */
export function shieldPixels(
  ground: readonly string[],
  icon: string,
  earned: boolean,
  glint = 0,
): Uint8ClampedArray<ArrayBuffer> {
  const { width, height } = SHIELD;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const rim = earned ? GOLD : GUNMETAL;
  const [top, foot] = earned ? [rgb(ground[0] ?? '#202020'), rgb(ground[1] ?? ground[0] ?? '#101010')] : GREY;
  const sign = signCells(icon, SIGN);
  const [signX, signY] = [Math.floor((width - SIGN) / 2), 7];
  // The sign embossed in three tones of the rim's metal; unearned, in the gunmetal's, dim.
  const tones: Readonly<Record<number, Rgb>> = {
    [Cell.Ink]: rim[1],
    [Cell.Accent]: rim[0],
    [Cell.Line]: rim[2],
    [Cell.Glint]: mix(rim[0], [255, 255, 255], 0.5),
    [Cell.Outline]: dark(rim[2], 0.55),
    [Cell.Cast]: dark(top, 0.55),
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!onShield(x, y)) continue;
      const inward = depth(x, y);
      // The light falls from the top left: a cell whose edge faces up or left is lit, down or right shaded.
      const lit = !onShield(x - 1, y) || !onShield(x, y - 1) || !onShield(x - 1, y - 1);
      let colour: Rgb;
      if (inward === 0) colour = OUTLINE;
      else if (inward <= 2) {
        const outer = inward === 1;
        const faceUp = !onShield(x - inward, y) || !onShield(x, y - inward);
        const faceDown = !onShield(x + inward, y) || !onShield(x, y + inward);
        colour = outer && faceUp ? rim[0] : faceDown ? rim[2] : rim[1];
      } else if (inward === 3) {
        // The inner bevel, sunk: shaded along its top and left, lit along its bottom and right.
        const facesUp = !onShield(x - 3, y) || !onShield(x, y - 3);
        colour = facesUp ? dark(rim[2], 0.7) : mix(rim[1], top, 0.4);
      } else {
        const fall = y / height + (dither(x, y) - 0.5) * 0.12;
        colour = mix(top, foot, Math.min(1, Math.max(0, fall)));
        const cell = sign[(y - signY) * SIGN + x - signX];
        const inSign = x >= signX && x < signX + SIGN && y >= signY && y < signY + SIGN;
        const tone = inSign && cell !== undefined ? tones[cell] : undefined;
        if (tone) colour = earned ? tone : mix(tone, colour, 0.35);
      }
      if (lit && inward === 0) colour = OUTLINE;
      // The glint: a band three cells wide running down and to the right, crossing from the left as its frames go.
      if (glint > 0 && inward > 0) {
        const along = x + y * 0.5 - ((glint - 1) / (GLINT_FRAMES - 1)) * (width + height * 0.5) + 2;
        if (along >= 0 && along < 3) colour = mix(colour, [255, 250, 230], along < 1 || along >= 2 ? 0.35 : 0.6);
      }
      pixels.set([colour[0], colour[1], colour[2], 255], (y * width + x) * 4);
    }
  return pixels;
}

/** The title band's ground and its accent lines: the seal's ground lifted toward its accent, so pale words stand
 *  clear on it, and its lit accent. */
export function bandColours(
  ground: string,
  accent: string,
  lit: string,
): { readonly fill: string; readonly line: string } {
  const fill = mix(rgb(ground), rgb(accent), 0.28).map((part) => Math.round(part).toString(16).padStart(2, '0'));
  return { fill: `#${fill.join('')}`, line: lit };
}

/** A band's end, `width` by `height` pixels: its fill thinning to nothing in three dithered steps (three quarters, a
 *  half, a quarter), its accent lines along its top and bottom rows thinning with it; outward to the left, or mirrored
 *  for the right end. */
export function bandEndPixels(
  fill: Rgb,
  line: Rgb,
  width: number,
  height: number,
  right: boolean,
): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      // Steps counted from the band's middle outward: the step nearest the band the fullest.
      const out = right ? x : width - 1 - x;
      const step = Math.floor((out * 3) / width);
      const kept =
        step === 0 ? !(x % 2 === 1 && y % 2 === 1) : step === 1 ? (x + y) % 2 === 0 : x % 2 === 0 && y % 2 === 0;
      if (!kept) continue;
      const colour = y === 0 || y === height - 1 ? line : fill;
      pixels.set([colour[0], colour[1], colour[2], 255], (y * width + x) * 4);
    }
  return pixels;
}
