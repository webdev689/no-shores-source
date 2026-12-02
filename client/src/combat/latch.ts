// A fight's button whose every press reaches the rules.

/**
 * A button whose every press reaches the rules, which see a press as the button coming in: a press is in the next
 * tick's intent even if it was let go before that tick, and one made while the button was already in (the other
 * binding held) lets it out for a tick first.
 */
export class Latch {
  private queued = false;
  private was = false;

  press(): void {
    this.queued = true;
  }

  /** Whether the button is in this tick's intent, `held` the button now. */
  tick(held: boolean): boolean {
    let now = held;
    if (this.queued) {
      now = !this.was;
      this.queued = !now;
    }
    this.was = now;
    return now;
  }
}
