// The player's own Tempest orbs as the page draws them: each stepped on from the room's last word on it by the room's
// own rule (`room::steer_orb`), a tick for each input the room has not taken, with the aim and place each held, so it
// turns after the crosshair at once rather than a round trip later. Each frame eases into where the newest word puts
// it, never jumping. Others' orbs stay as the room sends them (`spellLooks.ts`).
import { SPELLS } from '../network/artMessages.ts';
import { spellsStrike } from './crackReach.ts';
import type { Fighting } from './fighting.ts';
import { type FighterView, fighterView } from '../rules/fighters.ts';
import { CONTROLS_FLOATS } from '../rules/movementRules.ts';
import type { KeptSpell } from './spellEffects.ts';
import { CHEST_M, TICK_S } from './spellPlaces.ts';

type Point = readonly [number, number, number];

/** An own orb as foreseen: where it is, its velocity (m/s) and the foe it makes for (null none). */
interface Foreseen {
  readonly at: Point;
  readonly velocity: Point;
  readonly seeks: number | null;
}

/** How long the drawn orb takes to close about two thirds of a gap to the newest foresight (seconds): a few frames. */
const EASE_S = 0.05;
/** A gap wider than this (metres) is no correction but another orb's place: the drawn orb starts there. */
const SNAP_M = 3;
/** The most ticks an orb is stepped ahead: a link slower than this draws it that far ahead and no farther. */
const AHEAD_MOST = 30;

/** An orb as last drawn: its place and its velocity then, and the predicted tick that place was foreseen for. */
interface Drawn {
  readonly place: Point;
  readonly velocity: Point;
  readonly tick: number;
  readonly since: number;
}

/** Each predicted fighter read once, however many frames step orbs by it. */
const views = new WeakMap<Float64Array, FighterView>();
const viewOf = (fighter: Float64Array): FighterView => {
  const view = views.get(fighter) ?? fighterView(fighter);
  views.set(fighter, view);
  return view;
};

/** Where `spell`, one of the player's own orbs, is foreseen now, its velocity and the foe it makes for: the room's word
 *  on it stepped on a tick for each input the room has not taken, each by the player's fighter as predicted after it
 *  and the aim it sent (as the room steps the orb after the caster each tick), among the foes as the page keeps them;
 *  held where the rule spends it. None without the rule's door. */
export function foreseenOrb(fight: Fighting, spell: KeptSpell): Foreseen | null {
  // A drawing test's fight may come without rules: its orbs are drawn as the room sends them.
  const steer = (fight.rules as Fighting['rules'] | undefined)?.steerOrb;
  const own = fight.own;
  if (!steer || !own || !spell.heads) return null;
  const from: Point = [own.x, own.y, own.z];
  const foes = [...fight.foes.values()]
    .map(({ id, view }) => ({ id, chest: [view.x, view.y, view.z + CHEST_M] as const }))
    .filter(({ id, chest }) => spellsStrike(fight, id, from, chest));
  const heads = spell.heads;
  let orb: Foreseen = {
    at: spell.at,
    velocity: [heads[0] - spell.at[0], heads[1] - spell.at[1], heads[2] - spell.at[2]],
    seeks: spell.seeks,
  };
  for (const { intent, after } of fight.unanswered.slice(0, AHEAD_MOST)) {
    if (!after) break;
    const caster = viewOf(after);
    const sent = (index: number) => intent[CONTROLS_FLOATS + index] ?? Number.NaN;
    const mark: Point | null = Number.isNaN(sent(6)) ? null : [sent(6), sent(7), sent(8)];
    const aim = { feet: [caster.x, caster.y, caster.z] as const, look: caster.aim, mark, pitch: sent(4) };
    const aloft = (caster.statuses?.tempest ?? 0) > 0;
    const flown = steer({ at: orb.at, velocity: orb.velocity, ...aim, aloft, art: spell.art, foes });
    if (!flown) break;
    orb = flown;
  }
  return orb;
}

/** The player's own orbs as drawn, frame by frame. */
export class OwnOrbs {
  private readonly drawn = new Map<number, Drawn>();

  /** Where to draw `spell` this frame, `seconds` after the last, and the foe it makes for, if it is one of the
   *  player's own orbs the page can foresee; null leaves it to the room's word as every other spell is. */
  place(fight: Fighting, spell: KeptSpell, seconds: number): { at: Point; seeks: number | null } | null {
    if (spell.kind !== SPELLS.orb || spell.caster !== fight.player) return null;
    const foreseen = foreseenOrb(fight, spell);
    if (!foreseen) return null;
    const tick = fight.roomTick + fight.ticksAhead;
    const last = this.drawn.get(spell.id);
    // Between the page's ticks the orb flies on at its velocity, a tick's worth at most.
    const since = last && last.tick === tick ? Math.min(TICK_S, last.since + seconds) : 0;
    const { at, velocity } = foreseen;
    const now: Point = [at[0] + velocity[0] * since, at[1] + velocity[1] * since, at[2] + velocity[2] * since];
    let place = now;
    if (last) {
      // Where the last frame's orb would be now, flying on, eased toward the foresight: a new word closes over frames.
      const gap = (axis: 0 | 1 | 2) => last.place[axis] + last.velocity[axis] * seconds - now[axis];
      const kept = Math.exp(-seconds / EASE_S);
      const eased = (axis: 0 | 1 | 2) => now[axis] + gap(axis) * kept;
      if (Math.hypot(gap(0), gap(1), gap(2)) <= SNAP_M) place = [eased(0), eased(1), eased(2)];
    }
    this.drawn.set(spell.id, { place, velocity, tick, since });
    return { at: place, seeks: foreseen.seeks };
  }

  /** Lets go every orb not in `present`. */
  keep(present: ReadonlySet<number>): void {
    for (const id of this.drawn.keys()) if (!present.has(id)) this.drawn.delete(id);
  }
}
