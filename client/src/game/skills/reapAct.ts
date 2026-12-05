// Gathering's act, the sickle at a patch, after DFO's reap: one plant a swing, the uncut one nearest where
// the look meets the ground, by attack or with Use held; let go, it waits. Each plant goes under as it is reaped. Only
// a step harms the patch: once the feet have moved from where they stood as it began, a foot among the uncut plants
// bruises it. Clean when unbruised.
import { type PatchContact, type Vec3, nearestOnGround } from './contact.ts';
import { type Beat, Swing } from './swing.ts';

export const REAP = {
  /** How long the sickle takes over a plant, seconds. */
  swingS: 0.42,
  /** How near an uncut plant a foot bruises the patch, and how far the feet move before they count, metres. */
  trampleM: 0.32,
  stepM: 0.15,
  /** How far along the ground the look meets the patch, metres. */
  lookM: 6,
  /** Where on a plant the sickle's hook takes it, metres up its stems. */
  hookUpM: 0.27,
} as const;

/** How far under the ground a reaped plant is sunk past its own height, metres. */
export const PLANT_SUNK_M = 1;

export class ReapAct {
  readonly plants: number;
  readonly swing = new Swing(REAP.swingS);
  /** The plants reaped, by their numbers in the patch, in the order cut. */
  readonly down: number[] = [];
  bruised = false;
  /** The uncut plant the look is nearest now; -1 for none. */
  looking = -1;
  /** Where the last plant reaped stood. */
  struck: Vec3 | null = null;
  /** Where the feet stood as the act began, and whether they have stepped since. */
  private from: Vec3 | null = null;
  private stepped = false;

  constructor(plants: number) {
    this.plants = plants;
  }

  get done(): boolean {
    return this.down.length >= this.plants;
  }

  get clean(): boolean {
    return this.done && !this.bruised;
  }

  /** One frame of `seconds`, attack pressed in it or Use held, the patch as the eye stands over it. */
  step(seconds: number, press: boolean, held: boolean, contact: PatchContact): Beat[] {
    this.swing.step(seconds);
    if (this.done) return [];
    const { feet, places } = contact;
    this.from ??= feet;
    if (Math.hypot(feet[0] - this.from[0], feet[1] - this.from[1]) >= REAP.stepM) this.stepped = true;
    const standing = places.map((place, index) => (this.down.includes(index) ? null : place));
    const beats: Beat[] = [];
    const underfoot = (place: Vec3 | null) =>
      !!place && Math.hypot(place[0] - feet[0], place[1] - feet[1]) < REAP.trampleM;
    if (!this.bruised && this.stepped && standing.some(underfoot)) {
      this.bruised = true;
      beats.push('bruise');
    }
    this.looking = nearestOnGround(contact.look, standing);
    if (this.swing.busy || !(press || held) || this.looking < 0) return beats;
    const plant = places[this.looking];
    this.swing.begin();
    this.down.push(this.looking);
    this.struck = plant ?? null;
    // The hook bites as it is swung: the plant goes under now.
    beats.push('swing', 'land', ...(this.done ? (['done'] as const) : []));
    return beats;
  }
}
