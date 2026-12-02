// The phone's beta: a small brass BETA mark on the title's tap to start and in the menu's top line, and once, the first
// time the game plays as a phone, a note that the phone's game is in its first stages, closed by one tap and kept
// closed by the page. Phones only: tablets and computers play the game as it was.
import { PHONE } from '../player/phone.ts';
import { TONES } from '../plus/tones.ts';
import type { Interface } from '../ui/ui.ts';
import type { Node } from '../ui/node.ts';

/** Where the page keeps that the note was closed. */
const SEEN_KEY = 'noshores.phoneBeta';
/** The note's press, and its card's id. */
export const BETA_GOT_IT = 'phone-beta-got-it';
export const BETA_NOTE = 'phone-beta-note';

/** The note's height among the floats: over the HUD and its notices (`obtained.ts`, 900), under a pad's cursor
 *  (1000). */
const BETA_Z = 950;

/** The note's words. */
export const BETA_WORDS =
  'No Shores on phones is in beta. It is in its first stages, and it will change as we build it.';

/** Whether the note was closed, as the page keeps it; a page that keeps nothing shows it until closed. */
let seen: boolean | null = null;
const noteSeen = (): boolean => {
  if (seen === null)
    try {
      seen = localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      seen = false;
    }
  return seen;
};
const noteClosed = (): void => {
  seen = true;
  try {
    localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // A page that keeps nothing still keeps it closed until it closes.
  }
};

/** The BETA mark: brass letters in a brass hairline. */
export function betaMark(): Node {
  return {
    label: 'Beta',
    padding: [3, 6, 2, 7],
    outline: { width: 1, colour: TONES.brass },
    fill: 'rgba(8,9,12,0.62)',
    children: [{ text: { words: 'BETA', colour: TONES.brassHi, tracking: 2, wrap: false } }],
  };
}

/** The note over the whole view while the game plays as a phone and it has not been closed: the game dimmed under it
 *  and every finger its own until Got it is tapped. */
export function betaNoteNode(ui: Interface): Node | null {
  if (!PHONE.on || noteSeen()) return null;
  if (ui.clicked(BETA_GOT_IT)) {
    noteClosed();
    return null;
  }
  const { width, height } = ui.size;
  return {
    width,
    height,
    fill: 'rgba(5,7,10,0.72)',
    solid: true,
    modal: true,
    alignX: 'center',
    alignY: 'center',
    float: { to: 'screen', z: BETA_Z },
    children: [
      {
        id: BETA_NOTE,
        role: 'window',
        label: BETA_WORDS,
        direction: 'column',
        width: Math.min(320, width - 48),
        padding: 16,
        gap: 14,
        children: [
          betaMark(),
          { width: 'grow', children: [{ text: { words: BETA_WORDS, colour: '#efe8d6', wrap: true } }] },
          {
            width: 'grow',
            alignX: 'end',
            children: [
              {
                id: BETA_GOT_IT,
                press: true,
                role: 'button',
                label: 'Got it',
                minWidth: 88,
                minHeight: 44,
                padding: [6, 16],
                alignX: 'center',
                alignY: 'center',
                children: [{ text: { words: 'Got it', wrap: false } }],
              },
            ],
          },
        ],
      },
    ],
  };
}
