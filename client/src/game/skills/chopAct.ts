// Forestry's act, the woodaxe at a tree, after DFO's chop: a ring shrinks round the crosshair onto the notch and past
// it, again and again, and starts again after every chop. A chop (attack) while the ring stands within the band about
// the notch is a clean cut, worth two; the tree is down at five. Clean when every chop was.
import { type Beat, Swing } from './swing.ts';

export const CHOP = {
  /** The chops' worth a tree takes. */
  need: 5,
  /** The ring's size, in the notch's radii: from three times it down onto it in 0.9 s, and on to half of it. */
  ringFrom: 3,
  ringTo: 0.5,
  toNotchS: 0.9,
  /** The band a clean cut stands in, a share of the notch's radius either side of it, at level 0 and at 100. */
  bandLeast: 0.12,
  bandMost: 0.2,
} as const;

/** The band at a skill's `level` (0 to 100): 12% of the notch at 0, widening to 20% at 100. */
export const ringBand = (level: number): number =>
  CHOP.bandLeast + ((CHOP.bandMost - CHOP.bandLeast) * Math.max(0, Math.min(100, level))) / 100;
/** The ring's size `seconds` into a pass, in the notch's radii. */
export const ringAt = (seconds: number): number => CHOP.ringFrom - ((CHOP.ringFrom - 1) * seconds) / CHOP.toNotchS;
/** How long a pass lasts, from three times the notch to half of it, before the ring starts again. */
export const RING_PASS_S = (CHOP.toNotchS * (CHOP.ringFrom - CHOP.ringTo)) / (CHOP.ringFrom - 1);

export class ChopAct {
  readonly band: number;
  readonly swing = new Swing();
  /** The chops' worth so far, the chops, and the clean cuts among them. */
  points = 0;
  chops = 0;
  cuts = 0;
  /** Whether the last chop was a clean cut. */
  lastClean = false;
  /** Seconds into the ring's pass. */
  private pass = 0;

  constructor(level: number) {
    this.band = ringBand(level);
  }

  /** The ring's size now, in the notch's radii. */
  get ring(): number {
    return ringAt(this.pass);
  }

  /** Whether the ring stands in the band now, so a chop now is a clean cut. */
  get inBand(): boolean {
    return Math.abs(this.ring - 1) <= this.band;
  }

  get done(): boolean {
    return this.points >= CHOP.need;
  }

  /** Every chop a clean cut. */
  get clean(): boolean {
    return this.chops > 0 && this.cuts === this.chops;
  }

  /** One frame of `seconds`, attack pressed in it or not. The swing under way runs on past the end, its blow
   *  landing. */
  step(seconds: number, press: boolean): Beat[] {
    const beats: Beat[] = this.swing.step(seconds) ? ['land'] : [];
    if (this.done) return beats;
    this.pass = (this.pass + Math.max(0, seconds)) % RING_PASS_S;
    if (!press || this.swing.busy) return beats;
    const clean = this.inBand;
    this.swing.begin();
    [this.chops, this.points, this.lastClean] = [this.chops + 1, this.points + (clean ? 2 : 1), clean];
    if (clean) this.cuts += 1;
    this.pass = 0;
    beats.push('swing', ...(clean ? (['clean'] as const) : []), ...(this.done ? (['done'] as const) : []));
    return beats;
  }
}
