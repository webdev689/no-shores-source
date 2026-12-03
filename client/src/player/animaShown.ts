// What an Anima holds a player's figure to, and the forge moves it plays (tools/forge/tools/sprite-forge/animas.py):
// Tempest's hover, rising as it is cast and hanging with the right hand raised and aimed, thrust out as each orb
// leaves it; the call to the sun, both arms sweeping up to the sky as the Sunwell is cast; and the Shadow Lashes'
// cracks, a hand thrown back over the shoulder and snapped out, the right and the left in turn, the lashes uncoiling
// in a crack as they are cast. Until the forge's moves are published for a figure the cast's own move stands in.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import { type Paced, crackFrame, crackOf, cracking } from './animaPoses.ts';
import { SPELLS } from '../network/artMessages.ts';
import type { FighterView, Statuses } from '../rules/fighters.ts';
import { CALL_MOVE, CAST_MOVE, HOVER_MOVE, LASH_MOVES } from './castMoves.ts';
import type { FpAnima } from '../firstperson/animaHands.ts';

const tempest: { readonly orbEveryS?: number } | undefined = arts.arts.find((art) => art.key === 'storm')?.anima;
/** A Tempest's thrust: how long it plays from each orb loosed (ticks), its plain beat; a sooner orb (Pursuit's) starts
 *  it again. */
const BEAT_TICKS = Math.max(1, Math.round((tempest?.orbEveryS ?? 0.5) * 60));

/** What an Anima holds a figure to: aloft, `share` through the thrust of the orb it last loosed; or a lash cracking,
 *  from the left hand or the right, `share` through it, its blow landing at `lands`. */
export type AnimaDoing =
  | { readonly kind: 'hover'; readonly share: number }
  | { readonly kind: 'crack'; readonly left: boolean; readonly share: number; readonly lands: number };

/** The move a cast of `spell` plays as its own: an Anima's, else the cast. */
export function castMoveOf(spell: number | null): string {
  if (spell === SPELLS.tempest) return HOVER_MOVE;
  if (spell === SPELLS.sunwell) return CALL_MOVE;
  if (spell === SPELLS.shadowLashes) return LASH_MOVES.right;
  return CAST_MOVE;
}

/** Where in an Anima's cast its release falls (the room's charge, 18 ticks of the cast's half second), and how long the
 *  figure holds its pose there (a share of the cast: 4 frames). */
const RELEASE_SHARE = 18 / 60 / 0.5;
const RELEASE_HOLD = 4 / 60 / 0.5;

/** The share of its move a cast playing `castMove` shows `share` of the way through: an Anima's holds its pose 4 frames
 *  as it is released, then plays on to its end over what is left; the plain cast as it goes. Drawing only. */
export function castShown(castMove: string | undefined, share: number): number {
  if (castMove === undefined || castMove === CAST_MOVE || share < RELEASE_SHARE) return share;
  if (share < RELEASE_SHARE + RELEASE_HOLD) return RELEASE_SHARE;
  const after = (share - RELEASE_SHARE - RELEASE_HOLD) / (1 - RELEASE_SHARE - RELEASE_HOLD);
  return RELEASE_SHARE + after * (1 - RELEASE_SHARE);
}

/** The Animas' spells. */
export const ANIMA_SPELLS = [SPELLS.tempest, SPELLS.shadowLashes, SPELLS.sunwell] as const;

/** The moves a cast of `spell` holds the figure to once it takes hold, composed ahead while it charges: an Anima's
 *  own (the hover, both hands' cracks, the call to the sun); none for any other. */
export function animaMovesOf(spell: number | null): readonly string[] {
  if (spell === SPELLS.tempest) return [HOVER_MOVE];
  if (spell === SPELLS.shadowLashes) return [LASH_MOVES.right, LASH_MOVES.left];
  if (spell === SPELLS.sunwell) return [CALL_MOVE];
  return [];
}

/** The first person's hands a cast of `spell` will take, asked for ahead while it charges: aloft, or the lashes. */
export const fpWarmingOf = (spell: number | null): 'hover' | 'lashes' | null =>
  spell === SPELLS.tempest ? 'hover' : spell === SPELLS.shadowLashes ? 'lashes' : null;

/** What an Anima holds `fighter` to: aloft while a Tempest holds it, the orb it last loosed `orbAge` ticks old as the
 *  room sent it (none yet, the thrust spent); a lash's crack while it holds the lashes and swings. */
export function animaDoing(fighter: FighterView | null, orbAge: number | null): AnimaDoing | null {
  const statuses = fighter?.statuses;
  if (!fighter || !statuses) return null;
  if (statuses.tempest > 0) {
    const beat = Math.min(BEAT_TICKS - 1, Math.max(0, (orbAge ?? BEAT_TICKS) - 1));
    return { kind: 'hover', share: beat / BEAT_TICKS };
  }
  const crack = cracking(statuses.lashes, fighter.action) ? crackOf(fighter.action) : null;
  return crack ? { kind: 'crack', ...crack } : null;
}

/** What an Anima holds the first person's hands to: aloft, as the figure hovers; the Shadow Lashes, at rest or as
 *  the fighter's swing cracks one. */
export function fpAnimaOf(doing: AnimaDoing | null, fighter: FighterView | null): FpAnima | null {
  if (doing?.kind === 'hover') return doing;
  if ((fighter?.statuses?.lashes ?? 0) <= 0 && doing?.kind !== 'crack') return null;
  return {
    kind: 'lashes',
    crack: doing?.kind === 'crack' ? { left: doing.left, frame: crackFrame(doing) } : null,
  };
}

/** Whether an Anima holds the hands, so the weapon is put away: aloft, holding the lashes, or swinging a crack begun
 *  under them, which the room lands as a crack after they end. */
export const animaHolds = (
  fighter: { readonly statuses?: Pick<Statuses, 'tempest' | 'lashes'>; readonly action?: Paced } | null,
): boolean =>
  (fighter?.statuses?.tempest ?? 0) > 0 ||
  cracking(fighter?.statuses?.lashes, fighter?.action) ||
  (fighter?.statuses?.lashes ?? 0) > 0;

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
  if (draws(own)) return { anim: moved(own), frame: crackFrame(doing) };
  const cast = moved(CAST_MOVE);
  return { anim: cast, frame: doing.share < doing.lands ? 1 : Math.min(frames(cast) - 1, 2) };
}
