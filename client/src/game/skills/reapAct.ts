// Gathering's act, the sickle at a plant, after DFO's steady hand: Use held through the reap. Turning the view or
// moving from where it began bruises it, so it is not clean; letting go before the end stops it, nothing lost.
import type { Beat } from './swing.ts';

export const REAP = {
  /** How long Use is held through a reap, seconds. */
  holdS: 2.5,
  /** How far the view may turn, degrees either way, and the body move, metres, before the reap is bruised. */
  turnDeg: 3,
  moveM: 0.25,
} as const;

/** Where the reaper stands and looks: the ground's metres (x east, y south) and the view's bearing and tilt,
 *  degrees. */
export interface Reaper {
  readonly at: readonly [number, number];
  readonly yaw: number;
  readonly pitch: number;
}

/** The shortest turn between two bearings, degrees. */
const turnOf = (from: number, to: number): number => Math.abs(((((to - from) % 360) + 540) % 360) - 180);

export class ReapAct {
  /** Seconds held so far. */
  held = 0;
  bruised = false;
  /** Use let go before the end. */
  letGo = false;
  private from: Reaper | null = null;

  get done(): boolean {
    return this.held >= REAP.holdS;
  }

  get clean(): boolean {
    return this.done && !this.bruised;
  }

  /** One frame of `seconds`, Use `held` or not, the reaper standing as `reaper` says. */
  step(seconds: number, held: boolean, reaper: Reaper): Beat[] {
    if (this.done || this.letGo) return [];
    if (!held) {
      this.letGo = true;
      return [];
    }
    this.from ??= reaper;
    const turned = Math.max(turnOf(this.from.yaw, reaper.yaw), Math.abs(reaper.pitch - this.from.pitch));
    const moved = Math.hypot(reaper.at[0] - this.from.at[0], reaper.at[1] - this.from.at[1]);
    const beats: Beat[] = [];
    if (!this.bruised && (turned > REAP.turnDeg || moved > REAP.moveM)) {
      this.bruised = true;
      beats.push('bruise');
    }
    this.held += Math.max(0, seconds);
    if (this.done) beats.push('done');
    return beats;
  }
}
