// What an Anima holds a player's figure to, and the forge moves it plays (tools/forge/tools/sprite-forge/animas.py):
// Tempest's hover, rising as it is cast and hanging with the right hand raised and aimed, thrust out as each orb
// leaves it; the call to the sun, both arms sweeping up to the sky as the Sunwell is cast; and the Shadow Lashes'
// cracks, a hand thrown back over the shoulder and snapped out, the right and the left in turn, the lashes uncoiling
// in a crack as they are cast. Until the forge's moves are published for a figure the cast's own move stands in.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { CRACK_LANDS, crackFrame, crackOf } from './animaPoses.ts';
import { SPELLS } from '../network/artMessages.ts';
import type { FighterView } from '../rules/fighters.ts';
import { CALL_MOVE, CAST_MOVE, HOVER_MOVE, LASH_MOVES } from './castMoves.ts';
import type { FpAnima } from '../firstperson/animaHands.ts';

const tempest: { readonly orbEveryS?: number } | undefined = arts.arts.find((art) => art.key === 'storm')?.anima;
/** A Tempest's beat: the ticks between its orbs (Pursuit's sooner beat shows at this pace too). */
const BEAT_TICKS = Math.max(1, Math.round((tempest?.orbEveryS ?? 0.5) * 60));

/** What an Anima holds a figure to: aloft, `share` through its orb's beat; or a lash cracking, from the left hand or
 *  the right, `share` through it. */
export type AnimaDoing =
  | { readonly kind: 'hover'; readonly share: number }
  | { readonly kind: 'crack'; readonly left: boolean; readonly share: number };

/** The move a cast of `spell` plays as its own: an Anima's, else the cast. */
export function castMoveOf(spell: number | null): string {
  if (spell === SPELLS.tempest) return HOVER_MOVE;
  if (spell === SPELLS.sunwell) return CALL_MOVE;
  if (spell === SPELLS.shadowLashes) return LASH_MOVES.right;
  return CAST_MOVE;
}

/** What an Anima holds `fighter` to: aloft while a Tempest holds it, its storm `age` ticks old (none known, at the
 *  beat's start); a lash's crack while it holds the lashes and swings. */
export function animaDoing(fighter: FighterView | null, age: number | null): AnimaDoing | null {
  const statuses = fighter?.statuses;
  if (!fighter || !statuses) return null;
  if (statuses.tempest > 0) {
    const beat = ((((age ?? 1) - 1) % BEAT_TICKS) + BEAT_TICKS) % BEAT_TICKS;
    return { kind: 'hover', share: beat / BEAT_TICKS };
  }
  const crack = statuses.lashes > 0 ? crackOf(fighter.action) : null;
  return crack ? { kind: 'crack', left: crack.left, share: crack.share } : null;
}

/** What an Anima holds the first person's hands to: aloft, as the figure hovers; the Shadow Lashes, at rest or as
 *  the fighter's swing cracks one. */
export function fpAnimaOf(doing: AnimaDoing | null, fighter: FighterView | null): FpAnima | null {
  if (doing?.kind === 'hover') return doing;
  if ((fighter?.statuses?.lashes ?? 0) <= 0) return null;
  return {
    kind: 'lashes',
    crack: doing?.kind === 'crack' ? { left: doing.left, frame: crackFrame(doing.share) } : null,
  };
}

/** Whether an Anima holds the hands, so the weapon is put away: aloft, or holding the lashes. */
export const animaHolds = (fighter: FighterView | null): boolean =>
  (fighter?.statuses?.tempest ?? 0) > 0 || (fighter?.statuses?.lashes ?? 0) > 0;

/** The figure's move and frame for what an Anima holds it to: the forge's own where `draws` has it, else the cast's
 *  frames stood in (its thrust held aloft; its throw through a crack); `moved` turns an action to its twin on the
 *  move. */
export function animaMove(
  doing: AnimaDoing,
  frames: (anim: string) => number,
  draws: (anim: string) => boolean,
  moved: (anim: string) => string,
): { readonly anim: string; readonly frame: number } {
  if (doing.kind === 'hover') {
    if (draws(HOVER_MOVE)) return { anim: HOVER_MOVE, frame: Math.floor(doing.share * frames(HOVER_MOVE)) };
    return { anim: CAST_MOVE, frame: 2 };
  }
  const own = doing.left ? LASH_MOVES.left : LASH_MOVES.right;
  if (draws(own)) return { anim: moved(own), frame: crackFrame(doing.share) };
  const cast = moved(CAST_MOVE);
  return { anim: cast, frame: doing.share < CRACK_LANDS ? 1 : Math.min(frames(cast) - 1, 2) };
}
