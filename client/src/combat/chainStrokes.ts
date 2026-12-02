// The swings' chain of strokes and which strokes reach a target, as the player's fight picks the next swing's.

export const STROKES = [1, 2, 3, 4, 5, 6] as const;
/** The player's strokes in the order their swings chain, each drawn differently: the side cut,
 *  the overhead and the thrust (the combat crate's left, down and up). */
export const CHAIN = [3, 1, 6] as const;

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
