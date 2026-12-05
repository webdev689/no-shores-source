// A word's tip (`Span.tip`): which tipped words of a laid text stand under a point, and the small card that says
// their tip under them while the pointer is on them, as a game's keyword shows what it means.
import { hitAt } from './hit.ts';
import { sidesOf } from './layout.ts';
import type { Laid, Node } from './node.ts';
import type { Box } from './quads.ts';
import { type Face, layLine, lineHeight } from './text.ts';

/** A tip to show: its words, and the box of the words that carry it, in the interface's pixels. */
export interface Tip {
  readonly words: string;
  readonly box: Box;
}

/** The tip of the words under `x`, `y` in what `laid` holds, placed as `drawLaid` places them; null where the
 *  topmost thing there that takes the pointer is no tipped words. */
export function tipAt(laid: readonly Laid[], face: Face, x: number, y: number): Tip | null {
  const hit = hitAt(laid, x, y);
  const text = hit?.node.text;
  if (!hit || !text || !hit.lines.some((line) => line.some((span) => span.tip))) return null;
  const [top, right, , left] = sidesOf(hit.node.padding);
  const size = text.size ?? 1;
  const tall = text.leading ?? lineHeight(size);
  const index = Math.floor((y - hit.box.y - top) / tall);
  const line = hit.lines[index];
  if (!line) return null;
  const widthOf = (words: string) => layLine(face, words, size, text.tracking).width;
  const free = hit.box.width - left - right - widthOf(line.map((span) => span.words).join(''));
  const align = text.align ?? 'start';
  const origin = hit.box.x + left + (align === 'center' ? Math.floor(free / 2) : align === 'end' ? free : 0);
  let [from, before] = [origin, ''];
  for (const span of line) {
    // Each edge measured from the line's start, so it falls where the drawn glyphs put it.
    before += span.words;
    const end = origin + widthOf(before);
    if (span.tip && x >= from && x < end)
      return { words: span.tip, box: { x: from, y: hit.box.y + top + index * tall, width: end - from, height: tall } };
    from = end;
  }
  return null;
}

/** How wide a tip's card stands at most, and how far under its words. */
const TIP = { most: 240, gap: 4 } as const;

/** The tip's card under the words that carry it, kept on the screen and over everything, the pointer passing through
 *  it, so the words under it stay pointed at. */
export function tipNode(tip: Tip | null): Node | null {
  if (!tip) return null;
  const { x, y, height } = tip.box;
  return {
    id: 'word-tip',
    role: 'panel',
    padding: [6, 8],
    maxWidth: TIP.most,
    through: true,
    float: { to: 'screen', x, y: y + height + TIP.gap, z: 60, kept: true },
    children: [{ maxWidth: TIP.most - 16, text: { words: tip.words, size: 1 } }],
  };
}
