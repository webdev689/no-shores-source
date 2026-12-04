// Where the Shadow Lashes hold their caster's hands while the drawn figure's own are not known, in body space (metres:
// to the right, ahead, up from the feet), as the forge's Anima moves pose them
// (tools/forge/tools/sprite-forge/animas.py): hanging at the hips at rest and carried through a crack's four keys
// (thrown back over the shoulder, brought over at the head, cracked out at the shoulder, followed through low), the
// left hand the right's mirror. The figure's frames, the lashes drawn from the hands and the first person's strike all
// read a crack's progress through the same breakpoints, its blow landing where the rules' swing strikes.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import type { Action } from '../rules/fighters.ts';
import { HASTE_TIMES } from './fightMoves.ts';

type Point = readonly [number, number, number];
type Body3 = readonly [right: number, ahead: number, up: number];

const tempest: { readonly hoverM?: number; readonly reach?: number } | undefined = arts.arts.find(
  (art) => art.key === 'storm',
)?.anima;
const lashes: { readonly reach?: number; readonly coneDegrees?: number } | undefined = arts.arts.find(
  (art) => art.key === 'shadow',
)?.anima;

/** How high a Tempest holds its caster over the ground (metres). */
export const HOVER_M = tempest?.hoverM ?? 0;
/** How far a lash cracks out (metres), and half the cone it strikes in (radians). */
export const LASH_REACH_M = lashes?.reach ?? 0;
export const LASH_HALF_CONE = ((lashes?.coneDegrees ?? 0) * Math.PI) / 360;
/** The raised hand a Tempest holds its storm in, before the hover lifts it, as the room stands the storm there
 *  (room's `animas.rs` RAISED_HAND) and the forge's `hover` move poses it: where the storm stands in until the drawn
 *  figure's own hand is known. */
export const RAISED_HAND: Body3 = [0.28, 0.55, 1.35];
/** A lash's grip at rest, and its four keys through a crack: the right hand's; the left is its mirror. They stand in
 *  for the drawn figure's hands (`forgeHands.ts`) only until the forge's points have come, or where they lack the
 *  move. */
export const GRIP_REST: Body3 = [0.36, 0.08, 0.92];
export const CRACK_KEYS: readonly Body3[] = [
  [0.24, -0.22, 1.92],
  [0.3, 0.3, 1.72],
  [0.24, 0.62, 1.38],
  [0.08, 0.4, 0.98],
];
/** Where a crack's second and fourth frames begin: the second this share of the way to its blow, the fourth this share
 *  of the way on from its blow to its end. Its third begins as its blow lands. */
const WINDING = 8 / 15;
const FOLLOWING = 0.36;

/** A point in body space laid in the world: over `feet`, facing along `aim` (radians clockwise from north). */
export function inWorld(feet: Point, aim: number, [right, ahead, up]: Body3): Point {
  const [east, south] = [Math.sin(aim), -Math.cos(aim)];
  return [feet[0] + east * ahead - south * right, feet[1] + south * ahead + east * right, feet[2] + up];
}

/** A lash's crack under way, as an action shows it: which hand, how far through (0 to 1), and the share at which its
 *  blow lands (the rules' own, `strike` of the swing's `end`); none at rest. */
export interface Crack {
  readonly left: boolean;
  readonly share: number;
  readonly lands: number;
}

/** Where a crack whose blow lands at `lands` begins to follow through, as a share of it. */
export const followsFrom = (lands: number): number => lands + (1 - lands) * FOLLOWING;

/** The frame of a crack's four that `crack` shows: winding up, brought over, cracked out from its blow, following
 *  through. */
export function crackFrame({ share, lands }: Pick<Crack, 'share' | 'lands'>): number {
  if (share >= followsFrom(lands)) return 3;
  if (share >= lands) return 2;
  return share >= lands * WINDING ? 1 : 0;
}

/** The crack a fighter's action is, while it holds the lashes: its swing's hand and share, and where its blow lands. */
export function crackOf(action: Action | undefined): Crack | null {
  if (action?.kind !== 'attack' || action.end <= 0) return null;
  const share = Math.min(1, Math.max(0, action.elapsed / action.end));
  return { left: action.leftHand, share, lands: Math.min(1, Math.max(0, action.strike / action.end)) };
}

/** A crack's ticks to its blow and to its end, as the rules pace every swing begun under the Shadow Lashes (combat's
 *  `LASH_TICKS`): no weapon's swing comes near so quick, so its pace alone tells a crack. */
export const CRACK_TICKS = [9, 24] as const;

/** An action as far as its pace tells: what it is, and a swing's blow and end ticks. */
export interface Paced {
  readonly kind: string;
  readonly strike?: number;
  readonly end?: number;
}

/** A crack's ticks under Haste, which quickens every swing as the rules do (combat's `quicker`). */
const HASTED_CRACK = CRACK_TICKS.map((ticks) => Math.max(1, Math.round(ticks / HASTE_TIMES)));

/** Whether `action` is a lash's crack, as the room holds it (`swung`): a swing while the Shadow Lashes are held
 *  (`lashes` ticks left), and one begun under them, paced as a crack (or as a Hasted one), to its end, however soon
 *  after they go. */
export function cracking(lashes: number | undefined, action: Paced | undefined): boolean {
  if (action?.kind !== 'attack') return false;
  const paced = (pace: readonly number[]) => action.strike === pace[0] && action.end === pace[1];
  return (lashes ?? 0) > 0 || paced(CRACK_TICKS) || paced(HASTED_CRACK);
}

/** A grip in body space: at rest, or at the key of the crack's frame shown, as the figure's frames step; the left hand
 *  the right's mirror. */
export function gripAt(left: boolean, crack: Crack | null): Body3 {
  const [right, ahead, up] = crack?.left === left ? (CRACK_KEYS[crackFrame(crack)] ?? GRIP_REST) : GRIP_REST;
  return [left ? -right : right, ahead, up];
}
