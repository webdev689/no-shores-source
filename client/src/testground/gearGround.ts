import { type Marked, OVER_HEAD_M } from '../combat/marksOver.ts';
import { crystalStill } from '../combat/vestigeCrystal.ts';
import { BODY_HEIGHT } from '../player/crosshair.ts';

/** How near the stall a player stands for its asks, as the room has it. */
export const STALL_REACH = 4;

type Point = { readonly x: number; readonly y: number };

/** What wears a mark over it on the course's flat ground, as in the game (game/overheadMarks.ts): the stall, as over a
 *  keeper's crown, a Vestige's crystal, as Vestiges are opened there. The life skills' nodes wear none, as the game's
 *  do not (`courseShown.ts` draws them); the drops lying for the player hover, a Vestige as its crystal
 *  (`combat/drops.ts`). */
export function gearMarked(stall: Point): Marked[] {
  return [{ picture: crystalStill(0, false), at: [stall.x, stall.y, BODY_HEIGHT + OVER_HEAD_M] }];
}
