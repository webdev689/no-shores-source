// On a phone, the story's sea fight teaches its touches, as the PC's key strip does, which a phone does not show: the
// guns held to aim, dragged to turn and a finger lifted to fire, then the stick that steers and sets the sails, and
// then nothing more.
import { PHONE } from '../../player/phone.ts';

/** What the lesson says at each of its steps. */
export const SEA_LESSON = {
  aim: 'Hold anywhere to aim the guns',
  fire: 'Drag to turn them, lift to fire',
  steer: 'The stick steers and sets the sails',
} as const;

/** How long the stick's words stand once the guns have fired, seconds. */
const STEER_S = 6;

type Taught = keyof typeof SEA_LESSON | 'done';

export class SeaLesson {
  private step: Taught = 'aim';
  private since = 0;

  /** The words this frame, the guns `aiming` or not, `seconds` since the last; null off a phone and once it is done. */
  frame(aiming: boolean, seconds: number): string | null {
    if (!PHONE.on) return null;
    if (this.step === 'aim' && aiming) this.step = 'fire';
    else if (this.step === 'fire' && !aiming) [this.step, this.since] = ['steer', 0];
    else if (this.step === 'steer' && (this.since += seconds) >= STEER_S) this.step = 'done';
    return this.step === 'done' ? null : SEA_LESSON[this.step];
  }
}
