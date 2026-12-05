import type { PlayerDress, SeenPlayer } from '../network/messages.ts';
import type { PlayerPlate } from '../network/plateMessages.ts';
import { glanceFrom, glanceView, statusesOf } from '../rules/fighters.ts';
import { ANIMA_MOVES } from './castMoves.ts';
import type { Body } from '../rules/movementRules.ts';
import type { Cards } from './cards.ts';
import { type Dress, dressFrom, plainDress } from './dressing.ts';
import type { Placed } from './figures.ts';

/** A move a figure shows and its frame. */
export interface MoveShown {
  readonly move: string;
  readonly frame: number;
}

/** How a page keeps other players' figures: it places one for a player who comes, and takes away one who leaves; and
 *  the move one shows working the life skill the room numbers `work`, `seconds` into it, in `dress` (none where the
 *  figure stands as it is: the life skills are the game's, `game/skillMoves.ts`). */
export interface Others {
  place(dress: Dress, x: number, y: number, facing: number): Placed;
  remove(placed: Placed): void;
  working?(work: number, seconds: number, dress: Dress): MoveShown | null;
}

/** Faster than a walk on foot is running. */
export const RUNNING = 5.5;

/** The forge move another player's figure plays for the body the room last saw. */
export function moveOf(body: Body): string {
  if (body.mode === 'hang') return body.moving ? 'shimmy' : 'hang';
  if (body.mode === 'climb' || body.mode === 'mantle' || body.mode === 'vault') return body.mode;
  if (body.mode === 'air') return 'jump';
  if (!body.moving) return 'idle';
  return Math.hypot(body.vx, body.vy) > RUNNING ? 'run' : 'walk';
}

/** Another player as their horse goes: their number, their feet and facing as drawn, whether they ride (a rider's
 *  moves are the horse's), and the seconds their boost still runs, as the room last stepped their body. */
export interface OtherRider {
  readonly id: number;
  readonly feet: readonly [number, number, number];
  readonly facing: number;
  readonly mounted: boolean;
  readonly boosting: number;
}

/** Every other player the page draws, as their horse goes. */
export function ridersOf(placed: ReadonlyMap<number, Placed>, seen: ReadonlyMap<number, SeenPlayer>): OtherRider[] {
  return [...placed].map(([id, figure]) => ({
    id,
    feet: [figure.x, figure.y, figure.z],
    facing: figure.facing,
    mounted: figure.anim.startsWith('horse'),
    boosting: seen.get(id)?.body.boosting ?? 0,
  }));
}

/** Moves another player's figure to the body the room last saw. It shows the move their own screen showed with it,
 *  facing as it faced, where the forge draws that move for this figure; else the move their body is in. Aloft in a
 *  Tempest it faces their aim, as the rules hold their body. */
export function showOther(placed: Placed, seen: SeenPlayer, draws: (anim: string) => boolean): void {
  const own = seen.anim !== '' && draws(seen.anim);
  const { x, y, z } = seen.body;
  const aloft = seen.fighter !== null && seen.fighter.length > 0 && statusesOf(seen.fighter).tempest > 0;
  const look = own
    ? { anim: seen.anim, frame: seen.frame, facing: aloft ? seen.body.facing : seen.facing }
    : { anim: moveOf(seen.body), frame: null, facing: seen.body.facing };
  Object.assign(placed, { x, y, z, ...look });
}

/** `dress` with its worn weapons left off the figure while `bare` (Tempest or the Lashes hold the hands), and drawn
 *  on it again after. */
export const bareOf = (dress: Dress, bare: boolean): Dress =>
  bare === !!dress.outfit.bare ? dress : { ...dress, outfit: { ...dress.outfit, bare } };

/** Another player's dress as their figure wears it now: the weapon put away while the room's snapshot shows them
 *  drinking, riding (`anim`, a horse's move), whistling, `working` a life skill, or held by an Anima (in its move, or
 *  Tempest or the Lashes on them, which leave the worn weapons off the figure too), at once, though the dress their
 *  page sends, at most once a second, says so only later; nothing draws a weapon from the saddle. */
export function dressNow(dress: Dress, fighter: ArrayLike<number> | null, anim = '', working = false): Dress {
  const known = fighter !== null && fighter.length > 0;
  const drinking = known && glanceView(glanceFrom(fighter)).action.kind === 'drink';
  const statuses = known ? statusesOf(fighter) : null;
  const holding = statuses !== null && (statuses.tempest > 0 || statuses.lashes > 0);
  const away =
    working || drinking || holding || ANIMA_MOVES.has(anim) || anim.startsWith('horse') || anim === 'whistle';
  const shown = bareOf(dress, holding);
  return away && shown.outfit.drawn ? { ...shown, outfit: { ...shown.outfit, drawn: false } } : shown;
}

/** Every other player in a room as their figures: each in their own dress, standing where the room last saw them, and
 *  taken away once the room no longer sees them. */
export class OtherPlayers {
  /** Each other player's figure, by their number. */
  readonly placed: ReadonlyMap<number, Placed>;
  private readonly figures = new Map<number, Placed>();
  private readonly dresses = new Map<number, Dress>();
  private readonly plates = new Map<number, PlayerPlate>();
  /** When each other player working a life skill began, seconds on the page's clock. */
  private readonly working = new Map<number, number>();
  private readonly page: Others;

  constructor(page: Others) {
    this.page = page;
    this.placed = this.figures;
  }

  /** The dresses and plates a welcome or a snapshot carries. Another player's dress is used only when it is one: a
   *  broken or hostile one keeps the dress they had. */
  take(said: { readonly dressed: readonly PlayerDress[]; readonly plates?: readonly PlayerPlate[] }): void {
    for (const plate of said.plates ?? []) this.plates.set(plate.player, plate);
    for (const { player: number, dress } of said.dressed) {
      const taken = dressFrom(dress);
      if (!taken) continue;
      this.dresses.set(number, taken);
      const placed = this.figures.get(number);
      if (placed) placed.dress = taken;
    }
  }

  /** Every player a snapshot saw but `own`, placed or moved, as `forge` draws their moves, in their dress as it is now
   *  (`dressNow`); one it no longer sees, taken away. */
  seen(players: readonly SeenPlayer[], own: number | null, forge: Cards): void {
    const present = new Set<number>();
    for (const seen of players) {
      const { player: number, body } = seen;
      if (number === own) continue;
      present.add(number);
      const dress = this.dresses.get(number) ?? plainDress('human', 0.6);
      const placed = this.figures.get(number) ?? this.page.place(dress, body.x, body.y, body.facing);
      this.figures.set(number, placed);
      const work = this.workOf(number, seen, dress);
      placed.dress = dressNow(dress, seen.fighter, seen.anim, work !== null);
      showOther(placed, seen, (anim) => forge.draws(placed.dress.body, anim, null));
      if (work) Object.assign(placed, { anim: work.move, frame: work.frame });
    }
    // One no longer seen has left the room, whose every snapshot holds all its players: nothing of them is kept.
    for (const [number, placed] of this.figures) {
      if (present.has(number)) continue;
      this.page.remove(placed);
      this.figures.delete(number);
      this.dresses.delete(number);
      this.plates.delete(number);
      this.working.delete(number);
    }
  }

  /** The life skill's move another player's figure shows working, as long into it as their work has gone on; null
   *  while they work none, or the page shows none for it (`Others.working`). */
  private workOf(number: number, seen: SeenPlayer, dress: Dress): MoveShown | null {
    if (seen.work === undefined || !this.page.working) {
      this.working.delete(number);
      return null;
    }
    const now = performance.now() / 1000;
    const since = this.working.get(number) ?? now;
    this.working.set(number, since);
    return this.page.working(seen.work, now - since, dress);
  }

  /** How long another player has worked a life skill at `now`, seconds on the page's clock, as their figure shows it;
   *  null while they work none. */
  workedFor(number: number, now = performance.now() / 1000): number | null {
    const since = this.working.get(number);
    return since === undefined ? null : now - since;
  }

  /** Another player's dress as their figure wears it now; null for one not placed. */
  dressOf(number: number): Dress | null {
    return this.figures.get(number)?.dress ?? null;
  }

  /** What another player's plate says, as the room last sent it; null before it has. */
  plateOf(number: number): PlayerPlate | null {
    return this.plates.get(number) ?? null;
  }

  /** Takes away every figure, with every dress and plate the room sent. */
  clear(): void {
    for (const placed of this.figures.values()) this.page.remove(placed);
    this.figures.clear();
    this.dresses.clear();
    this.plates.clear();
  }
}
