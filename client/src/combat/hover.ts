// How high a fighter is drawn over where the rules stand it: aloft in a Tempest, its figure, its eyes and what it
// casts rise to the hover's height over its first 0.3 s, bob a hand's breadth slowly while it hangs there, sag a little
// over its last 2 s, and settle back down over the Tempest's last 0.3 s, or from wherever it hung over 0.3 s when the
// hover ends early. The rules keep the body on the ground beneath (combat's `anima.rs`), so only the drawing lifts; the
// rise is read from the storm's age, kept through a recast's new storm, and the settle from the status's ticks left.
import { SPELLS } from '../network/artMessages.ts';
import { seenFighter } from './seenFighters.ts';
import { HOVER_M } from '../player/animaPoses.ts';
import { WINDING_TICKS } from './spellPlaces.ts';
import type { Fighting } from './fighting.ts';

/** The ticks a rise or a settle takes. */
const RISE_TICKS = 18;
/** How long a hover however ended takes to settle (seconds): a rise's ticks. */
const SETTLE_S = RISE_TICKS / 60;
/** The bob: how far up and down (metres), and how many a second. */
const BOB_M = 0.04;
const BOB_HZ = 0.6;
/** Over a Tempest's last 2 s, as it winds down, the hover sags, down to this much lower as it ends (metres). */
const SAG_M = 0.24;

/** A lift `age` ticks into a Tempest with `left` ticks of it left, at the page's `clock`; `seed` sets its bob apart. */
export function hoverLift(age: number, left: number, clock: number, seed: number): number {
  const settled = Math.max(0, Math.min(1, age / RISE_TICKS, left / RISE_TICKS));
  // Over its last 2 s it sags a little as the storm sputters out, then settles from there.
  const sag = SAG_M * Math.max(0, 1 - left / WINDING_TICKS);
  return settled * (HOVER_M - sag + Math.sin(clock * BOB_HZ * 2 * Math.PI + seed) * BOB_M);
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

/** A caster aloft: the room tick their rise began and the last they were seen aloft, the clock and lift last worked
 *  out, and once their hover has ended, the clock it ended at and the lift it settles from. */
interface Aloft {
  since: number;
  seen: number;
  clock: number;
  lift: number;
  ended: number | null;
  from: number;
  /** The earliest the rise may have begun: a Tempest cast again while settling rises on from where it came down to. */
  floor: number;
}
/** Each fight's casters aloft, by player number. */
const aloft = new WeakMap<Fighting, Map<number, Aloft>>();

/** Player `id`'s lift in `fight` at `clock`: the player's own as predicted, another's as the room sent; none unless a
 *  Tempest holds them, or one just ended lets them down. Worked out once a player a frame (a `clock`). A caster aloft
 *  stays aloft through a recast, which makes the storm anew, as the room keeps them up. The player's own rise begins as
 *  their predicted Tempest first holds, a lead before the room's storm; another first seen with no storm of theirs has
 *  risen already. However a hover ends, the figure settles from where it hung over `SETTLE_S`. */
export function liftIn(fight: Fighting, id: number, clock: number): number {
  let kept = aloft.get(fight);
  if (!kept) aloft.set(fight, (kept = new Map()));
  const was = kept.get(id);
  if (was?.clock === clock) return was.lift;
  for (const other of kept.keys()) if (other !== fight.player && !fight.others.has(other)) kept.delete(other);
  const fighter = fight.others.get(id)?.fighter;
  const statuses = id === fight.player ? fight.own?.statuses : fighter ? seenFighter(fighter).statuses : undefined;
  const left = statuses?.tempest ?? 0;
  if (left <= 0) {
    if (!was || !kept.has(id)) return 0;
    if (was.ended === null) [was.ended, was.from] = [clock, was.lift];
    const share = 1 - (clock - was.ended) / SETTLE_S;
    if (share <= 0) {
      kept.delete(id);
      return 0;
    }
    [was.clock, was.lift] = [clock, was.from * share];
    return was.lift;
  }
  const tick = fight.roomTick;
  const age = stormAge(fight, id);
  const since = tick - (age ?? (id === fight.player ? 0 : RISE_TICKS));
  let held = was;
  // Seen aloft just now, a younger storm is a recast's: the rise stays the first storm's.
  if (held && held.ended === null && tick - held.seen <= RISE_TICKS) {
    held.since = Math.max(held.floor, Math.min(held.since, since));
    held.seen = tick;
  } else {
    // Cast again while settling: on up from where the figure has come down to, whatever storm the room still has up.
    const floor = held ? tick - Math.round(Math.min(1, held.lift / HOVER_M) * RISE_TICKS) : -Infinity;
    const start = held ? floor : since;
    kept.set(id, (held = { since: start, seen: tick, clock, lift: 0, ended: null, from: 0, floor }));
  }
  [held.clock, held.lift] = [clock, hoverLift(tick - held.since, left, clock, id)];
  return held.lift;
}

/** Player `id`'s lift in `fight` as it was last worked out (`liftIn`), for what is laid without the page's clock. */
export function liftOf(fight: Fighting, id: number): number {
  return aloft.get(fight)?.get(id)?.lift ?? 0;
}
