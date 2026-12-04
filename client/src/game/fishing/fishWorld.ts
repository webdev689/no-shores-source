// A line at the water as the world shows it, ported from DFO's rod (combat/toolForge.js `castPoint`, `floatOf`,
// combat/fishLine.js `lineSag`): the float dangling under the rod's tip while it is drawn back, flying out in an arc,
// bobbing where it landed and dipping at each nibble, snatched under at the bite, then running with the fish across the
// water and drawn in as it is reeled; and the line from the rod's tip to it, sagging while slack and taut once the
// fish pulls. Everyone near sees every line. Metres, x east, y south, z up; the page decides nothing of it.
import { type ActView, FLY_S, LINE_NEAR_M } from './fishAct.ts';

type Point = readonly [number, number, number];
type Colour = readonly [number, number, number, number];

/** The float's ways (toolForge.js FLOAT): how far it hangs under the tip, how high it flies over its throw's middle,
 *  its bob on the water and how often a second, how far the bite snatches it under, and its height above the water,
 *  drawn large as Daggerfall draws a small thing. */
export const FLOAT = { hang: 0.35, arc: 1.6, bob: 0.025, bobHz: 0.6, dip: 0.07, height: 0.2 } as const;
/** How far a slack line sags at its middle, as a share of its length, and how many points it is drawn through. */
const SLACK_SAG = 0.08;
const LINE_POINTS = 12;
/** The line's width and colour: a pale cord, half seen against the water; the float's, white under a crimson cap. */
const LINE_WIDTH = 0.012;
const LINE_COLOUR: Colour = [0.86, 0.84, 0.76, 0.85];
const FLOAT_WIDTH = 0.07;
const FLOAT_BODY: Colour = [0.96, 0.95, 0.9, 1];
const FLOAT_CAP: Colour = [0.88, 0.34, 0.29, 1];
/** How far forward of the feet and how high over them a held rod's tip stands, metres. */
const ROD_REACH = [1.35, 2.35] as const;

/** Where a cast lands, from the angler's feet along its bearing, and its way forward along the water. */
export interface Cast {
  readonly from: Point;
  readonly at: Point;
  readonly forward: readonly [number, number];
}

/** A cast thrown `throwM` from `from` along `bearingDeg` (degrees clockwise from north), the water's surface there
 *  `surface` (the sea's, 0 m). */
export function castOf(from: Point, bearingDeg: number, throwM: number, surface = 0): Cast {
  const turn = (bearingDeg * Math.PI) / 180;
  const forward = [Math.sin(turn), -Math.cos(turn)] as const;
  return { from, at: [from[0] + forward[0] * throwM, from[1] + forward[1] * throwM, surface], forward };
}

/** Where a figure holding the rod out holds its tip, from its feet and its cast's bearing: forward and up from the
 *  hand at its shoulder. The first person's line starts there too: the rod's published frame keys no tip. */
export function figureTip(feet: Point, bearingDeg: number): Point {
  const turn = (bearingDeg * Math.PI) / 180;
  const [forwardX, forwardY] = [Math.sin(turn), -Math.cos(turn)];
  return [feet[0] + forwardX * ROD_REACH[0], feet[1] + forwardY * ROD_REACH[0], feet[2] + ROD_REACH[1]];
}

/** Where a fish on the line is on the water: `degrees` right of the cast's line, `metres` from the angler. */
export function fishOnWater(cast: Cast, degrees: number, metres: number): Point {
  const turn = (degrees * Math.PI) / 180;
  const [along, aside] = [Math.cos(turn), Math.sin(turn)];
  const [forwardX, forwardY] = cast.forward;
  // Right of the way faced (y south): forward turned a quarter clockwise.
  const [rightX, rightY] = [-forwardY, forwardX];
  const way = [forwardX * along + rightX * aside, forwardY * along + rightY * aside] as const;
  return [cast.from[0] + way[0] * metres, cast.from[1] + way[1] * metres, cast.at[2]];
}

/** The float now: where it is and how much of it the water hides (0 to 1). */
export interface Float {
  readonly at: Point;
  readonly sunk: number;
}

/** The float for an act, the rod's tip at `tip`, its cast's landing `cast`, at `now` seconds; none once ended. */
export function floatOf(view: ActView, tip: Point, cast: Cast, now: number): Float | null {
  switch (view.phase) {
    case 'wind':
      return { at: [tip[0], tip[1], tip[2] - FLOAT.hang], sunk: 0 };
    case 'fly': {
      const share = Math.min(1, Math.max(0, view.clock / FLY_S));
      const along = (axis: 0 | 1 | 2) => tip[axis] + (cast.at[axis] - tip[axis]) * share;
      return { at: [along(0), along(1), along(2) + FLOAT.arc * Math.sin(Math.PI * share)], sunk: 0 };
    }
    case 'wait': {
      const nibble = Math.max(0, Math.min(1, view.nibble));
      const bob = FLOAT.bob * Math.sin(2 * Math.PI * FLOAT.bobHz * now) - FLOAT.dip * 0.6 * nibble;
      return { at: [cast.at[0], cast.at[1], cast.at[2] + bob], sunk: 0.2 + 0.45 * nibble };
    }
    case 'tug':
      return { at: [cast.at[0], cast.at[1], cast.at[2] - FLOAT.dip], sunk: 0.75 };
    case 'haul': {
      const metres = view.lineM > 0 ? view.lineM : LINE_NEAR_M;
      return { at: fishOnWater(cast, view.fishDeg, metres), sunk: view.fighting ? 1 : 0.6 };
    }
    default:
      return null;
  }
}

/** How far the line sags at its middle, metres: slack while the float waits, straight otherwise. */
export const sagOf = (view: ActView, length: number): number => (view.phase === 'wait' ? length * SLACK_SAG : 0);

/** The line from `tip` to `float`, sagging `sag` metres at its middle, as points along it. */
export function linePoints(tip: Point, float: Point, sag: number): Point[] {
  return Array.from({ length: LINE_POINTS + 1 }, (_unused, step) => {
    const share = step / LINE_POINTS;
    return [
      tip[0] + (float[0] - tip[0]) * share,
      tip[1] + (float[1] - tip[1]) * share,
      tip[2] + (float[2] - tip[2]) * share - sag * 4 * share * (1 - share),
    ] as const;
  });
}

/** A ribbon's points: each its width and colour. */
export type RibbonPoint = { readonly at: Point; readonly width: number; readonly colour: Colour };

/** The line's points as the marks draw a ribbon. */
export const lineRibbon = (points: readonly Point[]): RibbonPoint[] =>
  points.map((point) => ({ at: point, width: LINE_WIDTH, colour: LINE_COLOUR }));

/** The float as two short upright ribbons, its white body and its cap (crimson on the plain rod, else the skin's),
 *  the water hiding `sunk` of it. */
export function floatRibbons(float: Float, cap: Colour = FLOAT_CAP): RibbonPoint[][] {
  const [x, y, z] = float.at;
  const shown = FLOAT.height * (1 - Math.max(0, Math.min(1, float.sunk)));
  if (shown <= 0.005) return [];
  const piece = (from: number, to: number, colour: Colour): RibbonPoint[] => [
    { at: [x, y, z + from], width: FLOAT_WIDTH, colour },
    { at: [x, y, z + to], width: FLOAT_WIDTH, colour },
  ];
  return [piece(0, shown * 0.6, FLOAT_BODY), piece(shown * 0.6, shown, cap)];
}
