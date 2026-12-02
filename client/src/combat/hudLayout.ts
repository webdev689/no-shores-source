// Where the fight's display lays its corner pieces, from the size of the view it stands over: the vitals at the top
// left, left of the compass, and the Arts and the weapons at the bottom left. A view too narrow to hold the vitals
// beside the compass (the Test Ground's, between its panels) stands the compass's column under them instead, so the
// two never meet. A view 1500 by 900 or larger takes every piece a step larger; one past 1440p stands them, and the
// compass's column with the boss bar and the target's plate, at twice their first size, as the rest doubles there.
import { COMPASS } from '../plus/compass.ts';
import { CORNER, tipOf, VITAL_SIZES } from '../plus/barFrame.ts';
import { PHONE } from '../player/phone.ts';
import { GAP, PHONE_EDGE, TOP_BUTTON, TOP_MOST_WIDTH, TOP_ROW_WIDTH, unitOf } from '../player/phoneLayout.ts';

/** The least view that takes the larger step, and the least that doubles the first. */
export const WIDE = { width: 1500, height: 900 } as const;
export const DOUBLE = { width: 2400, height: 1300 } as const;

/** A bar's length: this share of the view's width, never under `least` nor over `most`, and kept `clear` of the
 *  compass. */
export const VITAL_LENGTH = { share: 0.26, least: 150, most: 600, clear: 16 } as const;

/** The Arts' and the weapons' row at each step: how many CSS pixels a cell of the Anima's diamond and of a Tenet's
 *  ring takes, and the gap between two. */
export const ARMS_SIZES = {
  base: { cell: 2, gap: 8 },
  wide: { cell: 3, gap: 12 },
} as const;
/** The Anima's diamond and a Tenet's ring, in cells. */
export const DIAMOND_CELLS = 34;
export const RING_CELLS = 22;

/** The display's layout for a view: whether it takes the larger step, how many times its first size it is zoomed
 *  (2 past 1440p), the bars' length at that zoom, and whether the compass's column stands under the vitals (and how far
 *  down, in the view's own pixels) rather than beside them. */
export interface HudLayout {
  readonly wide: boolean;
  readonly zoom: number;
  readonly length: number;
  readonly stacked: boolean;
  readonly compassTop: number;
}

/** The room the compass's column (the compass, the banner, the boss bar, the target's plate) takes its shares of, in a
 *  view `width` by `height`: the view's width, but on a phone held sideways 60% of it, so the column stands between
 *  the vitals and the top's buttons. */
export function columnRoom(width: number, height: number): number {
  if (!(PHONE.on && width > height)) return width;
  // Where the buttons are scaled past the column's own pixels they reach down past the compass's row: the whole
  // column then keeps as clear of them as the compass does.
  return Math.round(Math.min(width * 0.6, phoneUnit(width) > 1 ? topsClear(width) : width));
}

/** On a phone held sideways, the room between the top's buttons, all of them, and as far from the left edge, in a
 *  view `width` wide: the compass, level with them, never meets them. */
const topsClear = (width: number): number => width - 2 * (phoneSide() + TOP_MOST_WIDTH + GAP) * phoneUnit(width);

/** How many of a view's pixels, `width` of them across, a phone's buttons take to a CSS pixel (`unitOf`). */
const phoneUnit = (width: number): number => unitOf(PHONE.width > 0 ? width / PHONE.width : 1);

/** The compass's width in a view `width` wide, its column zoomed `zoom` times, in the view's own pixels. */
export const compassWidth = (width: number, zoom = 1, height = 0): number =>
  Math.min(
    COMPASS.width * zoom,
    COMPASS.share * columnRoom(width, height),
    PHONE.on && width > height ? topsClear(width) : Infinity,
  );

/** How far down the vitals reach, the healing charges and the buffs' row under them, at a step, at their own size; on a
 *  phone from under the safe area's top (`vitalsTop`). */
export function vitalsDepth(wide: boolean): number {
  const sizes = wide ? VITAL_SIZES.wide : VITAL_SIZES.base;
  return vitalsTop() + sizes.health + sizes.grace + sizes.drinks + sizes.gap * 3 + sizes.buffs;
}

/** Where the vitals' top stands, at their own size: on a phone under the safe area's top (`PHONE.safe`). */
export const vitalsTop = (): number => CORNER.top + (PHONE.on ? PHONE.safe.top : 0);

/** How far in from either side the safe area stands on a phone (`PHONE.safe`, its larger side); 0 elsewhere. */
export const safeSide = (): number => (PHONE.on ? Math.max(PHONE.safe.left, PHONE.safe.right) : 0);

/** How far in from the left edge a phone's vitals stand, past the safe area's side. */
export const phoneSide = (): number => PHONE_EDGE + safeSide();

/** The layout for a view `width` by `height` CSS pixels. */
export function hudLayout(width: number, height: number): HudLayout {
  // A phone held upright stands the vitals left of the top's buttons' row, and the compass's column under them.
  // Its buttons are scaled where the interface's pixel is smaller than the page's, the vitals and the compass not.
  if (PHONE.on && height >= width) {
    const unit = phoneUnit(width);
    const side = phoneSide() - PHONE_EDGE;
    const length = Math.round(width - (TOP_ROW_WIDTH + PHONE_EDGE + side) * unit - 2 * PHONE_EDGE - side - 2 * GAP);
    const compassTop = Math.max(vitalsDepth(false), (PHONE_EDGE + TOP_BUTTON + GAP + PHONE.safe.top) * unit);
    return { wide: false, zoom: 1, length, stacked: true, compassTop };
  }
  const zoom = width >= DOUBLE.width && height >= DOUBLE.height ? 2 : 1;
  const wide = zoom === 1 && width >= WIDE.width && height >= WIDE.height;
  const { share, least, most, clear } = VITAL_LENGTH;
  // What stands beside the compass is measured in the view's pixels, the compass at its zoom, then laid at the zoom.
  const beside = (width - compassWidth(width, zoom, height)) / 2 - (CORNER.side + clear) * zoom;
  const wanted = width * share;
  if (beside >= least * zoom) {
    const length = Math.round(Math.min(wanted, beside, most * zoom) / zoom);
    return { wide, zoom, length, stacked: false, compassTop: COMPASS.top * zoom };
  }
  const length = Math.round(Math.min(Math.max(least, width / 2), width - CORNER.side * 2, most) / zoom);
  return { wide, zoom, length, stacked: true, compassTop: vitalsDepth(wide) * zoom };
}

/** A bar's length for a vital whose most is `most`, beside health's `healthMost` at `length`: as a souls-like
 *  display draws them, a bar is as long as what it holds, never shorter than its two points. */
export function barLength(length: number, most: number, healthMost: number, height: number): number {
  const share = healthMost > 0 ? Math.min(1, most / healthMost) : 1;
  return Math.max(tipOf(height) * 2 + 8, Math.round(length * share));
}
