// The player's replies in a talk, listed under the speaker's line in the dialogue box, as The Witcher 3's and Skyrim's
// are: each a row of the box, its number dim at its left (none on a phone), the one chosen lit in brass with a brass
// mark at its edge, and one already asked shown faded. Replies are the player's choices, never lines, so none is
// voiced (`talk.ts`).
import { TONES } from '../plus/tones.ts';
import type { Node } from '../ui/node.ts';
import { colourOf } from '../ui/quads.ts';

/** A reply as the box lists it: its words, and whether the player has asked it already in this talk. */
export interface Reply {
  readonly say: string;
  readonly asked: boolean;
}

/** The id each reply's row is pressed and hovered by. */
export const replyId = (index: number): string => `reply-${index}`;

/** What a key does among `count` replies: moves the choice up or down, picks one by its number, or nothing. */
export function replyKey(key: string, count: number): { readonly move: -1 | 1 } | { readonly pick: number } | null {
  if (key === 'arrowup' || key === 'w') return { move: -1 };
  if (key === 'arrowdown' || key === 's') return { move: 1 };
  const number = /^[1-4]$/.test(key) ? Number(key) - 1 : -1;
  return number >= 0 && number < count ? { pick: number } : null;
}

/** The column a reply's number stands in. */
const NUMBER_WIDTH_PX = 16;

/** The chosen row's mark: a brass bar two pixels wide down its left edge. */
const MARK: Node['draw'] = (ui, box, scale, clip, fade) => {
  const [red, green, blue, alpha] = colourOf(TONES.brass);
  ui.quads.add({ x: box.x, y: box.y, width: 2 * scale, height: box.height }, [red, green, blue, alpha * fade], clip);
};

/** The replies under the speaker's words, `focus` the one chosen: rows the pointer presses, over a rule; `numbered`
 *  where a key picks one by its number (not on a phone, which has no such keys). */
export function repliesNode(replies: readonly Reply[], focus: number, numbered = true): Node {
  return {
    width: 'grow',
    direction: 'column',
    padding: [0, 0, 8, 0],
    children: [
      { width: 'grow', height: 1, fill: TONES.outline },
      ...replies.map((reply, index): Node => {
        const chosen = index === focus;
        return {
          id: replyId(index),
          press: true,
          label: reply.say,
          width: 'grow',
          gap: 12,
          padding: [4, 22, 4, 22],
          alignY: 'center',
          opacity: reply.asked && !chosen ? 0.5 : 1,
          ...(chosen ? { fill: 'rgba(255,255,255,0.05)', draw: MARK } : {}),
          children: [
            numbered && {
              // As wide as the widest number, so every reply's words start in one column.
              width: NUMBER_WIDTH_PX,
              text: {
                words: `${index + 1}`,
                size: 2,
                leading: 33,
                colour: TONES.stoneLit,
                edge: 'shadow',
                edgeColour: TONES.outline,
              },
            },
            {
              width: 'grow',
              text: {
                words: reply.say,
                size: 2,
                leading: 33,
                colour: chosen ? TONES.brassHi : TONES.word,
                edge: 'shadow',
                edgeColour: TONES.outline,
              },
            },
          ],
        };
      }),
    ],
  };
}

/** What a screen reader hears as the replies are listed: each by its number where `numbered`, and whether it was
 *  asked. */
export const repliesHeard = (replies: readonly Reply[], numbered = true): string =>
  `Replies: ${replies.map((reply, index) => `${numbered ? `${index + 1}, ` : ''}${reply.say}${reply.asked ? ' (asked)' : ''}`).join('. ')}.`;
