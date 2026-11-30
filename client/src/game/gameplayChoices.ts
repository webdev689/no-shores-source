// What Settings' Gameplay tab chooses, kept in this browser: whether the player's helm is drawn. Hidden, the figure
// is dressed without it on foot and on the character screen, and the room passes on the dress the page sends, so
// everyone sees the head bare; the helm is still worn, and its stats count.
import type { Outfit } from '../forge/outfit.ts';
import { keptChoice } from './graphicsChoices.ts';

export const HELMET = keptChoice('noshores.helmet', [
  { value: 'shown', words: 'Shown' },
  { value: 'hidden', words: 'Hidden' },
]);

/** Whether the helm is drawn. */
export const helmetShown = (): boolean => HELMET.get() === 'shown';

/** The outfit as the player shows it: its helm left out while Settings hides it. */
export function shownOutfit(outfit: Outfit, shown = helmetShown()): Outfit {
  if (shown || !outfit.armour.helm) return outfit;
  const armour = { ...outfit.armour };
  delete armour.helm;
  return { ...outfit, armour };
}
