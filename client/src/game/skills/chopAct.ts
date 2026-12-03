// Forestry's act, the woodaxe at a tree, after DFO's chop: each chop lands where the look meets the trunk.
// The first on the wood opens the cut there and counts two; one in the cut (near its height and its side) deepens it
// and counts two; one elsewhere on the wood counts one; one at the air counts nothing. The tree creaks at half its
// chops and falls as the last lands. Clean when every chop was in the cut. Care, never timing.
import { type TrunkContact, type Vec3, turnBetween } from './contact.ts';
import { type Beat, Swing } from './swing.ts';

export const CHOP = {
  /** The chops' worth a tree takes: DFO's for its commonest trees. */
  need: 5,
  /** How near the cut's height a chop still lands in it, metres, at level 0 and at 100; and how far round the trunk,
   *  radians. */
  notchLeast: 0.16,
  notchMost: 0.26,
  arc: 1,
  /** Where on the trunk a chop lands, metres up it, and how far from the eye it reaches. */
  low: 0.15,
  high: 2.4,
  reach: 4.5,
  /** How much wider than the trunk the axe's edge meets it, metres. */
  bark: 0.06,
  /** The share of its chops at which the tree creaks. */
  creakAt: 0.5,
} as const;

/** The cut on the trunk, once opened: how high up it and how far round it (radians from north). */
export interface Cut {
  readonly height: number;
  readonly bearing: number;
}

/** How near the cut's height a chop still lands in it at a skill's `level` (0 to 100), metres. */
export const notchReach = (level: number): number =>
  CHOP.notchLeast + ((CHOP.notchMost - CHOP.notchLeast) * Math.max(0, Math.min(100, level))) / 100;

/** Whether a blow at `contact` lands in `cut`, `reach` metres of height either way. */
export const inCut = (cut: Cut, contact: TrunkContact, reach: number): boolean =>
  contact.on && Math.abs(contact.height - cut.height) <= reach && turnBetween(contact.bearing, cut.bearing) <= CHOP.arc;

export class ChopAct {
  readonly reach: number;
  readonly swing = new Swing();
  /** The chops' worth so far, the chops, those in the cut, and the swings at the air. */
  points = 0;
  chops = 0;
  cuts = 0;
  misses = 0;
  /** The swings landed, at the air too. */
  landings = 0;
  /** The cut once the first chop opened it, and how deep the landed blows have cut it, 0 to 1. */
  cut: Cut | null = null;
  depth = 0;
  /** The last chop: in the cut, elsewhere on the wood, or at the air; and the point it was aimed at. */
  last: 'clean' | 'plain' | 'miss' | null = null;
  struck: Vec3 | null = null;
  /** Where the look meets the trunk now. */
  contact: TrunkContact | null = null;
  creaked = false;

  constructor(level: number) {
    this.reach = notchReach(level);
  }

  get done(): boolean {
    return this.points >= CHOP.need;
  }

  /** Every chop in the cut. */
  get clean(): boolean {
    return this.chops > 0 && this.cuts === this.chops;
  }

  /** Whether a chop now would land in the cut, or open it. */
  get inBand(): boolean {
    return !!this.contact?.on && (!this.cut || inCut(this.cut, this.contact, this.reach));
  }

  /** One frame of `seconds`, attack pressed in it or not, the look meeting the trunk at `contact`. The swing under way
   *  runs on past the end, its blow landing. */
  step(seconds: number, press: boolean, contact: TrunkContact): Beat[] {
    const beats = this.swing.step(seconds) ? this.landed() : [];
    if (this.done) return beats;
    this.contact = contact;
    if (!press || this.swing.busy) return beats;
    this.swing.begin();
    [this.struck, this.last] = [contact.point, contact.on ? 'plain' : 'miss'];
    beats.push('swing');
    if (!contact.on) {
      this.misses += 1;
      return beats;
    }
    const clean = !this.cut || inCut(this.cut, contact, this.reach);
    this.cut ??= { height: contact.height, bearing: contact.bearing };
    [this.chops, this.points, this.cuts] = [this.chops + 1, this.points + (clean ? 2 : 1), this.cuts + (clean ? 1 : 0)];
    if (clean) this.last = 'clean';
    return beats;
  }

  /** The blow under way lands: on the wood it deepens the cut, creaks the tree once past half, and fells it last. */
  private landed(): Beat[] {
    this.landings += 1;
    if (this.last === 'miss' || this.last === null) return [];
    this.depth = Math.min(1, this.points / CHOP.need);
    const beats: Beat[] = ['land', ...(this.last === 'clean' ? (['clean'] as const) : [])];
    if (this.done) return [...beats, 'done'];
    if (!this.creaked && this.points >= CHOP.need * CHOP.creakAt) {
      this.creaked = true;
      beats.push('creak');
    }
    return beats;
  }
}
