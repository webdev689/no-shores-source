// A long thin bar's fine frame with pointed ends, after a souls-like display's vitals: a picture drawn pixel for pixel
// and drawn at 1:1 in three parts, so it is never scaled. Each end comes to a point, its outline and stone line
// meeting at a brass tip; the trough runs into the point, and the fill stands between the points. Light falls from the
// top left, as on the kit's other frames, so the upper slopes and the top edge are lit and the lower ones shaded.
import { TONES } from './tones.ts';

/** The frame's colours: its stone lit and shaded, and its tip. */
export interface BarTone {
  readonly lit: string;
  readonly shade: string;
  readonly tip: string;
}

/** The frame's looks: plain stone, gone to blood for a warning, lit white for a flash, and brass for an opening. */
export const BAR_TONES = {
  stone: { lit: TONES.stoneLit, shade: TONES.stoneDim, tip: TONES.brassHi },
  brass: { lit: TONES.brassHi, shade: TONES.brassLo, tip: '#fff6d0' },
  blood: { lit: '#e0584a', shade: '#7a1d16', tip: '#ff8a76' },
  light: { lit: '#ffffff', shade: '#c9c4b6', tip: '#ffffff' },
} as const satisfies Record<string, BarTone>;

/** How far the display's corner pieces stand in from the view's side, top and foot, in CSS pixels at their own size. */
export const CORNER = { side: 28, top: 14, foot: 22 } as const;
/** The company's nameplates' top at the top left, CSS pixels, out of a fight on foot: the sea fight's plate ends
 *  over it. */
export const COMPANY_TOP = 96;

/** Each vital's height, frame and all, the gap between two, the healing charges' diamonds under them on foot, and
 *  the room kept under those for the buffs' row, at each step, in CSS pixels: the thin bars' sizes, the vitals' on
 *  foot and the ship's at sea. */
export const VITAL_SIZES = {
  base: { health: 12, stamina: 10, poise: 8, gap: 4, drinks: 12, buffs: 34 },
  wide: { health: 16, stamina: 14, poise: 10, gap: 5, drinks: 16, buffs: 46 },
} as const;

/** How many pixels the frame takes along the bar's top and foot: its outline and its stone line. */
export const BAR_EDGE = 2;
/** How many pixels a point's slope runs along the bar for each row it climbs: two, so each end is a slender point. */
const SLOPE = 2;
/** How far a bar `height` pixels tall (frame and all) reaches into each point. */
export const tipOf = (height: number): number => SLOPE * Math.ceil(height / 2);

/** The frame for a bar `height` pixels tall, row by row, each pixel its colour or null where clear: each point's
 *  `tipOf` columns, and one column between them that is stretched along the bar. */
export function barFrameCells(height: number, tone: BarTone): (string | null)[] {
  const tip = tipOf(height);
  const width = tip * 2 + 1;
  const cells: (string | null)[] = Array.from({ length: width * height }, () => null);
  const paint = (x: number, y: number, colour: string) => (cells[y * width + x] = colour);
  for (let y = 0; y < height; y++) {
    // Rows from the middle: 0 on the middle row (or the two of an even height), up to the top and foot.
    const fromMiddle = Math.abs(y - (height - 1) / 2) - (height % 2 === 0 ? 0.5 : 0);
    const slope = fromMiddle * SLOPE;
    const upper = y < height / 2;
    const stone = upper ? tone.lit : tone.shade;
    const edge = y === 0 || y === height - 1;
    for (let x = 0; x < width; x++) {
      const along = x < tip ? x : width - 1 - x;
      const middle = x === tip;
      // Along the bar the top and the foot are an outline over a stone line; the inside is the bar's own.
      if (middle) {
        if (edge) paint(x, y, TONES.outline);
        else if (y === 1 || y === height - 2) paint(x, y, stone);
        continue;
      }
      if (along < slope) continue;
      if (along < slope + SLOPE || edge) paint(x, y, TONES.outline);
      else if (along < slope + SLOPE * 2 || y === 1 || y === height - 2)
        paint(x, y, fromMiddle === 0 && along < SLOPE * 2 ? tone.tip : stone);
      else paint(x, y, TONES.groundTrack);
    }
  }
  return cells;
}

/** A healing charge's diamond `size` pixels across (an even number), row by row, each pixel its colour or null where
 *  clear, drawn as a bar's frame is: the outline outermost, then the stone line, lit on the upper half and shaded on
 *  the lower; inside, `inside` up to `rows` whole pixel rows from its foot and `above` over them. */
export function diamondCells(
  size: number,
  tone: BarTone,
  rows: number,
  inside: string,
  above: string,
): (string | null)[] {
  const half = size / 2;
  const cells: (string | null)[] = Array.from({ length: size * size }, () => null);
  for (let y = 0; y < size; y++) {
    const fromEdge = y < half ? y : size - 1 - y;
    const [left, right] = [half - 1 - fromEdge, half + fromEdge];
    const risen = size - BAR_EDGE - y <= rows;
    for (let x = left; x <= right; x++) {
      const inward = Math.min(x - left, right - x);
      cells[y * size + x] =
        inward === 0 ? TONES.outline : inward < BAR_EDGE ? (y < half ? tone.lit : tone.shade) : risen ? inside : above;
    }
  }
  return cells;
}
