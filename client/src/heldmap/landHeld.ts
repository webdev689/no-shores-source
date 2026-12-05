// What the held map does on land past what it does at sea: the keepers' coins it rings.
import type { Rect, View } from './heldMapLaw.ts';
import { GLYPH_HALF } from './landGlyphs.ts';
import type { LandSheet } from './landSheet.ts';

/** The lit keepers' coins on the land's sheet, `lit` saying which, as `view` rings them: each one's middle and radius,
 *  screen pixels, the map's ink at `ink` (device pixels, `dpr` a CSS pixel, its letters at `scale`); none at sea. */
export function litCoins(
  land: LandSheet | null,
  [view, ink]: readonly [View, Rect],
  [scale, dpr]: readonly [number, number],
  lit: ((glyph: string) => boolean) | undefined,
): Float32Array {
  const coins = land && lit ? land.marks.filter((mark) => lit(mark.glyph)) : [];
  const radius = GLYPH_HALF * scale * dpr;
  return new Float32Array(
    coins.flatMap(({ at }) => [
      ink.x + (at[0] - view.left) * view.scale * dpr,
      ink.y + (at[1] - view.top) * view.scale * dpr,
      radius,
    ]),
  );
}
