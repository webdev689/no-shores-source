// Quarrying's act, the pickaxe at a rock, after DFO's strike: each strike lands where the look meets the
// rock, which cracks from its heart and spreads as it is worked. A strike in the crack (near the heart, a reach that
// grows as the crack spreads) counts two; one elsewhere on the rock counts one; one at the air counts nothing. The rock
// breaks as the last lands. Clean when every strike was in the crack. Care, never timing.
import type { RockContact, Vec3 } from './contact.ts';
import { type Beat, Swing } from './swing.ts';

export const STRIKE = {
  /** The strikes' worth a rock takes: DFO's for its commonest veins. */
  need: 4,
  /** How far from the heart a strike lands in the crack, degrees as the eye sees it: so far at first, so much more as
   *  the crack spreads, and a master's (level 100) the wider by `master`. */
  crackDeg: 2.5,
  growDeg: 5,
  master: 1.3,
} as const;

/** How far from the heart a strike lands in the crack after `share` of the work, degrees, at a skill's `level`. */
export const crackReach = (share: number, level: number): number =>
  (STRIKE.crackDeg + STRIKE.growDeg * Math.max(0, Math.min(1, share))) * (level >= 100 ? STRIKE.master : 1);

export class StrikeAct {
  readonly level: number;
  readonly swing = new Swing();
  /** The strikes' worth so far, the strikes, those in the crack, and the swings at the air. */
  points = 0;
  strikes = 0;
  inCrack = 0;
  misses = 0;
  /** The swings landed, at the air too. */
  landings = 0;
  /** How far the landed blows have spread the crack, 0 to 1. */
  opened = 0;
  /** The last strike: in the crack, elsewhere on the rock, or at the air; and the point it was aimed at. */
  last: 'clean' | 'plain' | 'miss' | null = null;
  struck: Vec3 | null = null;
  /** Where the look meets the rock now. */
  contact: RockContact | null = null;

  constructor(level: number) {
    this.level = level;
  }

  get done(): boolean {
    return this.points >= STRIKE.need;
  }

  /** Every strike in the crack. */
  get clean(): boolean {
    return this.strikes > 0 && this.inCrack === this.strikes;
  }

  /** How far from the heart a strike lands in the crack now, degrees. */
  get reach(): number {
    return crackReach(Math.min(1, this.points / STRIKE.need), this.level);
  }

  /** Whether a strike now would land in the crack. */
  get inBand(): boolean {
    return !!this.contact?.on && this.contact.off <= this.reach;
  }

  /** One frame of `seconds`, attack pressed in it or not, the look meeting the rock at `contact`. The swing under way
   *  runs on past the end, its blow landing. */
  step(seconds: number, press: boolean, contact: RockContact): Beat[] {
    const beats = this.swing.step(seconds) ? this.landed() : [];
    if (this.done) return beats;
    this.contact = contact;
    if (!press || this.swing.busy) return beats;
    const clean = this.inBand;
    this.swing.begin();
    [this.struck, this.last] = [contact.point, contact.on ? (clean ? 'clean' : 'plain') : 'miss'];
    beats.push('swing');
    if (!contact.on) this.misses += 1;
    else
      [this.strikes, this.points, this.inCrack] = [
        this.strikes + 1,
        this.points + (clean ? 2 : 1),
        this.inCrack + (clean ? 1 : 0),
      ];
    return beats;
  }

  /** The blow under way lands: on the rock it spreads the crack, and breaks the rock last. */
  private landed(): Beat[] {
    this.landings += 1;
    if (this.last === 'miss' || this.last === null) return [];
    this.opened = Math.min(1, this.points / STRIKE.need);
    const beats: Beat[] = ['land', ...(this.last === 'clean' ? (['clean'] as const) : [])];
    return this.done ? [...beats, 'done'] : beats;
  }
}
