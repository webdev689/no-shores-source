// The Animas that take their caster's hands, as the page foresees them taking hold: Tempest and the Shadow Lashes,
// each released by the room a set time after the input that cast it, holding its caster in its status from then.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { SPELLS } from '../network/artMessages.ts';
import { statusesOf, withStatus } from '../rules/fighters.ts';

/** Ticks from the input carrying a cast to the room's release of it (`arts.json`'s cast), as the room counts them. */
export const RELEASE_TICKS = Math.round(arts.cast.releaseS * 60);
/** An Anima that takes its caster's hands as the room releases it: the status it holds them in, for its whole life. */
export interface TakesHold {
  readonly status: 'tempest' | 'lashes';
  readonly ticks: number;
}
const lifeTicks = (key: string) => Math.round((arts.arts.find((art) => art.anima.key === key)?.anima.lifeS ?? 0) * 60);
export const TAKES_HOLD = new Map<number, TakesHold>([
  [SPELLS.tempest, { status: 'tempest', ticks: lifeTicks('tempest') }],
  [SPELLS.shadowLashes, { status: 'lashes', ticks: lifeTicks('shadowLashes') }],
]);

/** The fighter as the room steps it once a sent Anima has taken hold: holding the Anima's status, as the room gives it
 *  after the release tick's step, so the rules end a swing in hand as the room's do before its word comes. */
export function heldBy(fighter: Float64Array, holds: TakesHold | null): Float64Array {
  return holds && !(statusesOf(fighter)[holds.status] > 0) ? withStatus(fighter, holds.status, holds.ticks) : fighter;
}
