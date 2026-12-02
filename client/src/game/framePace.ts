// How often the game draws: every frame the browser offers, or with a phone's battery saver at most 30 a second, the
// frames between skipped whole. Only the drawing slows: the rules step by the time that passed, the fingers and keys
// are heard at the next frame drawn, and the room's link runs on its own.

/** The most frames a second the battery saver draws. */
export const SAVER_FPS = 30;
/** How early, ms, a frame may come and still be drawn: a browser's frames wander a little off the screen's beat, and
 *  one a hair early must not wait a whole beat more. */
const EARLY_MS = 4;

/** Which of the browser's frames are drawn. */
export class FramePace {
  /** When the last frame drawn was offered, ms. */
  private last = Number.NEGATIVE_INFINITY;
  /** The browser's frames offered since the last drawn, and how many the last drawn one spanned: Auto's resolution
   *  hears a frame's time per frame offered, so the saver's own pace never reads as a slow GPU. */
  private offered = 0;
  beats = 1;

  /** Whether the frame the browser offers at `now` (ms, its clock) is drawn, at most `most` a second (every one where
   *  null). */
  take(now: number, most: number | null): boolean {
    this.offered += 1;
    if (most !== null && now - this.last < 1000 / most - EARLY_MS) return false;
    [this.last, this.beats, this.offered] = [now, this.offered, 0];
    return true;
  }
}
