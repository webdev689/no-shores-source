// How high a fighter is drawn over where the rules stand it: aloft in a Tempest, its figure, its eyes and what it
// casts rise to the hover's height over its first 0.3 s, bob a hand's breadth slowly while it hangs there, and settle
// back down over the Tempest's last 0.3 s. The rules keep the body on the ground beneath (combat's `anima.rs`), so
// only the drawing lifts; the rise is read from the storm's age, kept through a recast's new storm, and the settle
// from the status's ticks left.
import { SPELLS } from '../network/artMessages.ts';
import { seenFighter } from './seenFighters.ts';
import { HOVER_M } from '../player/animaPoses.ts';
import type { Fighting } from './fighting.ts';

/** The ticks a rise or a settle takes. */
const RISE_TICKS = 18;
/** The bob: how far up and down (metres), and how many a second. */
const BOB_M = 0.04;
const BOB_HZ = 0.6;

/** A lift `age` ticks into a Tempest with `left` ticks of it left, at the page's `clock`; `seed` sets its bob apart. */
export function hoverLift(age: number, left: number, clock: number, seed: number): number {
  const settled = Math.max(0, Math.min(1, age / RISE_TICKS, left / RISE_TICKS));
  return settled * (HOVER_M + Math.sin(clock * BOB_HZ * 2 * Math.PI + seed) * BOB_M);
}

/** The age in ticks of player `id`'s Tempest storm in `fight`, as the room last sent it; null with none out. */
export function stormAge(fight: Fighting, id: number): number | null {
  for (const spell of fight.spells.spells.values())
    if (spell.kind === SPELLS.tempest && spell.caster === id) return spell.age;
  return null;
}

/** The age in ticks of the orb player `id`'s Tempest last loosed, as the room last sent it; null with none out. */
export function orbAge(fight: Fighting, id: number): number | null {
  let youngest: number | null = null;
  for (const spell of fight.spells.spells.values())
    if (spell.kind === SPELLS.orb && spell.caster === id && (youngest === null || spell.age < youngest))
      youngest = spell.age;
  return youngest;
}

/** Each fight's casters aloft, by player number: the room tick their rise began and the last they were seen aloft. */
const aloft = new WeakMap<Fighting, Map<number, { since: number; seen: number }>>();

/** Player `id`'s lift in `fight` at `clock`: the player's own as predicted, another's as the room sent; none unless a
 *  Tempest holds them. A caster aloft stays aloft through a recast, which makes the storm anew, as the room keeps
 *  them up; one first seen with no storm of theirs has risen already. */
export function liftIn(fight: Fighting, id: number, clock: number): number {
  const fighter = fight.others.get(id)?.fighter;
  const statuses = id === fight.player ? fight.own?.statuses : fighter ? seenFighter(fighter).statuses : undefined;
  const left = statuses?.tempest ?? 0;
  let kept = aloft.get(fight);
  if (!kept) aloft.set(fight, (kept = new Map()));
  const was = kept.get(id);
  if (left <= 0) {
    if (was) kept.delete(id);
    return 0;
  }
  const tick = fight.roomTick;
  const since = tick - (stormAge(fight, id) ?? RISE_TICKS);
  // Seen aloft just now, a younger storm is a recast's: the rise stays the first storm's.
  if (was && tick - was.seen <= RISE_TICKS) {
    was.since = Math.min(was.since, since);
    was.seen = tick;
  } else kept.set(id, { since, seen: tick });
  return hoverLift(tick - (kept.get(id)?.since ?? since), left, clock, id);
}
