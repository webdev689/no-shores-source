// The moves a cast plays on a player's figure, by name, as the forge draws them: the cast itself, and each Anima's own
// (tools/forge/tools/sprite-forge/animas.py): Tempest's hover, the call to the sun, and the Shadow Lashes' cracks, each
// with its twin on the move where the forge draws one. Kept apart so the figures' worker reads them without the Arts.

export const CAST_MOVE = 'cast';
export const HOVER_MOVE = 'hover';
export const CALL_MOVE = 'suncall';
export const LASH_MOVES = { right: 'lashr', left: 'lashl' } as const;
/** The moves whose spark the forge draws in the caster's hand, recoloured to its Art's element: the cast's, and the
 *  hover's aimed palm. */
export const SPARK_MOVES: ReadonlySet<string> = new Set([CAST_MOVE, HOVER_MOVE]);
/** Every Anima move, by which a page knows another player's figure holds no weapon in it. */
export const ANIMA_MOVES: ReadonlySet<string> = new Set([
  HOVER_MOVE,
  CALL_MOVE,
  `${CALL_MOVE}walk`,
  LASH_MOVES.right,
  LASH_MOVES.left,
  `${LASH_MOVES.right}walk`,
  `${LASH_MOVES.left}walk`,
]);

/** Whether a figure shown in `anim` raises or throws an Anima from its left hand, `left` naming the hand its own move
 *  uses (a crack's; the hover's is the right): the cast standing in for an Anima's own move thrusts its spell out with
 *  the left, its right fist balancing at the hip. */
export const throwsLeft = (anim: string | undefined, left: boolean): boolean =>
  anim === CAST_MOVE || anim === `${CAST_MOVE}walk` || left;
