// Where the Animas hold their caster's hands, in body space (metres: to the right, ahead, up from the feet), as the
// forge poses them (tools/forge/tools/sprite-forge/animas.py) and the room places them (crates/room/src/animas.rs):
// Tempest's raised right hand, aimed, its caster hovering; and the Shadow Lashes' grips, hanging at the hips at rest
// and carried through a crack's four keys (thrown back over the shoulder, brought over at the head, cracked out at the
// shoulder, followed through low), the left hand the right's mirror. The figure's frames, the lashes drawn from the
// hands and the first person's strike all read a crack's progress through the same breakpoints.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import type { Action } from '../rules/fighters.ts';

type Point = readonly [number, number, number];
type Body3 = readonly [right: number, ahead: number, up: number];

const tempest: { readonly hoverM?: number; readonly reach?: number } | undefined = arts.arts.find(
  (art) => art.key === 'storm',
)?.anima;
const lashes: { readonly reach?: number; readonly crackS?: number } | undefined = arts.arts.find(
  (art) => art.key === 'shadow',
)?.anima;

/** How high a Tempest holds its caster over the ground (metres). */
export const HOVER_M = tempest?.hoverM ?? 0;
/** How far a lash cracks out (metres). */
export const LASH_REACH_M = lashes?.reach ?? 0;
/** Tempest's raised right hand over its caster's own feet, at the shoulder, as the room's `hand_of` places it. */
export const RAISED_HAND: Body3 = [0.28, 0.55, 1.35];
/** A lash's grip at rest, and its four keys through a crack: the right hand's; the left is its mirror. */
export const GRIP_REST: Body3 = [0.36, 0.08, 0.92];
export const CRACK_KEYS: readonly Body3[] = [
  [0.24, -0.22, 1.92],
  [0.3, 0.3, 1.72],
  [0.24, 0.62, 1.38],
  [0.08, 0.4, 0.98],
];
/** Where each of a crack's four frames begins, as a share of the crack: its blow lands as the third begins
 *  (combat's LASH_TICKS, 9 of 24 ticks). */
export const CRACK_FRAMES = [0, 0.2, 0.375, 0.6] as const;
/** The share of a crack at which its blow lands. */
export const CRACK_LANDS = CRACK_FRAMES[2];

/** A point in body space laid in the world: over `feet`, facing along `aim` (radians clockwise from north). */
export function inWorld(feet: Point, aim: number, [right, ahead, up]: Body3): Point {
  const [east, south] = [Math.sin(aim), -Math.cos(aim)];
  return [feet[0] + east * ahead - south * right, feet[1] + south * ahead + east * right, feet[2] + up];
}

/** The frame of a crack's four a crack `share` of the way through shows. */
export function crackFrame(share: number): number {
  return CRACK_FRAMES.reduce<number>((frame, start, index) => (share >= start ? index : frame), 0);
}

/** A lash's crack under way, as an action shows it: which hand, and how far through (0 to 1); none at rest. */
export interface Crack {
  readonly left: boolean;
  readonly share: number;
}

/** The crack a fighter's action is, while it holds the lashes: its swing's hand and share. */
export function crackOf(action: Action | undefined): Crack | null {
  if (action?.kind !== 'attack' || action.end <= 0) return null;
  return { left: action.leftHand, share: Math.min(1, Math.max(0, action.elapsed / action.end)) };
}

/** A grip in body space: at rest, or at the key of the crack's frame shown, as the figure's frames step; the left hand
 *  the right's mirror. */
export function gripAt(left: boolean, crack: Crack | null): Body3 {
  const [right, ahead, up] = crack?.left === left ? (CRACK_KEYS[crackFrame(crack.share)] ?? GRIP_REST) : GRIP_REST;
  return [left ? -right : right, ahead, up];
}
