import catalogue from '../../../content/gear/emblems.json' with { type: 'json' };
import { type Rgb, banded, dark, dither, luminance, mix, rgb, scened, textured } from './emblemGround.ts';
import { EMBER_FRAMES, EMBER_RATE, embers, signCells, signColour } from './emblemSign.ts';

/**
 * Emblems drawn as Destiny draws them, in the game's pixels: a square sign and the nameplate it heads, whose left
 * square is the sign's own ground, so the two join without a seam. Each is drawn at two sizes from the same art: the
 * small, 24 cells high (a sign 24 square, a nameplate 120 by 24), for small places, and the fine, 48 high (a sign 48
 * square, a nameplate 240 by 48), for 48 px and up, each shown only at whole multiples of its cells. Each is drawn
 * from its emblem's colours, its texture, its scene and its icon (`emblemGround.ts`, `emblemSign.ts`), never from a
 * picture.
 */

/** An emblem as the catalogue holds it, with its art. */
export interface Emblem {
  readonly id: string;
  readonly name: string;
  readonly rarity: string;
  readonly words: string;
  readonly source: { readonly kind: string; readonly level?: number; readonly aurem?: number };
  readonly art: {
    readonly ground: readonly string[];
    readonly ink: string;
    readonly accent: string;
    readonly texture: string;
    readonly icon: string;
    readonly scene?: string;
    readonly motion?: string;
  };
}

/** Every emblem, numbered by its place, as the gear message numbers them. */
export const EMBLEMS: readonly Emblem[] = catalogue.emblems;

/** An emblem by its number or id; the first, the starting one, for none. */
export function emblemOf(which: number | string | null | undefined): Emblem {
  const found = typeof which === 'number' ? EMBLEMS[which] : EMBLEMS.find((each) => each.id === which);
  return found ?? (EMBLEMS[0] as Emblem);
}

/** The small drawing's sign square and nameplate length, in cells; and a band's, a nameplate run on behind a long
 *  row. The fine drawing has twice the cells of each. */
export const SIGN_CELLS = 24;
export const FINE_CELLS = 48;
export const PLATE_CELLS = 120;
export const BAND_CELLS = 320;

/** How an emblem is drawn: its sign alone; its nameplate, framed all round; a band, the nameplate run on unframed at
 *  its end, behind a row of any length, which the colour it ends in fills on past it; or a banner, as Destiny 2 heads
 *  its character screen, the texture carried the whole way and framed all round at the length asked for. */
export type Shape = 'sign' | 'plate' | 'band' | 'banner';
const WIDTHS: Readonly<Record<Shape, number>> = {
  sign: SIGN_CELLS,
  plate: PLATE_CELLS,
  band: BAND_CELLS,
  banner: PLATE_CELLS,
};

/** The most a cell behind an emblem's words may be lit: the game's light words over it then read at 4.5 to 1. */
export const WORDS_LUMINANCE = 0.15;

/** Whether an emblem moves, and the frame it shows at `seconds`: the still one where it does not, or motion is
 *  reduced. */
export const moves = (emblem: Emblem): boolean => emblem.art.motion === 'embers';
export function emblemFrame(emblem: Emblem, seconds: number, still = false): number {
  return moves(emblem) && !still ? Math.floor(seconds * EMBER_RATE) % EMBER_FRAMES : 0;
}
export { EMBER_FRAMES };

/** An emblem's cells as colours, four numbers each (red, green, blue, opaque), in its shape: `cells` long in the small
 *  drawing's cells, at `size` cells high (24 or 48), and for one that moves, at `frame` of its loop. */
export function emblemPixels(
  emblem: Emblem,
  shape: Shape,
  cells = WIDTHS[shape],
  size: 24 | 48 = 24,
  frame = 0,
): Uint8ClampedArray<ArrayBuffer> {
  if (!moves(emblem)) return stillPixels(emblem, shape, cells, size);
  // A moving one's still drawing is made once, and each frame lays its embers over a copy of it.
  const key = `${emblem.id} ${shape} ${cells} ${size}`;
  if (held?.key !== key) held = { key, pixels: stillPixels(emblem, shape, cells, size) };
  const pixels = held.pixels.slice();
  const [width, edge] = [Math.max(SIGN_CELLS, Math.round(cells)) * (size / SIGN_CELLS), size / SIGN_CELLS];
  for (const [place, colour] of embers(frame, width, size)) {
    const [x, y] = [place % width, Math.floor(place / width)];
    // The embers pass behind the frame.
    if (y < edge || y >= size - edge || x < edge || (shape !== 'band' && x >= width - edge)) continue;
    pixels.set([...colour, 255], place * 4);
  }
  return pixels;
}

/** The last still drawing a moving emblem's frames were laid over. */
let held: { readonly key: string; readonly pixels: Uint8ClampedArray<ArrayBuffer> } | null = null;

/** An emblem drawn still, as `emblemPixels` draws it. */
function stillPixels(emblem: Emblem, shape: Shape, cells: number, size: 24 | 48): Uint8ClampedArray<ArrayBuffer> {
  const { ground, ink, accent, texture, icon, scene } = emblem.art;
  const unit = size / SIGN_CELLS;
  const [top, foot] = [rgb(ground[0] ?? '#000000'), rgb(ground[1] ?? ground[0] ?? '#000000')];
  const [inked, lit] = [rgb(ink), rgb(accent)];
  const width = Math.max(SIGN_CELLS, Math.round(cells)) * unit;
  const sign = signCells(icon, size);
  const reach = shape === 'banner' ? width - size : PLATE_CELLS * unit - size;
  // A scene stands at a plate's or banner's end, never behind a band's rows or in a sign.
  const staged = shape === 'plate' || shape === 'banner' ? (scene ?? '') : '';
  const sceneAt = width - Math.min(width - size * 2, size * 2.6);
  const pixels = new Uint8ClampedArray(width * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < width; x++) {
      const inSign = x < size;
      // The ground falls through its bands, and past the sign darkens toward the end in dithered steps.
      const along = inSign ? 0 : Math.min(1, (x - size) / reach);
      let colour = dark(banded(top, foot, x, y, size), 1 - Math.floor(along * 6 + dither(x, y)) * 0.05);
      // A banner keeps its texture the whole way; a nameplate's fades toward its end.
      const strength = inSign ? 0.24 : shape === 'banner' ? 0.22 * (1 - along * 0.4) : 0.22 * (1 - along * 0.8);
      const mark = textured(texture, x, y, unit, size);
      if (mark > 0) colour = mix(colour, lit, mark * strength);
      else if (mark < 0) colour = dark(colour, 1 + mark * 0.28);
      // Dark enough everywhere behind the words that light words over it read, the sign's ground as well, so the
      // two join without a seam.
      while (luminance(colour) > WORDS_LUMINANCE) colour = dark(colour, 0.92);
      if (inSign) {
        // A soft light behind the icon, in three dithered steps.
        const reachOut = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
        const glow = Math.max(0, 1 - reachOut);
        if (glow > 0) colour = mix(colour, lit, Math.round(glow * 3) * 0.05);
        colour = signColour(sign, size, x, y, { ink: inked, accent: lit, foot }, colour) ?? colour;
      } else if (staged && x >= sceneAt && dither(x, y) < (x - sceneAt) / (size * 1.5)) {
        // The scene comes in through a dithered edge rather than a cut.
        const seen = scened(staged, x - sceneAt, y, unit, width - sceneAt, size);
        if (seen === 'shade') colour = dark(mix(colour, foot, 0.6), 0.55);
        else if (seen === 'water') colour = dark(colour, 0.82);
        else if (seen === 'glint') colour = mix(colour, lit, 0.3);
        else if (seen === 'disc') colour = mix(colour, inked, 0.3);
        while (luminance(colour) > WORDS_LUMINANCE) colour = dark(colour, 0.92);
      }
      colour = framed(colour, x, y, width, size, shape, lit, foot);
      pixels.set([...colour, 255], (y * width + x) * 4);
    }
  return pixels;
}

/** The frame round an emblem, a small cell wide and a second finer one inside it in the fine drawing: lit along its
 *  top and left as Enhanced Plus's stone is, shaded along its foot and right; a band has none at its open end. */
function framed(
  colour: Rgb,
  x: number,
  y: number,
  width: number,
  size: number,
  shape: Shape,
  lit: Rgb,
  foot: Rgb,
): Rgb {
  const right = shape === 'band' ? Number.POSITIVE_INFINITY : width - 1;
  if (y === 0) return mix(colour, lit, 0.4);
  if (y === size - 1 || x === right) return dark(foot, 0.55);
  if (x === 0) return mix(colour, lit, 0.22);
  if (size < FINE_CELLS) return colour;
  if (y === 1 || x === 1) return mix(colour, lit, 0.12);
  if (y === size - 2 || x === right - 1) return dark(colour, 0.7);
  return colour;
}

/** The colour a band ends in at its drawing's size, which a row longer than it is filled with. */
export function plateEnd(emblem: Emblem, size: 24 | 48 = 24): string {
  const width = BAND_CELLS * (size / SIGN_CELLS);
  const pixels = emblemPixels(emblem, 'band', BAND_CELLS, size);
  const end = (size / 2) * width * 4 + (width - 1) * 4;
  return `rgb(${pixels[end] ?? 0},${pixels[end + 1] ?? 0},${pixels[end + 2] ?? 0})`;
}

export type { Rgb };
