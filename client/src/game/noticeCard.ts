// A phone's one notice card: the toasts, the gains (XP, Aurem) and the finds are each told on it, so a player reads
// one kind of card wherever a notice stands. Dark glass edged by a brass hairline, its words left-aligned at the
// face's 11 px, the kind told by a small mark at its left: a coloured pip for a toast or a gain, the thing's picture
// for a find. Each comes in by fading and rising a little, still where motion is reduced.
import { TONES } from '../plus/tones.ts';
import type { Child, Node } from '../ui/node.ts';

/** The card's glass, its hairline, and the room inside it: top, right, bottom, left. */
export const CARD_GLASS = 'rgba(10,12,16,0.8)';
export const CARD_LINE = 'rgba(192,138,62,0.85)';
const CARD_PAD = [6, 10, 6, 8] as const;
/** A pip's side, and the gap between the mark and the words. */
const PIP = 6;
const MARK_GAP = 8;
/** How far a card rises as it comes, CSS px. */
const CARD_RISE = 6;

/** The pips' colours by the notice's kind: a toast the parchment's ink, a gain the XP's gold, a warning red. */
export const PIPS = { toast: TONES.ink, gain: 'rgb(243,239,44)', warn: '#e8968a' } as const;

/** A pip of `colour`, ringed in the outline so it reads on the glass. */
export const pipNode = (colour: string): Node => ({
  width: PIP,
  height: PIP,
  fill: colour,
  outline: { width: 1, colour: TONES.outline },
});

/** A card wearing `mark` at its left beside `words` (its lines, left-aligned), `come` of the way in (0 to 1), `most`
 *  wide at the most, by `id`. */
export function noticeCard(id: string, mark: Child, words: readonly Child[], come: number, most: number): Node {
  return {
    id,
    direction: 'row',
    alignY: 'center',
    gap: MARK_GAP,
    maxWidth: most,
    padding: [...CARD_PAD],
    fill: CARD_GLASS,
    outline: { width: 1, colour: CARD_LINE },
    through: true,
    opacity: come,
    offset: [0, Math.round((1 - come) * CARD_RISE)],
    children: [mark, { direction: 'column', gap: 2, width: 'grow', children: [...words] }],
  };
}

/** A card's line of `words` in `colour`, wrapped to the card, left-aligned, haloed as every word over the world. */
export const cardWords = (words: string, colour: string = TONES.ink): Node => ({
  text: { words, size: 1, colour, align: 'start', edge: 'halo' },
});
