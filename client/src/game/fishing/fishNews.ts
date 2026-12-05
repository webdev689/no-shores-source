// How a fish landed reaches the player: the obtained notice, its own picture in the ring, its size beneath and its
// record said (`FootFishing.heard` brings it; a weapon brought up is told as a line lost is).
import type { SeenAngler } from '../../network/anglerMessages.ts';
import type { Notice } from '../obtained.ts';
import { fishSvg } from './fishGlyph.ts';
import { caughtWords, sizeWords } from './fishWords.ts';

/** The notice a fish landed brings: its name ("Trophy" before a trophy's), its size, and "Your biggest yet." for the
 *  biggest of its kind. */
export function caughtNotice(kind: number, seen: Pick<SeenAngler, 'sizeCm' | 'trophy' | 'record'>): Notice {
  const size = sizeWords(seen.sizeCm);
  return {
    title: caughtWords(kind, seen.trophy),
    line: seen.record ? `${size}. Your biggest yet.` : size,
    icon: { key: `fish:${kind}`, svg: fishSvg(kind) },
  };
}
