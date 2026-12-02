// The Animas that take their caster's hands, as the page foresees them taking hold: Tempest and the Shadow Lashes,
// each released by the room a set time after the input that cast it, holding its caster in its status from then.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { SPELLS } from '../network/artMessages.ts';
import { type Action, type FighterView, statusesOf, withStatus } from '../rules/fighters.ts';
import { cracking } from '../player/animaPoses.ts';
import { UNABLE } from './casting.ts';

/** Ticks from the input carrying a cast to the room's release of it (`arts.json`'s cast), as the room counts them. */
export const RELEASE_TICKS = Math.round(arts.cast.releaseS * 60);
/** An Anima that takes its caster's hands as the room releases it: the status it holds them in, for its whole life
 *  (at the highest level). */
export interface TakesHold {
  readonly status: 'tempest' | 'lashes';
  readonly ticks: number;
}
const lifeTicks = (key: string) => Math.round((arts.arts.find((art) => art.anima.key === key)?.anima.lifeS ?? 0) * 60);
/** A level's share of an Art's spells' harm, and of how long they last, as `game/artLevels.ts` gives them: the
 *  lowest below 1, the highest above the last. */
const shareAt = (shares: readonly number[], level: number) =>
  shares[Math.min(shares.length, Math.max(1, level)) - 1] ?? 1;
export const powerAt = (level: number): number => shareAt(arts.levels.power, level);
export const lastingAt = (level: number): number => shareAt(arts.levels.lasting, level);
/** The level of the Art numbered `art`, by each Art's level as the room last said (1 where unsaid). */
const levelOf = (levels: readonly number[] | null | undefined, art: number | undefined) =>
  levels?.[arts.arts.findIndex((each) => each.id === art)] ?? 1;
/** A crack's harm to each foe it strikes at the Lashes' Art's level `levels` give, before the gear's power. */
export const crackDamage = (levels: readonly number[] | null | undefined): number => {
  const lashes = arts.arts.find((art) => art.anima.key === 'shadowLashes');
  return (lashes?.anima.damage ?? 0) * powerAt(levelOf(levels, lashes?.id));
};
export const TAKES_HOLD = new Map<number, TakesHold>([
  [SPELLS.tempest, { status: 'tempest', ticks: lifeTicks('tempest') }],
  [SPELLS.shadowLashes, { status: 'lashes', ticks: lifeTicks('shadowLashes') }],
]);

/** The fighter as the room steps it once a sent Anima has taken hold: holding the Anima's status, as the room gives it
 *  after the release tick's step, so the rules end a swing in hand as the room's do before its word comes. */
export function heldBy(fighter: Float64Array, holds: TakesHold | null): Float64Array {
  return holds && !(statusesOf(fighter)[holds.status] > 0) ? withStatus(fighter, holds.status, holds.ticks) : fighter;
}

/** Every Anima as the page foresees it out from its release: those that take the hands, and the Sunwell, which holds
 *  no status (`status` null), out its whole life all the same. */
const FORESEEN_OUT = new Map<number, Pick<Foreseen, 'status' | 'ticks'>>([
  ...TAKES_HOLD,
  [SPELLS.sunwell, { status: null, ticks: lifeTicks('sunwell') }],
]);

/** A sent Anima foreseen out: the status it holds its caster in (null for the Sunwell) and its time at the worn Art's
 *  level, the room tick it is out from, the input that cast it, the room tick of the first word to acknowledge that
 *  input (null before), and whether the page saw its fighter able to take it at the release. */
export interface Foreseen {
  readonly status: TakesHold['status'] | null;
  readonly ticks: number;
  readonly from: number;
  readonly cast: number;
  readonly stepped: number | null;
  readonly released: boolean;
}

/** The Anima a cast sent with input `sequence`, stepped at room tick `tick`, is foreseen out (taking hold, if it takes
 *  the hands): none for a Lodestone's grounding, nor for one the room would refuse as the page sees it (not the worn
 *  Art's, its share not full); its time the worn Art's level's share of its whole, as the room lasts it
 *  (`Spell::last`). */
export function foreseenHold(
  spell: number,
  { grounds, arts: worn, share, levels, tick, sequence }: ForeseenFrom,
): Foreseen | null {
  const takes = FORESEEN_OUT.get(spell);
  // An Anima's spell number is its Art's less one, times three, plus one (`SPELLS`).
  if (grounds || !takes || worn !== Math.floor((spell - 1) / 3) + 1 || share < 1) return null;
  const lasting = lastingAt(levelOf(levels, worn));
  const ticks = Math.round(takes.ticks * lasting);
  return { ...takes, ticks, from: tick + RELEASE_TICKS + 1, cast: sequence, stepped: null, released: false };
}

/** A foreseen hold kept or ended by the room's word on the player at room tick `tick`, acknowledging their input
 *  `acknowledged`, with `held` the status's ticks it gives them: ended once the word shows it taken, or once the room
 *  has stepped the release's ticks past the word that first acknowledged the cast. Counted from that word, not from
 *  the input the page stamped at the release: a room behind the page steps a backlog of inputs in one tick, so it
 *  acknowledges the release's input before it has stepped the release's ticks. */
export function heardHold(hold: Foreseen, tick: number, acknowledged: number, held: number): Foreseen | null {
  const stepped = hold.stepped ?? (acknowledged >= hold.cast ? tick : null);
  if (held > 0 || (stepped !== null && tick > stepped + RELEASE_TICKS)) return null;
  return stepped === hold.stepped ? hold : { ...hold, stepped };
}

/** What a cast is foreseen from: whether it grounds the Lodestone, the Art worn and its Anima's share as the bar
 *  shows it, each Art's level as the room last said, and the input carrying it with the room tick it is stepped at. */
export interface ForeseenFrom {
  readonly grounds: boolean;
  readonly arts: number | undefined;
  readonly share: number;
  readonly levels: readonly number[] | null | undefined;
  readonly tick: number;
  readonly sequence: number;
}

/** Whether the room releases an Anima foreseen to the fighter as the page predicts it at the release: never to one
 *  staggered, down, drinking or dead (`casting.ts` `UNABLE`), nor to a rider. */
export const releasedTo = (fighter: FighterView, mounted: boolean): boolean =>
  !mounted && !UNABLE.has(fighter.action.kind);

/** Whether a crack's blow lands between two readings of a fighter's action, `before` and `after`, holding the Lashes
 *  for `lashes` ticks after: a crack (`cracking`) past its strike now, and not past it before in the same swing. */
export function crackLands(before: Action | undefined, after: Action | undefined, lashes: number | undefined): boolean {
  if (after?.kind !== 'attack' || !cracking(lashes, after) || after.elapsed < after.strike) return false;
  return before?.kind !== 'attack' || before.elapsed > after.elapsed || before.elapsed < after.strike;
}
