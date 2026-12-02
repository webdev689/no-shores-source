// A phone's buzz under the player's thumbs, where the browser can (`navigator.vibrate`, asked of the page from the
// game's worker): a short pulse as the player's blow lands, a parry, a perfect dodge, being struck, Grace felled and a
// drawn button pressed, each its own pattern and none past about 60 ms; a fall's longer, as the player falls. Only on a
// phone, and only while Settings leaves Vibration on (`PHONE.buzz`). One buzz a frame, the strongest of its moments.
import type { FightEvent } from '../network/messages.ts';
import { PHONE } from '../player/phone.ts';
import type { FighterView } from '../rules/fighters.ts';
import { buzz } from '../ui/page.ts';
import { EVENT } from './cues.ts';
import { felled } from './vitals.ts';

/** Each moment's pattern, milliseconds on, off, on: strongest first, the order a frame of several buzzes by. */
export const BUZZ = {
  fall: [90, 60, 180],
  grace: [22, 14, 24],
  struck: [40],
  perfect: [8, 16, 8, 16, 8],
  parry: [14, 22, 14],
  landed: [16],
  button: [8],
} as const satisfies Record<string, readonly number[]>;
export type BuzzKind = keyof typeof BUZZ;
const STRONGEST = Object.keys(BUZZ) as BuzzKind[];

/** The moments a frame's `events` hold for `player`: the player fallen (killed), struck for harm, perfectly dodging a
 *  blow, parrying one, or landing their own for harm. */
export function buzzesOf(events: readonly FightEvent[], player: number): Set<BuzzKind> {
  const kinds = new Set<BuzzKind>();
  for (const event of events) {
    const harm = event.amount > 0 && (event.kind === EVENT.hit || event.kind === EVENT.guardBroken);
    if (event.defender === player) {
      if (event.kind === EVENT.killed) kinds.add('fall');
      else if (harm) kinds.add('struck');
      else if (event.kind === EVENT.perfect) kinds.add('perfect');
      else if (event.kind === EVENT.parried) kinds.add('parry');
    } else if (event.striker === player && harm) kinds.add('landed');
  }
  return kinds;
}

/** The strongest of `kinds`, null for none. */
export const strongest = (kinds: ReadonlySet<BuzzKind>): BuzzKind | null =>
  STRONGEST.find((kind) => kinds.has(kind)) ?? null;

/** Buzzes `kind`'s pattern where a phone plays and Settings leaves Vibration on. */
export function buzzFor(kind: BuzzKind): void {
  if (PHONE.on && PHONE.buzz) buzz(BUZZ[kind]);
}

/** The fight's buzzes, read each frame from its events and the player's own fighter. */
export class Buzzes {
  /** Whether the player stood Felled at the last frame. */
  private felled = false;

  /** Buzzes the strongest moment of this frame's `events` and the player's `own` fighter: Grace felled as it begins. */
  frame(events: readonly FightEvent[], own: FighterView | null, player: number): BuzzKind | null {
    const kinds = buzzesOf(events, player);
    const now = felled(own);
    if (now && !this.felled) kinds.add('grace');
    this.felled = now;
    const kind = strongest(kinds);
    if (kind) buzzFor(kind);
    return kind;
  }
}
