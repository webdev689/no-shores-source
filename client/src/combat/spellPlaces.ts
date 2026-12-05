// Where the spells' looks are laid: the fighters as drawn, the places on and over a figure, and what one frame of
// drawing holds. The drawers, the marks a spell leaves as it lands and the Anima's moment all lay theirs through it.
import arts from '../../../content/arts/arts.json' with { type: 'json' };
import type { GlowElement } from '../elementGlow.ts';
import type { Action, Statuses } from '../rules/fighters.ts';
import { TAKES_HOLD } from './animaHold.ts';
import type { KeptSpell } from './spellEffects.ts';
import type { Sparks } from './sparks.ts';
import { type Laid, hashOf } from './spellPixels.ts';

export type Point = readonly [number, number, number];

export const BLAZE: GlowElement = 1;
export const VOLT: GlowElement = 2;
export const COSMIC: GlowElement = 3;
/** A room tick (seconds). */
export const TICK_S = 1 / 60;
const daggers: { readonly key: string; readonly everyS?: number } | undefined = arts.arts
  .find((one) => one.key === 'shadow')
  ?.tenets.find((tenet) => tenet.key === 'duskDaggers');
/** Dusk Daggers strike every foe in their ring this often (ticks), from their first tick. */
export const DAGGER_EVERY_TICKS = Math.max(1, Math.round((daggers?.everyS ?? 1) / TICK_S));
/** Lightning is struck afresh this often a second, as Volt's glow is. */
export const STRIKE_HZ = 12;
/** How long an orb's trail lasts (seconds). */
export const TRAIL_S = 0.25;
/** The last stretch of a lasting spell, in which it blinks out (ticks). */
const ENDING_TICKS = 30;
/** A fighter's chest over its feet, and its body's radius, as the combat crate has them (metres). */
export const CHEST_M = 1.1;
const BODY_RADIUS_M = 0.35;
/** A figure's card stands a body's radius toward the eye: what is drawn over it stands a little nearer still. */
const OVER_CARD_M = 0.45;
/** A chest's share of the way up `onBody` reaches. */
export const CHEST_UP = 0.6;
/** Arc Lash's bolts, and half its cone (radians). */
export const LASH_BOLTS = 5;
const lash: { readonly key: string; readonly coneDegrees?: number } | undefined = arts.arts
  .find((one) => one.key === 'storm')
  ?.tenets.find((tenet) => tenet.key === 'arcLash');
export const LASH_HALF = ((lash?.coneDegrees ?? 0) * Math.PI) / 360;

/** A player as the spells' looks need them: their number, where their figure's feet stand (on the ground, under any
 *  hover), where they aim and the way their figure faces, their statuses, what they are doing, how high a Tempest
 *  holds their figure, and its hands as drawn. */
export interface SeenPlayer {
  readonly id: number;
  readonly feet: Point;
  readonly aim: number;
  /** The way the drawn figure faces (radians clockwise from north): its walk's, when it is not acting. */
  readonly facing: number;
  readonly statuses: Statuses | undefined;
  readonly action?: Action;
  readonly lift: number;
  /** The drawn figure's hands in the world (left, then right), where the page knows them (`forgeHands.ts`). */
  readonly hands?: readonly [Point, Point] | null;
  /** The move the drawn figure shows, with its hands. */
  readonly anim?: string;
}

/** A foe as the spells' looks need it: its number, where its figure's feet are drawn, and how large it is drawn (its
 *  head's share of a man's, as its plate stands: `foePlate.ts` headShare). */
export interface SeenFoe {
  readonly id: number;
  readonly feet: Point;
  readonly size?: number;
}

/** One frame of drawing: the vertices laid on the ground (drawn first) and standing up (drawn after, far to near),
 *  the eye, the frame's seconds and the effects' clock, the fight's sparks and a random source, every player and foe,
 *  the player's own number, whether the eye is the player's own (first person), the first person's fists in the world
 *  (left, then right) while it shows them, the ground's height where the page knows it, and the foe each caster's
 *  newest lash's crack struck nearest its aim, with the aim a crack keeps from its blow. */
export interface Frame {
  readonly ground: Laid;
  readonly out: Laid;
  readonly eye: Point;
  readonly seconds: number;
  readonly clock: number;
  readonly sparks: Sparks;
  readonly random: () => number;
  readonly players: readonly SeenPlayer[];
  readonly foes: readonly SeenFoe[];
  readonly own: number;
  readonly firstPerson: boolean;
  readonly ownHands?: readonly [Point | null, Point | null] | null;
  readonly groundAt?: ((x: number, y: number, z?: number) => number | null) | undefined;
  readonly cracks: ReadonlyMap<number, number>;
  readonly crackAims: ReadonlyMap<number, number>;
}

/** Whether a way across the ground runs to the left as an eye at `eye` sees `place`: a picture facing along it is
 *  drawn mirrored. */
export function facesLeft(eye: Point, place: Point, way: readonly [number, number]): boolean {
  const [toX, toY] = [place[0] - eye[0], place[1] - eye[1]];
  return way[0] * -toY + way[1] * toX < 0;
}

/** A point over a figure standing at `feet` as an eye at `eye` sees it: `aside` of the way across it (0 to 1), `high`
 *  of the way up, just in front of its card, which stands a body's radius toward the eye; `nearer` metres nearer
 *  still. */
export function onBody(feet: Point, eye: Point, aside: number, high: number, nearer = 0): Point {
  const [toX, toY] = [eye[0] - feet[0], eye[1] - feet[1]];
  const apart = Math.hypot(toX, toY) || 1;
  const [forward, across] = [(OVER_CARD_M + nearer) / apart, ((aside - 0.5) * 2 * BODY_RADIUS_M) / apart];
  return [feet[0] + toX * forward - toY * across, feet[1] + toY * forward + toX * across, feet[2] + 0.2 + high * 1.5];
}

/** Where Arc Lash's `bolt`th bolt ends, `reach` from `from`: fanned evenly through its cone about `bearing` (radians
 *  clockwise from north), each struck a little aside, short and up or down by `strike`. */
export function lashEnd(from: Point, bearing: number, reach: number, bolt: number, strike: number): Point {
  const fan = LASH_HALF * (((bolt + 0.5) / LASH_BOLTS) * 2 - 1);
  const angle = bearing + fan + (hashOf(strike, bolt, 1) - 0.5) * 0.15;
  const length = reach * (0.75 + 0.25 * hashOf(strike, bolt, 2));
  const rise = (hashOf(strike, bolt, 3) - 0.5) * 0.6;
  return [from[0] + Math.sin(angle) * length, from[1] - Math.cos(angle) * length, from[2] + rise];
}

/** The foes within `reach` of `from` and within Arc Lash's cone about `bearing`, nearest first, at most its bolts. */
export function lashed(foes: readonly SeenFoe[], from: Point, bearing: number, reach: number): SeenFoe[] {
  const within = foes.filter(({ feet }) => {
    const [east, south] = [feet[0] - from[0], feet[1] - from[1]];
    const off = Math.atan2(east, -south) - bearing;
    const turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    return Math.hypot(east, south) <= reach && turned <= LASH_HALF;
  });
  const apart = (foe: SeenFoe) => Math.hypot(foe.feet[0] - from[0], foe.feet[1] - from[1]);
  return within.sort((first, second) => apart(first) - apart(second)).slice(0, LASH_BOLTS);
}

/** How far a point stands from the eye. */
export const apartFrom = (eye: Point, place: Point): number =>
  Math.hypot(place[0] - eye[0], place[1] - eye[1], place[2] - eye[2]);

/** How far through its life a spell is, 0 to 1. */
export const shareOf = (spell: KeptSpell) => Math.min(1, spell.age / Math.max(1, spell.life));
/** The strike a spell's lightning is drawn at this frame: struck afresh `STRIKE_HZ` a second, each spell its own. */
export const strikeOf = (frame: Frame, spell: KeptSpell) => Math.floor(frame.clock * STRIKE_HZ) + spell.id * 7;
/** A point `up` metres higher. */
export const lift = (point: Point, up: number): Point => [point[0], point[1], point[2] + up];
/** The point `share` of the way from `from` to `to`. */
export const toward = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];
/** The ticks left of `spell` as the frame shows it: the player's own Anima that holds the hands by its status on their
 *  predicted fighter, as the bar, the buff row and the hover's sag count it and as it is cut; any other by its age. */
const leftOf = (frame: Frame, spell: KeptSpell): number => {
  const statuses = spell.caster === frame.own ? casterOf(frame, spell)?.statuses : undefined;
  const status = statuses && TAKES_HOLD.get(spell.kind)?.status;
  return status ? statuses[status] : spell.life - spell.age;
};
/** Whether a lasting spell blinks off this frame: in its last stretch, every other step of four frames. */
export const blinking = (frame: Frame, spell: KeptSpell) =>
  spell.life >= 4 * ENDING_TICKS && leftOf(frame, spell) < ENDING_TICKS && Math.floor(frame.clock * 15) % 2 === 1;
/** Through the player's own eyes a crack's star and sparks and a kill's stars within this far (metres) are drawn small
 *  and thin, as an Anima's release holds its sparks back near the eye. */
export const NEAR_SMALL_M = 6;
/** An Anima winds down over its last 2 s (ticks), as the bar's and the buff row's pulse warns. */
export const WINDING_TICKS = 120;
/** How far `spell` has wound down as the frame shows it: 0 until its last `WINDING_TICKS`, 1 as it ends. */
export const windingOf = (frame: Frame, spell: KeptSpell) =>
  spell.life > WINDING_TICKS ? Math.max(0, Math.min(1, 1 - leftOf(frame, spell) / WINDING_TICKS)) : 0;
/** The player who cast `spell`, as the frame sees them. */
export const casterOf = (frame: Frame, spell: KeptSpell) => frame.players.find((player) => player.id === spell.caster);
/** Whether the eye looks out through `caster`'s own eyes: the player's own, in first person. */
export const ownEyes = (frame: Frame, caster: SeenPlayer) => caster.id === frame.own && frame.firstPerson;
/** A point a drawer lays afresh each frame, kept from frame to frame so none is made anew. */
export type Joint = [number, number, number];
/** `count` joints to lay a line in. */
export const joints = (count: number): Joint[] => Array.from({ length: count }, (): Joint => [0, 0, 0]);
/** Lays `joint` at `x`, `y`, `z`. */
export const set = (joint: Joint, x: number, y: number, z: number): Joint => {
  [joint[0], joint[1], joint[2]] = [x, y, z];
  return joint;
};
