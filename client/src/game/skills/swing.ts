// A tool's blow, as the chop's and the strike's acts swing it: one blow a swing, a press while one is under way
// counting nothing, and its blow landing on the hit frame as a weapon's does.
import { TOOL_LANDS } from '../../firstperson/toolPictures.ts';

/** How long a tool's swing lasts, seconds: DFO's acts' one blow a swing. */
export const SWING_S = 0.45;
/** When a swing's blow lands, seconds into it. */
export const LANDS_S = SWING_S * TOOL_LANDS;

/** What happened in an act's frame, for its sounds and its view: a blow swung, one landed, a clean blow (a clean cut,
 *  a strike on the glint), the reap bruised, and the act's count reached. */
export type Beat = 'swing' | 'land' | 'clean' | 'bruise' | 'done';

export class Swing {
  /** Seconds into the swing under way; null with none. */
  private time: number | null = null;

  /** Whether a swing is under way, so a press now counts nothing. */
  get busy(): boolean {
    return this.time !== null;
  }

  /** How far through its swing the blow under way is, 0 to 1; null with none. */
  get share(): number | null {
    return this.time === null ? null : this.time / SWING_S;
  }

  begin(): void {
    this.time = 0;
  }

  /** Moves the swing on `seconds`: answers whether its blow landed in them. A swing that runs out frees the hand. */
  step(seconds: number): boolean {
    if (this.time === null) return false;
    const before = this.time;
    this.time += Math.max(0, seconds);
    const landed = before < LANDS_S && this.time >= LANDS_S;
    if (this.time >= SWING_S) this.time = null;
    return landed;
  }
}
