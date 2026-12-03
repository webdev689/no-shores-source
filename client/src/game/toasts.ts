// The HUD's toasts, drawn by the game: DFO's messages and the story's word to the player, each a chip over the middle
// of the view above the dialogue box's top, the newest last. A toast still said keeps the moment it came, so only a
// new one rises in.
import { TONES } from '../plus/tones.ts';
import { cubicBezier } from '../ui/ease.ts';
import type { Box } from '../ui/quads.ts';
import { paint } from '../ui/paint.ts';
import { lineHeight, widthOf, wrapped } from '../ui/text.ts';
import type { UiRenderer } from '../ui/uiRenderer.ts';
import type { Face } from '../ui/text.ts';
import type { Node } from '../ui/node.ts';
import { cardWords, noticeCard, PIPS, pipNode } from './noticeCard.ts';

/** The most toasts that stand at once, the newest kept. */
export const MOST_TOASTS = 3;
/** The words' size: 22 px. */
const SIZE = 2;
/** CSS pixels: the words' room inside the bevel, the bevel, the gap between toasts, and the column's foot above the
 *  view's. */
const PAD = { across: 14, down: 4 };
const BORDER = 2;
const GAP = 4;
const FOOT = 268;
/** How long a toast takes to rise in, seconds, and how far it rises, CSS pixels. */
const RISE_S = 0.2;
const RISE = 6;

/** A toast said, and when it came, seconds. */
export interface Toast {
  readonly text: string;
  readonly since: number;
}

/** The toasts said `now`, the newest `MOST_TOASTS`: one already shown keeps its moment; a new one comes at `clock`. */
export function keptToasts(shown: readonly Toast[], now: readonly string[], clock: number): Toast[] {
  return now.slice(-MOST_TOASTS).map((text) => shown.find((toast) => toast.text === text) ?? { text, since: clock });
}

/** A toast as laid: its chip's box and its lines' tops, in CSS pixels, and how far in it has come, 0 to 1. */
export interface LaidToast {
  readonly box: Box;
  readonly lines: readonly { readonly words: string; readonly x: number; readonly y: number }[];
  readonly come: number;
  /** Its words' size: 22 px, a phone's 11 held upright. */
  readonly size: number;
}

/** Lays `toasts` in a view `width` by `height` CSS pixels at `clock`: a column centred, its foot `FOOT` above the
 *  view's; or as `place` says (a phone's, `toastsOf`): its top and its floor, its middle across, its widest and its
 *  words' size. Still when motion is reduced. */
export function layToasts(
  face: Face,
  toasts: readonly Toast[],
  view: { readonly width: number; readonly height: number },
  clock: number,
  still: boolean,
  place: {
    readonly top?: number;
    readonly middle: number;
    readonly most: number;
    readonly size?: number;
    readonly floor?: number;
  } | null = null,
): LaidToast[] {
  const most = place?.most ?? view.width - 56;
  const size = place?.size ?? SIZE;
  const inset = 2 * (PAD.across + BORDER);
  const tall = lineHeight(size);
  const shaped = toasts.map((toast) => {
    const lines = wrapped(face, toast.text, size, Math.max(1, most - inset));
    const widths = lines.map((line) => widthOf(face, line, size));
    // A toast that wraps takes the column's whole width, as a browser's does.
    const width = lines.length > 1 ? most : Math.min(most, Math.max(...widths) + inset);
    return { toast, lines, widths, width, height: lines.length * tall + 2 * (PAD.down + BORDER) };
  });
  const column = shaped.reduce((sum, each) => sum + each.height, 0) + GAP * (shaped.length - 1);
  let top = place?.top ?? view.height - FOOT - column;
  // A column too tall for its room rises from its floor rather than run past it.
  if (place?.floor !== undefined) top = Math.min(top, place.floor - column);
  return shaped.map(({ toast, lines, widths, width, height }) => {
    const x = Math.round((place?.middle ?? view.width / 2) - width / 2);
    const share = still ? 1 : Math.min(1, Math.max(0, (clock - toast.since) / RISE_S));
    const come = cubicBezier(0.16, 1, 0.3, 1, share);
    const box = { x, y: top, width, height };
    const laid = lines.map((words, index) => ({
      words,
      x: x + Math.round((width - (widths[index] ?? 0)) / 2),
      y: top + BORDER + PAD.down + index * tall,
    }));
    top += height + GAP;
    return { box, lines: laid, come, size };
  });
}

/** Draws `laid` with `ui` at `scale` device pixels a CSS pixel: each a chip, fading and rising in as it comes. */
export function drawToasts(ui: UiRenderer, laid: readonly LaidToast[], scale: number): void {
  for (const { box, lines, come, size } of laid) {
    const risen = Math.round((1 - come) * RISE);
    const placed = (left: number, top: number) => ({ x: left * scale, y: (top + risen) * scale });
    const device = { ...placed(box.x, box.y), width: box.width * scale, height: box.height * scale };
    const tiles = ui.tileTexels.bind(ui);
    paint(ui.quads, tiles, 'chip', { box: device, scale, fade: come });
    for (const line of lines) {
      const where = { ...placed(line.x, line.y), size, scale };
      ui.text(line.words, where, { colour: TONES.ink, shadow: { colour: TONES.outline, step: 1 }, fade: come });
    }
  }
}

/** A phone's toasts at `clock`, each on the notices' one card (`noticeCard`), a toast's pip at its left, in a column
 *  from `place`'s top (`toastsOf`) to its floor, their left edges on the column's; none with none said. Still when
 *  motion is reduced. */
export function toastCards(
  toasts: readonly Toast[],
  place: { readonly top: number; readonly floor: number; readonly middle: number; readonly most: number },
  clock: number,
  still: boolean,
): Node | null {
  if (toasts.length === 0) return null;
  const come = (toast: Toast) =>
    still ? 1 : cubicBezier(0.16, 1, 0.3, 1, Math.min(1, Math.max(0, (clock - toast.since) / RISE_S)));
  return {
    id: 'hud:toasts',
    direction: 'column',
    alignX: 'start',
    gap: 8,
    width: Math.max(0, Math.floor(place.most)),
    maxHeight: Math.max(0, place.floor - place.top),
    clip: true,
    through: true,
    float: { to: 'screen', x: Math.round(place.middle - place.most / 2), y: place.top },
    children: toasts.map((toast, index) =>
      noticeCard(`hud:toast:${index}`, pipNode(PIPS.toast), [cardWords(toast.text)], come(toast), place.most),
    ),
  };
}
