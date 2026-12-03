// Which foes a crack of the Shadow Lashes strikes, as the room's `crack` judges them: within the lash's reach and
// height, inside its cone about the caster's aim, and none the room's spells pass by. The drawing's lash finds its foe
// by it (`spellLooks.ts`), and the page foresees the player's own crack's hits by it (`fighting.ts`).
import type { SeenFoe } from '../network/messages.ts';
import { LASH_HALF_CONE, LASH_REACH_M } from '../player/animaPoses.ts';
import type { FighterView } from '../rules/fighters.ts';

type Point = readonly [number, number, number];

/** A Breach's bell and its Watchers, by their foe numbers (foes' `roster.rs` BELL and IDOL): the room's spells pass
 *  them by (`arts_pass_by`). */
export const BREACH_BELL = 46;
export const BREACH_WATCHER = 41;
/** How far up or down a lash's crack reaches a foe (metres), as the room's spells do (`SPELL_HEIGHT`). */
const CRACK_HEIGHT_M = 2;

/** What a crack is judged among: each foe as the page keeps it, a boss's ring, whether a Breach's fight is on, and the
 *  foes the room spares. */
export interface CrackField {
  readonly foes: ReadonlyMap<number, Pick<SeenFoe, 'id' | 'type' | 'arrival'> & { readonly view: FighterView }>;
  readonly bossRing: readonly [number, number, number] | null;
  readonly inBreach: boolean;
  readonly spared: ReadonlySet<number>;
}

/** Whether a player's spell cast from `from` may strike the foe `id` standing at `stands`: a living foe of the foes'
 *  side, landed, none the room's spells pass by (one still arriving, which the room keeps untouched; a deck's crew who
 *  gave up, a Breach's bells and Watchers, any across a boss's ring from `from`). */
export function spellsStrike(field: CrackField, id: number, from: Point, stands: Point): boolean {
  const kept = field.foes.get(id);
  const view = kept?.view;
  if (!kept || !view || kept.arrival || view.side !== 'foes' || view.action.kind === 'dead') return false;
  const ring = field.bossRing;
  const inRing = (x: number, y: number) => !!ring && Math.hypot(x - ring[0], y - ring[1]) <= ring[2];
  const passed = field.inBreach && (kept.type === BREACH_BELL || kept.type === BREACH_WATCHER);
  return !passed && !field.spared.has(id) && inRing(stands[0], stands[1]) === inRing(from[0], from[1]);
}

/** How far off the aim `aim` of a crack from `feet` the foe `id` standing at `stands` is (radians), if the crack
 *  strikes it: a living foe of the foes' side, within the lash's reach and height and inside its cone, none the room's
 *  spells pass by (a deck's crew who gave up, a Breach's bells and Watchers, any across a boss's ring from the
 *  caster). */
export function crackOff(field: CrackField, feet: Point, aim: number, id: number, stands: Point): number | null {
  const [east, south] = [stands[0] - feet[0], stands[1] - feet[1]];
  const across = Math.hypot(east, south) > LASH_REACH_M || Math.abs(stands[2] - feet[2]) > CRACK_HEIGHT_M;
  if (across || !spellsStrike(field, id, feet, stands)) return null;
  const turn = Math.atan2(east, -south) - aim;
  const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  return off <= LASH_HALF_CONE ? off : null;
}

/** Every foe a crack from `feet` along `aim` strikes, each at where the page keeps it. */
export const crackFoes = (field: CrackField, feet: Point, aim: number): number[] =>
  [...field.foes.values()]
    .filter(({ id, view }) => crackOff(field, feet, aim, id, [view.x, view.y, view.z]) !== null)
    .map(({ id }) => id);

/** Whether the player's crack would strike a foe now: holding the Shadow Lashes, a foe inside its cone and reach. */
export const crackReaches = (field: CrackField, own: FighterView | null): boolean =>
  !!own && (own.statuses?.lashes ?? 0) > 0 && crackFoes(field, [own.x, own.y, own.z], own.aim).length > 0;
