// What the world sounds of the Arts' spells (`worldSounds.ts`): each as it first appears, an Anima's release once a
// cast, a Tempest orb bursting on what it sought, an Anima's end, and the player's own orbs as the page looses them.
import { SPELLS } from '../network/artMessages.ts';
import { recorded } from '../soundSamples.ts';
import { Fighting } from './fighting.ts';
import { SAME_ORB_TICKS, ownLoosed } from './ownOrbs.ts';
import { animaEndCue, isAnima, orbBurst, spellCues } from './worldCues.ts';
import { seenFighter } from './seenFighters.ts';
import type { KeptSpell } from './spellEffects.ts';
import { CHEST_M } from './spellPlaces.ts';
import type { HeardFight } from './worldSounds.ts';

type Point = readonly [number, number, number];

/** A shot or spell first seen within this many ticks of its start is heard starting. */
export const FRESH_TICKS = 10;
/** An Anima's release is heard once a caster in this long (seconds): a Tempest's later orbs are the same cast. */
const ONE_RELEASE_S = 2;
/** An own orb's foreseen loosing is kept this long (ticks) behind the room's word, to know its word when it comes. */
const FORGET_CUED_TICKS = 120;
/** An Anima last heard within this many ticks of its life's end has run its time: the room's words come a few ticks
 *  apart. */
const ENDING_TICKS = 6;
/** The player's own Animas that hold them, by kind and the status that holds them. */
const OWN_HELD = [
  [SPELLS.tempest, 'tempest'],
  [SPELLS.shadowLashes, 'lashes'],
] as const;

/** A spell as last heard, and how a cue is heard. */
interface Heard {
  readonly kind: number;
  readonly caster: number;
  readonly at: Point;
  readonly age: number;
  readonly life: number;
}
type Hear = (cue: string | null, at: Point, key: number | null) => void;

/** The spells heard over a fight's frames, and what is kept between them to hear each once. */
export class SpellSounds {
  private readonly spells = new Map<number, Heard>();
  private readonly released = new Map<number, number>();
  /** The player's own orbs heard as the page foresaw them leave the hand, by the room tick each was loosed at. */
  private cued: number[] = [];
  /** The player's own Animas that hold them, by kind: the time left of each as the page last predicted it, those the
   *  room's word has held out, and those heard ending as the page ended them. */
  private readonly held = new Map<number, number>();
  private readonly ownOut = new Set<number>();
  private readonly ownEnded = new Set<number>();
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
      for (const kept of [this.spells, this.held, this.ownOut, this.ownEnded]) kept.clear();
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
      this.spells.set(id, { kind: spell.kind, caster: spell.caster, at: spell.at, age: spell.age, life: spell.life });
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
    for (const [id, last] of this.spells)
      if (!present.has(id)) {
        this.spells.delete(id);
        if (orbBurst(last.kind, last.age, last.life)) hear('spell.orb', last.at, null);
        if (this.ended(fight, present, last)) hear(animaEndCue(last.kind), last.at, null);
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
      if ([...present.values()].some((spell) => spell.kind === kind && spell.caster === fight.player))
        this.ownOut.add(kind);
      if (left > 0) this.ownEnded.delete(kind);
      if (!own || was <= 0 || left > 0 || !this.ownOut.has(kind)) continue;
      this.ownOut.delete(kind);
      this.ownEnded.add(kind);
      hear(animaEndCue(kind), [own.x, own.y, own.z + CHEST_M], fight.player);
    }
  }

  /** Whether an Anima gone from the room's word ended, so its end is heard: its time run out, or its caster struck
   *  dead; never one a recast replaced (the caster's same Anima there anew), nor the player's own the page has ended
   *  already. */
  private ended(fight: HeardFight, present: ReadonlyMap<number, KeptSpell>, last: Heard): boolean {
    const { kind, caster } = last;
    if (animaEndCue(kind) === null) return false;
    if ([...present.values()].some((spell) => spell.kind === kind && spell.caster === caster)) return false;
    if (caster === fight.player && this.ownEnded.has(kind)) return false;
    const other = fight.others.get(caster);
    const dead =
      caster === fight.player
        ? fight.standing.kind === 'dead' || fight.own?.action.kind === 'dead'
        : other?.standing.kind === 'dead' || (!!other?.fighter && seenFighter(other.fighter).action.kind === 'dead');
    return dead || last.age >= last.life - ENDING_TICKS;
  }
}
