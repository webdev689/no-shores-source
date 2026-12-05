// How a quest step's figures look: a roster type's own look, as its foes are dressed. A figure's look on the wire is
// its roster type's number past 100.
import { foeDress } from '../../player/foeDress.ts';
import type { Dress } from '../../player/dressing.ts';
import type { FoeType } from '../../rules/roster.ts';

/** A figure as it is drawn: its dress, and how many times life size. */
export interface Face {
  readonly dress: Dress;
  readonly scale?: number;
}

/** A roster type's look on the wire is its number past this. */
export const ROSTER_LOOKS = 100;

/** How a figure of look `look` is drawn, by `roster`'s types; none for a look the roster does not hold. */
export function faceOf(look: number, roster: readonly FoeType[]): Face | null {
  const type = look > ROSTER_LOOKS ? roster.find((each) => each.type === look - ROSTER_LOOKS) : undefined;
  const dress = type ? foeDress(type) : null;
  return dress ? { dress } : null;
}
