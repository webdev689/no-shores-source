// Fishing's words: the prompt's deeds and what a line lost says. A fish landed says nothing of its own: what it paid
// comes in the feed as any gather's does (`gains.ts`).
import type { Ending } from './fishAct.ts';

/** The prompt's deeds: Use held to cast, pressed at the bite, held to reel. */
export const CAST = 'Hold to cast';
export const STRIKE = 'Strike';
export const REEL = 'Reel';

/** What a line's end says, or nothing (a fish landed, or a line put away). */
export function endWords(ending: Ending): string | null {
  if (ending === 'missed' || ending === 'slow') return 'It got away';
  if (ending === 'slipped') return 'The hook slipped';
  return null;
}
