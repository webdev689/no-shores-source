// What the world sounds of the Arts' spells (`worldSounds.ts`): each as it first appears, an Anima's release once a
// cast, a Tempest orb bursting on what it sought, an Anima's end, and the player's own orbs as the page looses them.
import { SPELLS } from '../network/artMessages.ts';
import { recorded } from '../soundSamples.ts';
import { Fighting } from './fighting.ts';
import { SAME_ORB_TICKS, ownLoosed } from './ownOrbs.ts';
import { animaEndCue, isAnima, orbBurst, spellCues } from './worldCues.ts';
import type { HeardFight } from './worldSounds.ts';

type Point = readonly [number, number, number];

/** A shot or spell first seen within this many ticks of its start is heard starting. */
export const FRESH_TICKS = 10;
/** An Anima's release is heard once a caster in this long (seconds): a Tempest's later orbs are the same cast. */
const ONE_RELEASE_S = 2;
/** An own orb's foreseen loosing is kept this long (ticks) behind the room's word, to know its word when it comes. */
const FORGET_CUED_TICKS = 120;

/** The spells heard over a fight's frames, and what is kept between them to hear each once. */
export class SpellSounds {
  private readonly spells = new Map<number, { kind: number; at: Point; age: number; life: number }>();
  private readonly released = new Map<number, number>();
  /** The player's own orbs heard as the page foresaw them leave the hand, by the room tick each was loosed at, and the
   *  room they were of: another room's ticks start again. */
  private cued: number[] = [];
  private cuedJoins = Number.NaN;

  /** Each spell as it first appears, an Anima's release once a cast, a Tempest orb bursting on what it sought, and an
   *  Anima's end. The player's own orbs the page foresees (a fight it steps) are heard as they leave the raised hand,
   *  each once: the room's word on one plays no second cue. */
  frame(fight: HeardFight, clock: number, hear: (cue: string | null, at: Point, key: number | null) => void): void {
    const own = fight instanceof Fighting ? ownLoosed(fight) : null;
    if (fight instanceof Fighting && fight.joins !== this.cuedJoins) [this.cued, this.cuedJoins] = [[], fight.joins];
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
      this.spells.set(id, { kind: spell.kind, at: spell.at, age: spell.age, life: spell.life });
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
    for (const [id, last] of this.spells)
      if (!present.has(id)) {
        this.spells.delete(id);
        if (orbBurst(last.kind, last.age, last.life)) hear('spell.orb', last.at, null);
        hear(animaEndCue(last.kind), last.at, null);
      }
  }
}
