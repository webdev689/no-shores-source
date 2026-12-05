// A tool's swing, as the acts swing it: one blow a swing, a press while one is under way counting nothing, and the
// axe's and the pick's blow landing on the hit frame as a weapon's does.
import { TOOL_LANDS } from '../../firstperson/toolPictures.ts';

/** How long the axe's and the pick's swing lasts, seconds: DFO's acts' one blow a swing. */
export const SWING_S = 0.45;
/** When their blow lands, seconds into it. */
export const LANDS_S = SWING_S * TOOL_LANDS;

/** What happened in an act's frame, for its sounds and its view: a blow swung, one landed on the work, a clean blow (in
 *  the cut, in the crack), the tree creaking at half its chops, the patch bruised, and the work done as its last blow
 *  lands. */
export type Beat = 'swing' | 'land' | 'clean' | 'creak' | 'bruise' | 'done';

export class Swing {
  readonly seconds: number;
  /** Seconds into the swing under way; null with none. */
  private time: number | null = null;

  constructor(seconds = SWING_S) {
    this.seconds = seconds;
  }

  /** Whether a swing is under way, so a press now counts nothing. */
  get busy(): boolean {
    return this.time !== null;
  }

  /** How far through its swing the blow under way is, 0 to 1; null with none. */
  get share(): number | null {
    return this.time === null ? null : this.time / this.seconds;
  }

  begin(): void {
    this.time = 0;
  }

  /** Moves the swing on `seconds`: answers whether its blow landed in them. A swing that runs out frees the hand. */
  step(seconds: number): boolean {
    if (this.time === null) return false;
    const before = this.time;
    this.time += Math.max(0, seconds);
    const lands = this.seconds * TOOL_LANDS;
    const landed = before < lands && this.time >= lands;
    if (this.time >= this.seconds) this.time = null;
    return landed;
  }
}
