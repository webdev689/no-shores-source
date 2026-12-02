// A soft dark backing for words that stand over the world on a phone (the place's name, a story lesson's prompt): dark
// glass strongest behind the words, fading out toward its open sides, so the words read on grass, sand and sky without
// a card's hard edge.
import type { Picture } from '../ui/node.ts';

/** How dark the backing stands behind the words, and how far in from an open side it reaches that, as a share. */
const DARK = 'rgba(8,9,12,0.6)';
const CLEAR = 'rgba(8,9,12,0)';
const FADE = 0.25;

/** The backing, fading out at its left, its right, or both (`open`): at the side away from the edge words stand
 *  against, or both for words in the middle. */
export function scrim(open: 'left' | 'right' | 'both'): Picture {
  return {
    key: `scrim ${open}`,
    source: {
      draw: (context, width, height) => {
        const fade = context.createLinearGradient(0, 0, width, 0);
        fade.addColorStop(0, open === 'right' ? DARK : CLEAR);
        fade.addColorStop(FADE, DARK);
        fade.addColorStop(1 - FADE, DARK);
        fade.addColorStop(1, open === 'left' ? DARK : CLEAR);
        context.fillStyle = fade;
        context.fillRect(0, 0, width, height);
      },
    },
  };
}
