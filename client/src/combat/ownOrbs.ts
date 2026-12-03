// The player's own Tempest orbs as the page draws them. Each the room has spoken of is stepped on from its last word on
// it by the room's own rule (`room::steer_orb`), a tick for each input the room has not taken, with the aim and place
// each held, so it turns after the crosshair at once rather than a round trip later. Each the room will loose before
// its word comes is foreseen from the room's own beat (`step_tempest`) and loosed from the raised hand by the room's
// rule (`room::loose_orb`), then handed over to the room's orb as its word comes, never drawn twice. Each frame eases
// into the newest foresight, never jumping. Others' orbs stay as the room sends them (`spellLooks.ts`).
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { SPELLS } from '../network/artMessages.ts';
import type { OrbAsk } from '../rules/combatRules.ts';
import { type FighterView, fighterView } from '../rules/fighters.ts';
import { CONTROLS_FLOATS } from '../rules/movementRules.ts';
import { coreHolds } from './casting.ts';
import { spellsStrike } from './crackReach.ts';
import type { Fighting } from './fighting.ts';
import { orbAge } from './hover.ts';
import type { KeptSpell } from './spellEffects.ts';
import { CHEST_M, TICK_S } from './spellPlaces.ts';

type Point = readonly [number, number, number];

/** An own orb as foreseen: where it is, its velocity (m/s), the foe it makes for (null none), and how the room's rule
 *  spends it, if it does: on reaching the point aimed at, on the first foe it touches, or at its life's end. */
interface Foreseen {
  readonly at: Point;
  readonly velocity: Point;
  readonly seeks: number | null;
  readonly spent?: 'reached' | 'struck' | 'time';
}

/** How long the drawn orb takes to close about two thirds of a gap to the newest foresight (seconds): a few frames. */
const EASE_S = 0.05;
/** A gap wider than this (metres) is no correction but another orb's place: the drawn orb starts there. */
const SNAP_M = 3;
/** The most ticks an orb is stepped ahead: a link slower than this draws it that far ahead and no farther. */
const AHEAD_MOST = 30;
/** How many ticks apart a foreseen loosing and the room's may fall and still be the one orb. */
export const SAME_ORB_TICKS = 2;
/** Foreseen orbs are numbered below this, clear of the room's numbers and of the Animas' stand-ins
 *  (`spellLooks.ts`). */
const FORESEEN_IDS = -1000;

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

/** One input the room has not taken, as an orb is steered by it: the room tick it is stepped at, the player's fighter
 *  as predicted after it, and the aim it sent. */
interface Stepped {
  readonly tick: number;
  readonly caster: FighterView;
  readonly aim: Pick<OrbAsk, 'feet' | 'look' | 'mark' | 'pitch'>;
}

/** The inputs the room has not taken, oldest first, as orbs are steered by them; none past one predicted nothing. */
function steppedOf(fight: Fighting): Stepped[] {
  const stepped: Stepped[] = [];
  for (const [index, { intent, after }] of fight.unanswered.slice(0, AHEAD_MOST).entries()) {
    if (!after) break;
    const caster = viewOf(after);
    const sent = (place: number) => intent[CONTROLS_FLOATS + place] ?? Number.NaN;
    const mark: Point | null = Number.isNaN(sent(6)) ? null : [sent(6), sent(7), sent(8)];
    const aim = { feet: [caster.x, caster.y, caster.z] as const, look: caster.aim, mark, pitch: sent(4) };
    stepped.push({ tick: fight.roomTick + index + 1, caster, aim });
  }
  return stepped;
}

/** The foes an orb may seek, by number and chest, as the page keeps them. */
function foesOf(fight: Fighting, own: FighterView): OrbAsk['foes'] {
  const from: Point = [own.x, own.y, own.z];
  return [...fight.foes.values()]
    .map(({ id, view }) => ({ id, chest: [view.x, view.y, view.z + CHEST_M] as const }))
    .filter(({ id, chest }) => spellsStrike(fight, id, from, chest));
}

/** The rule's door, if the fight's rules have it: a drawing test's fight may come without rules, its orbs drawn as the
 *  room sends them. */
const steerOf = (fight: Fighting) => (fight.rules as Fighting['rules'] | undefined)?.steerOrb;

/** What every own orb is steered by in a frame, built once for all of them: the inputs the room has not taken and the
 *  foes they may seek; none without the rule's door or the player's fighter. */
interface Steering {
  readonly stepped: readonly Stepped[];
  readonly foes: OrbAsk['foes'];
}
const steeringOf = (fight: Fighting): Steering | null => {
  const own = fight.own;
  return steerOf(fight) && own ? { stepped: steppedOf(fight), foes: foesOf(fight, own) } : null;
};

/** The ticks between a Tempest's orbs in Art `art`: Pursuit's sooner where the player's worn Core holds it, as the
 *  room's `step_tempest` counts them. */
function beatOf(fight: Fighting, art: number): number {
  const found = arts.arts.find((each) => each.id === art);
  const pursuit = found?.core.find((fragment) => fragment.key === 'pursuit');
  const held = fight.arts?.art === art && coreHolds(fight.arts, 'pursuit');
  const every = (held && pursuit && 'orbEveryS' in pursuit ? pursuit.orbEveryS : found?.anima.orbEveryS) ?? 0.5;
  return Math.max(1, Math.floor(every * 60 + 0.5));
}

/** The ticks an orb of Art `art` flies at most, as the room's `step_tempest` gives it: its reach at its speed. */
function orbLife(art: number): number {
  const anima = arts.arts.find((each) => each.id === art)?.anima;
  const [reach, speed] = anima && 'speed' in anima ? [anima.reach, anima.speed] : [0, 1];
  return Math.floor(((reach ?? 0) / Math.max(1, speed ?? 1)) * 60 + 0.5);
}

/** Where `spell`, one of the player's own orbs as it stood at room tick `from`, is foreseen now, its velocity and the
 *  foe it makes for: stepped on a tick for each input after `from` the room has not taken, each by the player's
 *  fighter as predicted after it and the aim it sent (as the room steps the orb after the caster each tick), among the
 *  foes as the page keeps them; spent where the room spends it (the point aimed at reached, a foe touched, its life
 *  run out). None without the rule's door. */
export function foreseenOrb(
  fight: Fighting,
  spell: KeptSpell,
  from = fight.roomTick,
  steering = steeringOf(fight),
): Foreseen | null {
  const steer = steerOf(fight);
  if (!steer || !steering || !spell.heads) return null;
  const { stepped, foes } = steering;
  const heads = spell.heads;
  let orb: Foreseen = {
    at: spell.at,
    velocity: [heads[0] - spell.at[0], heads[1] - spell.at[1], heads[2] - spell.at[2]],
    seeks: spell.seeks,
  };
  // One foreseen loosed after the room's word starts from the hand, its life all to come.
  let age = from > fight.roomTick ? 0 : spell.age;
  for (const { tick, caster, aim } of stepped) {
    if (tick <= from) continue;
    const aloft = (caster.statuses?.tempest ?? 0) > 0;
    const flown = steer({ at: orb.at, velocity: orb.velocity, ...aim, aloft, art: spell.art, foes });
    if (!flown) return { ...orb, spent: 'reached' };
    orb = { at: flown.at, velocity: flown.velocity, seeks: flown.seeks };
    if (flown.struck !== null) return { ...orb, spent: 'struck' };
    age += 1;
    if (age >= spell.life) return { ...orb, spent: 'time' };
  }
  return orb;
}

/** The foreseen orb nearest loosing tick `tick`, within `SAME_ORB_TICKS`, among `among` (number to tick). */
function nearest(among: ReadonlyMap<number, number>, tick: number): number | undefined {
  let found: number | undefined;
  let best = SAME_ORB_TICKS + 1;
  for (const [id, loosedAt] of among) {
    if (Math.abs(loosedAt - tick) >= best) continue;
    [found, best] = [id, Math.abs(loosedAt - tick)];
  }
  return found;
}

/** An own orb the room will loose: the room tick it is loosed at, as it leaves the raised hand, and its Art. */
export interface Loosing {
  readonly tick: number;
  readonly orb: Foreseen;
  readonly art: number;
}

/** Each fight's foresight of its player's orbs leaving the hand: the room it is of, the newest room tick an own orb the
 *  room has spoken of was loosed at (the beat the next is counted from), and the loosings worked out for a tick. */
interface Beat {
  joins: number;
  lastLoosed: number | null;
  key: string;
  loosings: readonly Loosing[];
}
const beats = new WeakMap<Fighting, Beat>();

/** The orbs the room will loose for the player before its word on them comes, each by the room tick it is loosed at
 *  and as it leaves the hand: on the room's beat for them, the first of a Tempest at once and each after a beat on
 *  (Pursuit's sooner), a recast keeping the beat of the last, while the player is aloft; a beat that finds them
 *  staggered or Charged passes unused. Worked out once a tick, whoever asks (the drawing, the thrust, the sound); with
 *  `newest`, the newest loosing heard or foreseen. None without the rule's door. */
export function ownLoosings(
  fight: Fighting,
  steering: () => Steering | null = () => steeringOf(fight),
): {
  readonly loosings: readonly Loosing[];
  readonly newest: number | null;
} {
  let beat = beats.get(fight);
  if (!beat || beat.joins !== fight.joins) {
    // Another room: nothing of the last one's beat holds.
    beat = { joins: fight.joins, lastLoosed: null, key: '', loosings: [] };
    beats.set(fight, beat);
  }
  for (const spell of fight.spells.spells.values())
    if (spell.kind === SPELLS.orb && spell.caster === fight.player)
      beat.lastLoosed = Math.max(beat.lastLoosed ?? -Infinity, fight.roomTick - spell.age);
  const key = `${fight.roomTick}:${fight.ticksAhead}`;
  if (beat.key !== key) [beat.key, beat.loosings] = [key, loosingsAfter(fight, beat.lastLoosed, steering())];
  const foreseen = beat.loosings.at(-1)?.tick ?? null;
  return { loosings: beat.loosings, newest: foreseen ?? beat.lastLoosed };
}

/** The ticks since the player's own Tempest last loosed an orb, for the hover's thrust: from the newest the page
 *  foresees while it foresees them (aloft, with the rule's door), else from the room's orbs (`orbAge`). */
export function thrustAge(fight: Fighting): number | null {
  if (!steerOf(fight) || (fight.own?.statuses?.tempest ?? 0) <= 0) return orbAge(fight, fight.player);
  const { newest } = ownLoosings(fight);
  return newest === null ? null : fight.roomTick + fight.ticksAhead - newest;
}

/** The own orbs' loosings as the sound hears them: the room tick the fight's word is of, and each foreseen loosing's
 *  tick and hand. */
export interface OwnLoosed {
  readonly roomTick: number;
  readonly loosed: readonly { readonly tick: number; readonly at: Point }[];
}

/** The own orbs' loosings the page foresees in `fight`, as the sound hears them. */
export const ownLoosed = (fight: Fighting): OwnLoosed => ({
  roomTick: fight.roomTick,
  loosed: ownLoosings(fight).loosings.map(({ tick, orb }) => ({ tick, at: orb.at })),
});

/** The loosings `ownLoosings` foresees, the beat counted from `lastLoosed`. */
function loosingsAfter(fight: Fighting, lastLoosed: number | null, steering: Steering | null): Loosing[] {
  const steer = steerOf(fight);
  // A caster the room says lies dead has no storm: the room ends it with them.
  if (!steer || !steering || fight.standing.kind === 'dead') return [];
  // The room's own storm: never the stand-in the drawing holds before the room's word, whose age is not the room's.
  const storm = [...fight.spells.spells.values()].find(
    (spell) => spell.kind === SPELLS.tempest && spell.caster === fight.player,
  );
  const art = storm?.art ?? fight.arts?.art ?? 0;
  const beat = beatOf(fight, art);
  let last = lastLoosed;
  if (storm) {
    // The room steps a Tempest from the tick it is cast, its first beat then unless the last's comes later.
    const begun = fight.roomTick - storm.age + 1;
    const first = last === null || begun >= last + beat ? begun : last + beat;
    if (first <= fight.roomTick) last = first + Math.floor((fight.roomTick - first) / beat) * beat;
  }
  const { stepped, foes } = steering;
  const loosed: Loosing[] = [];
  for (const [index, { tick, caster, aim }] of stepped.entries()) {
    // The room gives Tempest as it is cast, after the caster's step; the page's fighter shows it from the next.
    const aloft = ((stepped[index + 1]?.caster ?? caster).statuses?.tempest ?? 0) > 0;
    if (!aloft || (last !== null && tick < last + beat)) continue;
    last = tick;
    const kind = caster.action.kind;
    if (kind === 'staggered' || kind === 'down' || (caster.statuses?.charge ?? 0) > 0) continue;
    // No velocity asks the door to loose the orb from the raised hand.
    const orb = steer({ at: [0, 0, 0], velocity: [0, 0, 0], ...aim, aloft: true, art, foes });
    if (orb) loosed.push({ tick, orb: { at: orb.at, velocity: orb.velocity, seeks: orb.seeks }, art });
  }
  return loosed;
}

/** The player's own orbs as drawn, frame by frame. */
export class OwnOrbs {
  private readonly drawn = new Map<number, Drawn>();
  /** Each own orb's foresight for the tick it was worked out for. */
  private readonly foreseen = new Map<number, { readonly key: string; readonly orb: Foreseen | null }>();
  /** The own orbs the room has spoken of; the foreseen ones it has not, by number, with their loosing tick. */
  private readonly met = new Set<number>();
  private standIns = new Map<number, number>();
  /** The own orbs foreseen spent, gone from the screen while the room's word still holds them. */
  private readonly spent = new Set<number>();
  private joins = Number.NaN;

  /** Where to draw `spell` this frame, `seconds` after the last, and the foe it makes for, if it is one of the
   *  player's own orbs the page can foresee, as it stood at room tick `from`; null leaves it to the room's word as
   *  every other spell is. */
  private place(
    fight: Fighting,
    spell: KeptSpell,
    seconds: number,
    steering: () => Steering | null,
    from?: number,
  ): Foreseen | null {
    if (spell.kind !== SPELLS.orb || spell.caster !== fight.player) return null;
    // Within a tick the foresight holds: only the frames between ticks fly it on.
    const key = `${fight.roomTick}:${fight.ticksAhead}`;
    const kept = this.foreseen.get(spell.id);
    const foreseen = kept?.key === key ? kept.orb : foreseenOrb(fight, spell, from, steering());
    this.foreseen.set(spell.id, { key, orb: foreseen });
    if (!foreseen || foreseen.spent) return foreseen;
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
    return { ...foreseen, at: place };
  }

  /** The own orbs the room speaks of for the first time, each taking over the foreseen one loosed nearest its tick:
   *  answered by the room's number. */
  private handOver(fight: Fighting, theirs: readonly KeptSpell[]): Map<number, number> {
    const handed = new Map<number, number>();
    for (const spell of theirs) {
      const loosedAt = fight.roomTick - spell.age;
      if (this.met.has(spell.id)) continue;
      this.met.add(spell.id);
      const foreseen = nearest(this.standIns, loosedAt);
      if (foreseen === undefined) continue;
      this.standIns.delete(foreseen);
      handed.set(spell.id, foreseen);
      if (this.spent.delete(foreseen)) this.spent.add(spell.id);
      const drawn = this.drawn.get(foreseen);
      if (drawn) this.drawn.set(spell.id, drawn);
    }
    for (const id of this.met) if (!theirs.some((spell) => spell.id === id)) this.met.delete(id);
    return handed;
  }

  /** The spells to draw this frame, `seconds` after the last, from those the room said (`said`): the player's own orbs
   *  set where the page foresees them, each with the foe it makes for, and those it foresees loosed before the room's
   *  word on them; the places of those, by number; and each own orb the room has now spoken of that takes over one
   *  the page foresaw, by the room's number. */
  frame(
    fight: Fighting,
    said: readonly KeptSpell[],
    seconds: number,
  ): { spells: KeptSpell[]; places: Map<number, Point>; handed: Map<number, number> } {
    if (fight.joins !== this.joins) {
      // Another room: nothing of the last one's orbs holds.
      this.joins = fight.joins;
      this.met.clear();
      this.standIns.clear();
      this.spent.clear();
    }
    const handed = this.handOver(
      fight,
      said.filter((spell) => spell.kind === SPELLS.orb && spell.caster === fight.player),
    );
    // Those still to come, each keeping its number from the frames before, so it is drawn on as one orb.
    const before = this.standIns;
    this.standIns = new Map();
    const foreseen: KeptSpell[] = [];
    const predicted = fight.roomTick + fight.ticksAhead;
    // What the orbs are steered by, built once a frame and only if one is stepped.
    let built: Steering | null | undefined;
    const steering = () => (built === undefined ? (built = steeringOf(fight)) : built);
    for (const { tick, orb, art } of ownLoosings(fight, steering).loosings) {
      const id = nearest(before, tick) ?? FORESEEN_IDS - tick;
      before.delete(id);
      this.standIns.set(id, tick);
      const heads: Point = [orb.at[0] + orb.velocity[0], orb.at[1] + orb.velocity[1], orb.at[2] + orb.velocity[2]];
      const age = predicted - tick;
      const [kind, caster, seeks] = [SPELLS.orb, fight.player, orb.seeks];
      foreseen.push({ id, kind, caster, art, at: orb.at, heads, seeks, age, life: orbLife(art), radius: 0 });
    }
    for (const id of this.spent)
      if (!this.standIns.has(id) && !said.some((spell) => spell.id === id)) this.spent.delete(id);
    const places = new Map<number, Point>();
    // An orb foreseen spent ends on the screen then, and stays gone while the room's word on it comes.
    const shown = (spell: KeptSpell, from?: number): KeptSpell[] => {
      if (this.spent.has(spell.id)) return [];
      const drawn = this.place(fight, spell, seconds, steering, from);
      if (!drawn) return [spell];
      places.set(spell.id, drawn.at);
      if (!drawn.spent) return [{ ...spell, seeks: drawn.seeks }];
      // Its last frame, where the room's rule spends it: the frame after, its end is drawn there, a burst unless its
      // life ran out.
      this.spent.add(spell.id);
      const age = drawn.spent === 'time' ? spell.life : Math.min(spell.age, spell.life - 3);
      return [{ ...spell, at: drawn.at, seeks: drawn.seeks, age }];
    };
    const spells = [
      ...said.flatMap((spell) => shown(spell)),
      ...foreseen.flatMap((spell) => shown(spell, this.standIns.get(spell.id))),
    ];
    return { spells, places, handed };
  }

  /** Lets go every orb not in `present`. */
  keep(present: ReadonlySet<number>): void {
    for (const id of this.drawn.keys()) if (!present.has(id)) this.drawn.delete(id);
    for (const id of this.foreseen.keys()) if (!present.has(id)) this.foreseen.delete(id);
  }
}
