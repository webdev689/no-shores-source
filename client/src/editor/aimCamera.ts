// The aim camera, as DFO's: while a battery is laid the eye eases off the view's own to that battery's place (over a
// broadside's guns, over its bow guns, or over its fire barrels) and home once let go. Only the eye moves: the view
// looks where the player looks, at the field of view it has, so the sight at its middle stays the look laid. A
// sinking ship's guns are silent, so its eye never moves (the caller asks for no battery).
import type { FightLook, SideName } from '../rules/fightRules.ts';
import { batteryMouths, hullBox } from '../ships/hulls.ts';
import { shipAxes } from '../ships/shipAxes.ts';
import { aimLook, lookBearing, sideForBearing } from './aim.ts';
import type { Box } from './shipClear.ts';

/** Where the eye stands for a battery, metres: a broadside's `outM` past its guns' middle along their fire and
 *  `aftM` toward the stern; every battery's `upM` over its mouths' middle; the bow's at least `aheadM` past its guns
 *  along the keel; and `clearM` clear of its own hull and canvas over either end, and short of another ship's hull. */
export const AIM_EYE = { outM: 4, upM: 5.5, aftM: 3, aheadM: 4, clearM: 1.2 } as const;
/** How long the eye takes to ease out and home, and from one battery's place to the next: its time constant,
 *  seconds. */
export const AIM_CAM_TAU = 0.22;

type Point = readonly [number, number, number];

/** A ship as the aim sees it, as it is drawn: its middle (metres east and south), heading (radians clockwise from
 *  north), its waterline's height, its bow's rise and its heel to starboard (radians), its hull's number, the hull
 *  whose guns the rules fire where that is another (the story's Brig fires a Sloop's), and its canvas as it stands
 *  (`canvasBoxes`), where it is the ship the aim lays from. */
export interface AimShip {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly heave: number;
  readonly pitch: number;
  readonly roll: number;
  readonly hull: number;
  readonly guns?: number;
  readonly canvas?: readonly Box[];
}

/** A box as it lies in the world: its middle, its three unit axes, and its half size along each. */
export interface LyingBox {
  readonly middle: Point;
  readonly axes: readonly [Point, Point, Point];
  readonly half: Point;
}

const dot = (one: Point, other: Point): number => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];
const toward = (from: Point, to: Point, share: number): Point => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];
const UPWARD: Point = [0, 0, 1];

/** A ship's own axes (to its bow, to starboard, up) as it lies. */
function axesOf(ship: AimShip): readonly [Point, Point, Point] {
  const [bow = [], starboard = [], up = []] = shipAxes(ship.heading, ship.pitch, ship.roll);
  const point = (axis: readonly number[]): Point => [axis[0] ?? 0, axis[1] ?? 0, axis[2] ?? 0];
  return [point(bow), point(starboard), point(up)];
}

/** A point in a ship's frame (along its keel, out to starboard, up from its waterline) in the world as it lies. */
export function toWorld(ship: AimShip, local: Point): Point {
  const [bow, starboard, up] = axesOf(ship);
  const along = (axis: 0 | 1 | 2) => bow[axis] * local[0] + starboard[axis] * local[1] + up[axis] * local[2];
  return [ship.x + along(0), ship.y + along(1), ship.heave + along(2)];
}

/** A world point in a ship's frame: `toWorld` undone. */
export function toLocal(ship: AimShip, point: Point): Point {
  const offset: Point = [point[0] - ship.x, point[1] - ship.y, point[2] - ship.heave];
  const [bow, starboard, up] = axesOf(ship);
  return [dot(offset, bow), dot(offset, starboard), dot(offset, up)];
}

/** A box in a ship's frame (its lowest corner, then its highest) as it lies in the world with the ship. */
export function lyingBox(ship: AimShip, [low, high]: Box): LyingBox {
  const middle = toWorld(ship, [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, (low[2] + high[2]) / 2]);
  const half: Point = [(high[0] - low[0]) / 2, (high[1] - low[1]) / 2, (high[2] - low[2]) / 2];
  return { middle, axes: axesOf(ship), half };
}

/** How far along the unit `way` a box reaches: its middle's, and each half size along it. */
export function reachAlong(box: LyingBox, way: Point): number {
  return box.axes.reduce((sum, axis, index) => sum + Math.abs(dot(axis, way)) * box.half[index], dot(box.middle, way));
}

/** A point in a box's own frame. */
function inBox(box: LyingBox, point: Point): Point {
  const offset: Point = [point[0] - box.middle[0], point[1] - box.middle[1], point[2] - box.middle[2]];
  return [dot(box.axes[0], offset), dot(box.axes[1], offset), dot(box.axes[2], offset)];
}

/** Whether `point` stands in a box grown by `pad` metres. */
function inside(box: LyingBox, point: Point, pad: number): boolean {
  const local = inBox(box, point);
  return local.every((value, index) => Math.abs(value) <= box.half[index] + pad);
}

/** The share of the way from `from` to `to` at which the segment first enters a box grown by `pad` (0 where it
 *  starts in it), or none where it never does. */
export function segmentBoxEntry(from: Point, to: Point, box: LyingBox, pad: number): number | null {
  const [start, end] = [inBox(box, from), inBox(box, to)];
  let [enter, leave] = [0, 1];
  for (let axis = 0; axis < 3; axis++) {
    const [half, begin, step] = [box.half[axis] + pad, start[axis], end[axis] - start[axis]];
    if (Math.abs(step) < 1e-9) {
      if (begin < -half || begin > half) return null;
      continue;
    }
    const [one, other] = [(-half - begin) / step, (half - begin) / step];
    enter = Math.max(enter, Math.min(one, other));
    leave = Math.min(leave, Math.max(one, other));
    if (enter > leave) return null;
  }
  return enter;
}

/** The flat unit way a ship's own axis points, or `fallback` where it stands straight up. */
function flat(axis: Point, fallback: Point): Point {
  const length = Math.hypot(axis[0], axis[1]);
  return length > 1e-9 ? [axis[0] / length, axis[1] / length, 0] : fallback;
}

/** The eye over an end of a ship, before any ship about it is minded: from `middle`, its battery's mouths' middle,
 *  with `forward` its keel's flat way and `own` its hull's and canvas's boxes. Over the bow guns, `AIM_EYE.aheadM`
 *  past them along the keel or `AIM_EYE.clearM` past the farthest of `own`, whichever is farther; over the fire
 *  barrels, straight up, lifted clear of any of `own` it would stand in. */
export function endEye(side: 'bow' | 'stern', middle: Point, forward: Point, own: readonly LyingBox[]): Point {
  if (side === 'bow') {
    const along = Math.max(
      dot(middle, forward) + AIM_EYE.aheadM,
      ...own.map((box) => reachAlong(box, forward) + AIM_EYE.clearM),
    );
    const past = along - dot(middle, forward);
    return [middle[0] + forward[0] * past, middle[1] + forward[1] * past, middle[2] + AIM_EYE.upM];
  }
  let up = middle[2] + AIM_EYE.upM;
  // A lift can bring it into a box over the one it left, so it is looked for again, once for each box at most.
  for (let pass = 0; pass <= own.length; pass++) {
    const over = own.filter((box) => inside(box, [middle[0], middle[1], up], AIM_EYE.clearM));
    if (!over.length) break;
    up = Math.max(...over.map((box) => reachAlong(box, UPWARD) + AIM_EYE.clearM));
  }
  return [middle[0], middle[1], up];
}

/** The battery's mouths in the world: the lay's where it lays that battery (its launches begin at their mouths), else
 *  its hull's own as it lies. */
export function mouthsOf(ship: AimShip, side: SideName, lay: AimAsk['lay']): Point[] {
  if (lay?.side === side && lay.launches.length > 0)
    return lay.launches.map((launch) => [launch[0] ?? 0, launch[1] ?? 0, launch[2] ?? 0]);
  return batteryMouths(ship.guns ?? ship.hull, side).map((mouth) => toWorld(ship, mouth));
}

/** Where the eye stands for `side`'s battery of `ship`, its mouths at `mouths`: over its broadside's guns, out past
 *  them and toward the stern, or over an end (`endEye`, clear of its hull and its canvas as it stands); then pulled in
 *  toward the mouths to stand `AIM_EYE.clearM` short of any hull of `others` the way out would meet. */
export function batteryEye(ship: AimShip, side: SideName, mouths: readonly Point[], others: readonly AimShip[]): Point {
  const count = Math.max(1, mouths.length);
  const middle = mouths.reduce<Point>(
    (sum, mouth) => [sum[0] + mouth[0] / count, sum[1] + mouth[1] / count, sum[2] + mouth[2] / count],
    [0, 0, 0],
  );
  const [bow, starboard] = axesOf(ship);
  const forward = flat(bow, [0, -1, 0]);
  const out = flat(starboard, [1, 0, 0]);
  const fire: Point = side === 'port' ? [-out[0], -out[1], 0] : out;
  const placed: Point =
    side === 'bow' || side === 'stern'
      ? endEye(
          side,
          middle,
          forward,
          [hullBox(ship.hull), ...(ship.canvas ?? [])].map((box) => lyingBox(ship, box)),
        )
      : [
          middle[0] + fire[0] * AIM_EYE.outM - forward[0] * AIM_EYE.aftM,
          middle[1] + fire[1] * AIM_EYE.outM - forward[1] * AIM_EYE.aftM,
          middle[2] + AIM_EYE.upM,
        ];
  const met = others.flatMap(
    (other) => segmentBoxEntry(middle, placed, lyingBox(other, hullBox(other.hull)), AIM_EYE.clearM) ?? [],
  );
  const clear = Math.min(1, ...met);
  return clear < 1 ? toward(middle, placed, clear) : placed;
}

/** What the aim is given each frame: the view's own eye (world metres) it eases from and home to; the battery the
 *  look bears on while the aim is held and its guns can speak, none to ease home; the ship as drawn; the lay the rules
 *  last answered; and the ships about it, whose hulls the eye never stands in. */
export interface AimAsk {
  readonly home: Point;
  readonly side: SideName | null;
  readonly ship: AimShip;
  readonly lay: { readonly side: SideName; readonly launches: readonly (readonly number[])[] } | null;
  readonly others: readonly AimShip[];
}

/** What a frame of the aim is given beside `AimAsk`'s: the view's look, yaw clockwise from north and pitch down
 *  (radians); whether the aim lays a look; and whether the eye goes out to the battery (the aim held and the ship's
 *  guns able to speak). */
export interface AimFrameAsk extends Omit<AimAsk, 'side'> {
  readonly yaw: number;
  readonly pitch: number;
  readonly aiming: boolean;
  readonly speaks: boolean;
}

/** A frame of the aim: the eye drawn, the look laid from it while the aim is held, and the battery the look bears
 *  on, held or not. */
export interface AimFrame {
  readonly eye: Point;
  readonly look: FightLook | null;
  readonly side: SideName;
}

/** The aim's eye, eased in and out and from battery to battery, kept from frame to frame. */
export class AimCamera {
  /** How far out the eye has eased, 0 home to 1 at the battery, before it is smoothstepped. */
  private share = 0;
  /** The battery it last eased to, kept while it eases home. */
  private side: SideName | null = null;
  /** Its place in the ship's frame, eased there so a change of battery slides along the hull, never jumps. */
  private local: Point | null = null;

  /** How far the eye stands out from home, 0 to 1, smoothstepped. */
  get eased(): number {
    return this.share * this.share * (3 - 2 * this.share);
  }

  /** The eye `seconds` on. */
  eye(ask: AimAsk, seconds: number): Point {
    const step = 1 - Math.exp(-Math.max(0, seconds) / AIM_CAM_TAU);
    if (ask.side) this.side = ask.side;
    this.share += ((ask.side ? 1 : 0) - this.share) * step;
    if (!ask.side && this.share < 1e-3) [this.share, this.side, this.local] = [0, null, null];
    if (!this.side || this.share <= 0) return ask.home;
    const there = batteryEye(ask.ship, this.side, mouthsOf(ask.ship, this.side, ask.lay), ask.others);
    const local = toLocal(ask.ship, there);
    this.local = this.local ? toward(this.local, local, step) : local;
    return toward(ask.home, toWorld(ask.ship, this.local), this.eased);
  }

  /** The frame `seconds` on: the battery the view's look bears on, the eye eased to it while the aim is held and its
   *  guns can speak, and the look laid from that eye (`aimLook`) while the aim is held. */
  frame(ask: AimFrameAsk, seconds: number): AimFrame {
    const side = sideForBearing(lookBearing(ask.yaw, ask.ship.heading));
    const eye = this.eye({ ...ask, side: ask.speaks ? side : null }, seconds);
    return { eye, look: ask.aiming ? aimLook(ask.ship, eye, ask.yaw, ask.pitch) : null, side };
  }
}
