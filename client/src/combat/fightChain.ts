// The player's swings as they chain, and the buttons that reach the rules each press, kept apart from the fight.

/** The six strokes, as the combat crate numbers them. */
export const STROKES = [1, 2, 3, 4, 5, 6] as const;
/** The player's strokes in the order their swings chain, each drawn differently: the side cut,
 *  the overhead and the thrust (the combat crate's left, down and up). */
export const CHAIN = [3, 1, 6] as const;
/** Ticks without a swing (a second, at the room's 60 a second) after which the chain starts over at its first. */
export const CHAIN_RESTS = 60;

/** The stroke a swing takes in the chain after `last` (from the chain's first with none): the next that reaches the
 *  soft lock's target (`reaching`), passing over those that do not; else the first that reaches. */
export function chained(last: number | null, reaching: readonly number[]): number {
  const from = CHAIN.findIndex((stroke) => stroke === last);
  for (let step = 1; step <= CHAIN.length; step++) {
    const stroke = CHAIN[(from + step) % CHAIN.length] ?? CHAIN[0];
    if (reaching.includes(stroke)) return stroke;
  }
  return reaching[0] ?? CHAIN[0];
}

/** The strokes, 1 to 6, whose reach (`reach`, feet to a body's middle) takes in a target `apart` metres away; all six
 *  with no target, or when none reaches it. */
export function strokesReaching(apart: number | null, reach: (stroke: number) => number): number[] {
  const reaching = apart === null ? [] : STROKES.filter((stroke) => reach(stroke) >= apart);
  return reaching.length > 0 ? reaching : [...STROKES];
}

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
