// What the world sounds of the Arts' spells (`worldSounds.ts`): each as it first appears, an Anima's release once a
// cast, a Tempest orb bursting on what it sought, an Anima's end, the player's own orbs as the page looses them, and
// Dusk Daggers whirling while they are out and cutting the enemies in their ring.
import { SPELLS } from '../network/artMessages.ts';
import { recorded } from '../soundSamples.ts';
import { Fighting } from './fighting.ts';
import { SAME_ORB_TICKS, ownLoosed } from './ownOrbs.ts';
import { DAGGERS_CUES, animaEndCue, isAnima, orbBurst, spellCues } from './worldCues.ts';
import { seenFighter } from './seenFighters.ts';
import type { KeptSpell } from './spellEffects.ts';
import { CHEST_M, DAGGER_EVERY_TICKS } from './spellPlaces.ts';
import type { HeardFight } from './worldSounds.ts';

type Point = readonly [number, number, number];

/** A shot or spell first seen within this many ticks of its start is heard starting. */
export const FRESH_TICKS = 10;
/** An Anima's release is heard once a caster in this long (seconds): a Tempest's later orbs are the same cast. */
const ONE_RELEASE_S = 2;
/** An own orb's foreseen loosing is kept this long (ticks) behind the room's word, to know its word when it comes. */
const FORGET_CUED_TICKS = 120;
/** An Anima gone within this many ticks of its life's end, its age run on from the word that last moved it, has run
 *  its time: a server stalled behind sends its words late and bunched, and a page's slow frame hears them so. */
const ENDING_TICKS = 2;
/** A Dusk Daggers' strike is heard cutting an enemy standing within this height of its ring (metres). */
const DAGGERS_HEIGHT_M = 2;
/** The player's own Animas that hold them, by kind and the status that holds them. */
const OWN_HELD = [
  [SPELLS.tempest, 'tempest'],
  [SPELLS.shadowLashes, 'lashes'],
] as const;

/** A spell as last heard, with the page's clock when its age last moved, and how a cue is heard. */
interface Heard {
  readonly kind: number;
  readonly caster: number;
  readonly at: Point;
  readonly age: number;
  readonly life: number;
  readonly since: number;
}
type Hear = (cue: string | null, at: Point, key: number | null) => void;

/** The spells heard over a fight's frames, and what is kept between them to hear each once. */
export class SpellSounds {
  private readonly spells = new Map<number, Heard>();
  private readonly released = new Map<number, number>();
  /** The player's own orbs heard as the page foresaw them leave the hand, by the room tick each was loosed at. */
  private cued: number[] = [];
  /** The player's own Animas that hold them, by kind: the time left of each as the page last predicted it and the
   *  room's spell of it last held out; and by the room's number, those heard ending as the page ended them, heard so
   *  once however a kill keeps them longer after. */
  private readonly held = new Map<number, number>();
  private readonly ownOut = new Map<number, number>();
  private readonly ownEnded = new Set<number>();
  /** Each Dusk Daggers' ring by the room's number: the last of its strikes heard. */
  private readonly strikes = new Map<number, number>();
  /** The room all this is of: another room's spells and ticks start again. */
  private joins = Number.NaN;

  /** Each spell as it first appears, an Anima's release once a cast, a Tempest orb bursting on what it sought, and an
   *  Anima's end. The player's own orbs the page foresees (a fight it steps) are heard as they leave the raised hand,
   *  each once: the room's word on one plays no second cue. */
  frame(fight: HeardFight, clock: number, hear: (cue: string | null, at: Point, key: number | null) => void): void {
    if (fight.joins !== undefined && fight.joins !== this.joins) {
      // Another room: what the last one held goes unheard.
      this.joins = fight.joins;
      this.cued = [];
      for (const kept of [this.spells, this.held, this.ownOut, this.ownEnded, this.strikes]) kept.clear();
    }
    const own = fight instanceof Fighting ? ownLoosed(fight) : null;
    const cued = (tick: number) => this.cued.some((each) => Math.abs(each - tick) <= SAME_ORB_TICKS);
    for (const { tick, at } of own?.loosed ?? []) {
      if (cued(tick)) continue;
      this.cued.push(tick);
      for (const cue of spellCues(SPELLS.orb, recorded)) hear(cue, at, fight.player);
    }
    if (own) this.cued = this.cued.filter((tick) => tick >= own.roomTick - FORGET_CUED_TICKS);
    const present = fight.spells.spells;
    for (const [id, spell] of present) {
      const known = this.spells.has(id);
      const was = this.spells.get(id);
      const since = was && was.age === spell.age ? was.since : clock;
      this.spells.set(id, {
        kind: spell.kind,
        caster: spell.caster,
        at: spell.at,
        age: spell.age,
        life: spell.life,
        since,
      });
      if (known || spell.age > FRESH_TICKS) continue;
      if (own && spell.kind === SPELLS.orb && spell.caster === fight.player && cued(own.roomTick - spell.age)) continue;
      if (spell.kind === SPELLS.crack && spell.caster === fight.player) continue;
      if (isAnima(spell.kind)) {
        if (clock - (this.released.get(spell.caster) ?? -Infinity) < ONE_RELEASE_S) continue;
        this.released.set(spell.caster, clock);
        if (this.released.size > 64)
          for (const [each, when] of this.released) if (clock - when >= ONE_RELEASE_S) this.released.delete(each);
      }
      for (const cue of spellCues(spell.kind, recorded)) hear(cue, spell.at, spell.caster);
    }
    this.ownEnds(fight, present, hear);
    this.daggers(fight, present, hear);
    for (const [id, last] of this.spells)
      if (!present.has(id)) {
        this.spells.delete(id);
        if (orbBurst(last.kind, last.age, last.life)) hear('spell.orb', last.at, null);
        if (this.ended(fight, present, id, last, clock)) hear(animaEndCue(last.kind), last.at, null);
        this.ownEnded.delete(id);
      }
  }

  /** The player's own Tempest or Lashes heard ending as the page ends it, where they stand, once the room has held it
   *  out: the room's word on its end adds nothing. One the room never held (a cast it refused) ends unheard. */
  private ownEnds(fight: HeardFight, present: ReadonlyMap<number, KeptSpell>, hear: Hear): void {
    const own = fight.own;
    for (const [kind, status] of OWN_HELD) {
      const left = own?.statuses?.[status] ?? 0;
      const was = this.held.get(kind) ?? 0;
      this.held.set(kind, left);
      for (const [id, spell] of present)
        if (spell.kind === kind && spell.caster === fight.player) this.ownOut.set(kind, id);
      const out = this.ownOut.get(kind);
      if (!own || was <= 0 || left > 0 || out === undefined || this.ownEnded.has(out)) continue;
      this.ownEnded.add(out);
      hear(animaEndCue(kind), [own.x, own.y, own.z + CHEST_M], fight.player);
    }
  }

  /** Dusk Daggers while out: a whirl at each of the ring's strikes, every half second from its first tick, and a cut
   *  where a strike finds a living enemy inside it, as the room strikes them. A ring first seen past a strike's first
   *  ticks is heard from its next. Each stays silent until the owner picks its sound. */
  private daggers(fight: HeardFight, present: ReadonlyMap<number, KeptSpell>, hear: Hear): void {
    for (const id of this.strikes.keys()) if (!present.has(id)) this.strikes.delete(id);
    for (const [id, spell] of present) {
      if (spell.kind !== SPELLS.duskDaggers) continue;
      const strike = Math.floor(spell.age / DAGGER_EVERY_TICKS);
      const heard = this.strikes.get(id) ?? (spell.age % DAGGER_EVERY_TICKS <= FRESH_TICKS ? strike - 1 : strike);
      this.strikes.set(id, strike);
      if (strike <= heard) continue;
      hear(DAGGERS_CUES.whirl, spell.at, spell.caster);
      const [x, y, z] = spell.at;
      const cuts = [...fight.foes.values()].some(
        ({ arrival, view }) =>
          !arrival &&
          view.action.kind !== 'dead' &&
          Math.hypot(view.x - x, view.y - y) <= spell.radius &&
          Math.abs(view.z - z) <= DAGGERS_HEIGHT_M,
      );
      if (cuts) hear(DAGGERS_CUES.hit, spell.at, spell.caster);
    }
  }

  /** Whether an Anima gone from the room's word ended, so its end is heard: its time run out, or its caster struck
   *  dead; never one a recast replaced (the caster's same Anima there anew), nor the player's own the page has ended
   *  already. */
  private ended(
    fight: HeardFight,
    present: ReadonlyMap<number, KeptSpell>,
    id: number,
    last: Heard,
    clock: number,
  ): boolean {
    const { kind, caster } = last;
    if (animaEndCue(kind) === null) return false;
    if ([...present.values()].some((spell) => spell.kind === kind && spell.caster === caster)) return false;
    if (this.ownEnded.has(id)) return false;
    const other = fight.others.get(caster);
    const dead =
      caster === fight.player
        ? fight.standing.kind === 'dead' || fight.own?.action.kind === 'dead'
        : other?.standing.kind === 'dead' || (!!other?.fighter && seenFighter(other.fighter).action.kind === 'dead');
    const age = last.age + Math.round((clock - last.since) * 60);
    return dead || age >= last.life - ENDING_TICKS;
  }
}
