// The whistle that calls the player's horse, as the room hears it (crates/room/src/horses.rs): the mount key on foot
// with a horse worn begins it, the weapon put away; it lasts the room's two seconds while the player stands free, and
// moving, leaving the ground, a fight's action, a cast or a fall stops it, as the room stops its own. The room calls
// the horse once its own whistle ends; the page's only shows and sounds it.

/** How long a whistle lasts, seconds: the room's `WHISTLE_TICKS`. */
export const WHISTLE_SECONDS = 2;

/** A player's whistle: how far into it they are, and whether one began since the room was last told. */
export class Whistle {
  /** Seconds into the whistle; null while none sounds. */
  elapsed: number | null = null;
  private begun = false;

  /** Begins a whistle, unless one sounds; whether it began. */
  begin(): boolean {
    if (this.elapsed !== null) return false;
    [this.elapsed, this.begun] = [0, true];
    return true;
  }

  /** Whether a whistle began since this was last asked: the room is told of each once. */
  takeBegun(): boolean {
    const begun = this.begun;
    this.begun = false;
    return begun;
  }

  /** The whistle `seconds` on: run on while the player is `free`, else stopped; ended at its length. */
  frame(seconds: number, free: boolean): void {
    if (this.elapsed === null) return;
    const elapsed = this.elapsed + seconds;
    this.elapsed = free && elapsed < WHISTLE_SECONDS ? elapsed : null;
  }

  /** How far through it the whistle is, 0 to 1; null while none sounds. */
  get share(): number | null {
    return this.elapsed === null ? null : Math.min(1, this.elapsed / WHISTLE_SECONDS);
  }
}
