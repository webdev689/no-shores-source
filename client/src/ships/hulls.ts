// The hulls the browser draws, by the number the wire carries for each ship, and what each one's manifest entry
// says of it: its waterline, its sails, the height of its masthead and the line of its upper gunports. Which hull a
// rank of ship sails is the naval crate's to say; the browser only draws the hull it is told.
import ships from '../../../content/ships/ships.json' with { type: 'json' };
import type { SailCorners } from './sails.ts';
import { BAR_OVER_M } from './shipBars.ts';
import type { Waterline } from './shipMesh.ts';

/** The hulls by their wire number: 0 the Sloop, 1 the Schooner, 2 the Brig, 3 the Frigate. */
export const HULL_NAMES = ['sloop', 'schooner', 'brig', 'frigate'] as const;
export type HullName = (typeof HULL_NAMES)[number];
export const SLOOP_HULL = 0;

type Point = readonly [number, number, number];
interface Entry {
  readonly waterline: { readonly length_m: number; readonly beam_m: number; readonly draught_m: number };
  readonly sails: readonly SailCorners[];
  readonly guns: readonly { readonly side: string; readonly mouth_m: Point }[];
  readonly boxes: { readonly hull: readonly [Point, Point] };
}
// The manifest is the export's own, in the repository: its entries are as `Entry` says.
const ENTRIES = ships.ships as unknown as Readonly<Record<HullName, Entry>>;

/** A hull's name by its wire number; a number the browser has no model for is drawn as the Sloop. */
export function hullName(hull: number): HullName {
  return HULL_NAMES[hull] ?? 'sloop';
}

/** The hull a captain's ship sails, by the room's word on it: at sea its `Hostile`'s `hull` and in a fleet its
 *  vessel's; in a fight's view its `hull_kind`, since `hull` there is its hull points (a fight's vessel is told by its
 *  `max_hull`). The Sloop where the room names none. */
export function hullOfCaptain(ship: {
  readonly hull?: number;
  readonly hull_kind?: number;
  readonly max_hull?: number;
}): number {
  return (ship.max_hull === undefined ? ship.hull : ship.hull_kind) ?? SLOOP_HULL;
}

/** Its waterline as its export measured it. */
export function hullWaterline(hull: number): Waterline {
  const { length_m, beam_m, draught_m } = ENTRIES[hullName(hull)].waterline;
  return { lengthM: length_m, beamM: beam_m, draughtM: draught_m };
}

/** Its hull's box as its export measured it, in its frame (x to its bow, y to starboard, z up from its waterline):
 *  its lowest corner, then its highest. */
export function hullBox(hull: number): readonly [Point, Point] {
  return ENTRIES[hullName(hull)].boxes.hull;
}

/** Its guns' mouths in its frame, as its export measured them. */
export function hullMouths(hull: number): readonly Point[] {
  return ENTRIES[hullName(hull)].guns.map((gun) => gun.mouth_m);
}

/** Its sails' corners as its export measured them. */
export function hullSails(hull: number): SailCorners[] {
  return [...ENTRIES[hullName(hull)].sails];
}

/** The top of its highest sail over its waterline, metres. */
function sailTop(hull: number): number {
  const points = hullSails(hull).flatMap((sail): Point[] =>
    sail.kind === 'gaff'
      ? [sail.throat, sail.peak]
      : sail.kind === 'stay'
        ? [sail.head]
        : [sail.head_port, sail.head_starboard],
  );
  return Math.max(...points.map((point) => point[2]));
}

/** How far over its waterline a hull's plate stands, metres: as far over its highest sail as the
 *  Sloop's is over its own. */
export function plateOverM(hull: number): number {
  return BAR_OVER_M + sailTop(hull) - sailTop(SLOOP_HULL);
}

/** Its stripe's line in its frame: its height over its waterline at its middle and its rise a metre toward its bow,
 *  metres. */
export interface HullPaint {
  readonly atM: number;
  readonly rise: number;
}

/** Its stripe, fitted through the mouths of its highest tier of guns, so it follows its sheer. */
export function hullPaint(hull: number): HullPaint {
  const mouths = hullMouths(hull);
  const highest = Math.max(...mouths.map((mouth) => mouth[2]));
  // A lower tier of guns stands a deck's height under the upper one; the upper tier's own mouths keep within a metre.
  const tier = mouths.filter((mouth) => mouth[2] > highest - 1);
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const [meanX, meanZ] = [mean(tier.map((mouth) => mouth[0])), mean(tier.map((mouth) => mouth[2]))];
  const spread = tier.reduce((sum, mouth) => sum + (mouth[0] - meanX) ** 2, 0);
  const rise = spread > 0 ? tier.reduce((sum, mouth) => sum + (mouth[0] - meanX) * (mouth[2] - meanZ), 0) / spread : 0;
  return { atM: meanZ - rise * meanX, rise };
}

/** Each of its guns, fore to aft along each side as its export numbered them: its side, and its mouth in its frame
 *  (metres to its bow, to its starboard, up from its waterline). */
export function hullGuns(hull: number): { readonly side: 'port' | 'starboard'; readonly mouth: Point }[] {
  return ENTRIES[hullName(hull)].guns.map((gun) => ({
    side: gun.side === 'starboard' ? 'starboard' : 'port',
    mouth: gun.mouth_m,
  }));
}

/** Each hull's bow guns' mouths and its fire barrels' mouth, in its frame, as the rules' arms set them
 *  (crates/naval/src/arms.rs): its export measures only its broadsides. */
const ENDS: Readonly<Record<HullName, { readonly bow: readonly Point[]; readonly stern: readonly Point[] }>> = {
  sloop: { bow: [[9.6, -0.35, 2.73]], stern: [[-10.0, 0, 2.25]] },
  schooner: { bow: [[12.0, -0.35, 2.97]], stern: [[-12.9, 0, 3.39]] },
  brig: {
    bow: [
      [13.6, -1.15, 3.82],
      [13.6, 1.15, 3.82],
    ],
    stern: [[-15.65, 0, 3.83]],
  },
  frigate: {
    bow: [
      [18.3, -1.15, 4.49],
      [18.3, 1.15, 4.49],
    ],
    stern: [[-19.3, 0, 4.39]],
  },
};

/** The mouths of one of its batteries in its frame: a broadside's guns, its bow guns, or its fire barrels' mouth. */
export function batteryMouths(hull: number, side: 'port' | 'starboard' | 'bow' | 'stern'): readonly Point[] {
  if (side === 'bow' || side === 'stern') return ENDS[hullName(hull)][side];
  return hullGuns(hull)
    .filter((gun) => gun.side === side)
    .map((gun) => gun.mouth);
}
