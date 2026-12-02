// A line at the water as the world shows it, ported from DFO's rod (combat/toolForge.js `castPoint`, `floatOf`,
// combat/fishLine.js `lineSag`): the float dangling under the rod's tip while it is drawn back, flying out in an arc,
// bobbing where it landed and dipping at each nibble, snatched under at the bite, then running with the fish across the
// water and drawn in as it is reeled; and the line from the rod's tip to it, sagging while slack and taut once the
// fish pulls. Everyone near sees every line. Metres, x east, y south, z up; the page decides nothing of it.
import { type Shot, frameOf } from '../camera.ts';
import { type ActView, FLY_S, LINE_NEAR_M } from './fishAct.ts';

type Point = readonly [number, number, number];

/** The float's ways (toolForge.js FLOAT): how far it hangs under the tip, how high it flies over its throw's middle,
 *  its bob on the water and how often a second, how far the bite snatches it under, how much of the way in a reel
 *  draws it, and its height, drawn large as Daggerfall draws a small thing. */
export const FLOAT = { hang: 0.35, arc: 1.6, bob: 0.025, bobHz: 0.6, dip: 0.07, reel: 0.7, height: 0.2 } as const;
/** How far a slack line sags at its middle, as a share of its length, and how many points it is drawn through. */
const SLACK_SAG = 0.08;
const LINE_POINTS = 12;
/** The line's width and colour: a pale cord, half seen against the water. */
const LINE_WIDTH = 0.012;
const LINE_COLOUR = [0.86, 0.84, 0.76, 0.85] as const;

/** Where a cast lands, from the angler's feet along its bearing (degrees clockwise from north), on the water's surface
 *  there (`surface`), and its ways: forward and to the right along the water. */
export interface Cast {
  readonly from: Point;
  readonly at: Point;
  readonly forward: readonly [number, number];
}

/** A cast thrown `throwM` from `from` along `bearingDeg`, the water's surface there `surface` (none: a man's height
 *  under the angler's eye). */
export function castOf(from: Point, bearingDeg: number, throwM: number, surface: number | null): Cast {
  const turn = (bearingDeg * Math.PI) / 180;
  const forward = [Math.sin(turn), -Math.cos(turn)] as const;
  const landing: Point = [from[0] + forward[0] * throwM, from[1] + forward[1] * throwM, surface ?? from[2]];
  return { from, at: landing, forward };
}

/** Where a figure holding the rod out holds its tip, from its feet and its cast's bearing: the rod forward and up
 *  from the hand at the figure's shoulder, as the forge's fishing pose holds it (`tools/forge`'s `rod` prop). */
export function figureTip(feet: Point, bearingDeg: number): Point {
  const turn = (bearingDeg * Math.PI) / 180;
  const [forwardX, forwardY] = [Math.sin(turn), -Math.cos(turn)];
  return [feet[0] + forwardX * ROD_REACH[0], feet[1] + forwardY * ROD_REACH[0], feet[2] + ROD_REACH[1]];
}

/** How far forward of the feet and how high over them a held rod's tip stands, metres. */
const ROD_REACH = [1.35, 2.35] as const;

/** Where a fish on the line is on the water: `degrees` right of the cast's line, `metres` from the angler. */
export function fishOnWater(cast: Cast, degrees: number, metres: number): Point {
  const turn = (degrees * Math.PI) / 180;
  const [along, aside] = [Math.cos(turn), Math.sin(turn)];
  const [forwardX, forwardY] = cast.forward;
  // Right of the way faced (y south): forward turned a quarter clockwise.
  const [rightX, rightY] = [-forwardY, forwardX];
  const way = [forwardX * along + rightX * aside, forwardY * along + rightY * aside];
  return [cast.from[0] + (way[0] ?? 0) * metres, cast.from[1] + (way[1] ?? 0) * metres, cast.at[2]];
}

/** The float now: where it is, how much of it the water hides (0 to 1), and whether it hangs from the tip. */
export interface Float {
  readonly at: Point;
  readonly sunk: number;
  readonly hangs: boolean;
}

/** The float for an act, the rod's tip at `tip`, its cast's landing `cast`, at `now` seconds; none once ended. */
export function floatOf(view: ActView, tip: Point, cast: Cast, now: number): Float | null {
  const lerp = (from: Point, to: Point, share: number): Point => [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
  switch (view.phase) {
    case 'wind':
      return { at: [tip[0], tip[1], tip[2] - FLOAT.hang], sunk: 0, hangs: true };
    case 'fly': {
      const share = Math.min(1, Math.max(0, view.clock / FLY_S));
      const point = lerp(tip, cast.at, share);
      return { at: [point[0], point[1], point[2] + FLOAT.arc * Math.sin(Math.PI * share)], sunk: 0, hangs: false };
    }
    case 'wait': {
      const nibble = Math.max(0, Math.min(1, view.nibble));
      const bob = FLOAT.bob * Math.sin(2 * Math.PI * FLOAT.bobHz * now) - FLOAT.dip * 0.6 * nibble;
      return { at: [cast.at[0], cast.at[1], cast.at[2] + bob], sunk: 0.2 + 0.45 * nibble, hangs: false };
    }
    case 'tug':
      return { at: [cast.at[0], cast.at[1], cast.at[2] - FLOAT.dip], sunk: 0.75, hangs: false };
    case 'haul': {
      const metres = view.lineM > 0 ? view.lineM : LINE_NEAR_M;
      return { at: fishOnWater(cast, view.fishDeg, metres), sunk: view.fighting ? 1 : 0.6, hangs: false };
    }
    default:
      return null;
  }
}

/** How far the line sags at its middle, metres: slack while the float waits, straight while it hangs or flies, taut
 *  once bitten. */
export function sagOf(view: ActView, length: number): number {
  return view.phase === 'wait' ? length * SLACK_SAG : 0;
}

/** The line from `tip` to `float`, sagging `sag` metres at its middle, as points along it. */
export function linePoints(tip: Point, float: Point, sag: number): Point[] {
  return Array.from({ length: LINE_POINTS + 1 }, (unused, step) => {
    const share = step / LINE_POINTS;
    return [
      tip[0] + (float[0] - tip[0]) * share,
      tip[1] + (float[1] - tip[1]) * share,
      tip[2] + (float[2] - tip[2]) * share - sag * 4 * share * (1 - share),
    ];
  });
}

/** The line's points as the marks draw a ribbon: each its width and colour. */
export const lineRibbon = (points: readonly Point[]) =>
  points.map((point) => ({ at: point, width: LINE_WIDTH, colour: LINE_COLOUR }));

/** How far out from the eye a first-person rod's tip is laid, metres: a muzzle's (combat/tracers.ts `MUZZLE_OUT`). */
const TIP_OUT = 0.55;

/** A point `[u, v]` of the 320 x 200 design screen in the world: out from the eye of `shot` along its ray through it,
 *  as the first person's rod tip is, `aspect` the view's width over its height. */
export function screenTip(shot: Shot, aspect: number, [fromLeft, down]: readonly [number, number]): Point {
  const { eye, forward, right, up } = frameOf(shot);
  const half = Math.tan(shot.fov / 2);
  const [across, upward] = [(fromLeft / 160 - 1) * half * aspect, (1 - down / 100) * half];
  const ray = [0, 1, 2].map((axis) => (forward[axis] ?? 0) + (right[axis] ?? 0) * across + (up[axis] ?? 0) * upward);
  const length = Math.hypot(...ray);
  return [0, 1, 2].map((axis) => (eye[axis] ?? 0) + ((ray[axis] ?? 0) / length) * TIP_OUT) as unknown as Point;
}
