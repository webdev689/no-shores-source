// Ships lying still in the sea by an island while a player walks it, each in its own hull, its sails furled, riding
// the sea's own swell as every other ship does: the player's own where it lies docked, while it is docked at this
// island; every ship parked there, as the land room tells, the player's own among them once the page no longer knows
// it docked (after a reload); and beside a social space's pier, as the Tower's
// Hangar showed the ships that brought its Guardians, the city's sloops at the places of its plan no player's ship
// lies in. A ship given her own look, rig, way and crew is drawn in them, as a harbour's Tithe ships are
// (`harbourShips.ts`).
import type { SeenShip } from '../network/messages.ts';
import { HULL_LINES, type HullLines } from '../ships/hullLines.ts';
import { hullSails, hullWaterline, SLOOP_HULL } from '../ships/hulls.ts';
import type { ShipLook } from '../ships/dress.ts';
import { SailRig } from '../ships/sails.ts';
import type { ShipCrew } from '../ships/shipCrew.ts';
import type { DrawnShip } from '../ships/shipModels.ts';
import { poseOnSwell } from '../ships/swellPose.ts';
import type { HullMask } from '../water/hullMask.ts';
import { freePlaces } from './berths.ts';
import type { Berthed } from './docking.ts';
import type { FriendlyWater } from './friendlyShips.ts';
import { type CityPlan, isCitySocial } from './nodes.ts';
import type { NodeInfo } from './worldData.ts';

/** A ship lying still: where, the way her bow points, and her hull; and, where she is no friendly ship lying idle, her
 *  look, her sails (one getting under way sets her own), her way through the water (m/s) and who is seen aboard. */
export interface LyingShip {
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly hull: number;
  readonly look?: ShipLook;
  readonly rig?: SailRig;
  readonly way?: number;
  readonly crew?: ShipCrew;
}

/** How a ship lying still is drawn where none is said: a friendly one. */
const FRIENDLY: ShipLook = { side: 'friendly' };

/** The player's own ship as the frames know it: where it lies docked, if it does, where it lies, and its hull. */
export interface OwnShip {
  readonly docked: Berthed | null;
  readonly lies: { readonly x: number; readonly y: number; readonly heading: number } | undefined;
  readonly hull: number | undefined;
}

/** How near the page's own ship a parked ship the land room tells of lies to be that same ship, metres: the sea
 *  keeps a ship docked where the page brought it to rest, and two ships never lie so close. */
const SAME_M = 5;

/** Each hull's sails furled: a rig never set, made once. */
const FURLED = new Map<number, SailRig>();
function furled(hull: number): SailRig {
  const rig = FURLED.get(hull) ?? new SailRig(hullSails(hull));
  FURLED.set(hull, rig);
  return rig;
}

/** Whether `node` stands by its island's coast, where ships lying off it are seen: any but a passage zone, which
 *  stands apart from it (`passages/passageReach.ts`, `zonePlace`). */
const byTheCoast = (node: Pick<NodeInfo, 'id'>): boolean => !node.id.startsWith('passage-');

/** Whether `node` is of the island a ship `docked` lies at, by its coast: that sea island's beach (its room named for
 *  its number, `isleRoomName`), or any node of the landmass but its sea islands'. */
function onIsland(node: Pick<NodeInfo, 'id' | 'continent'>, docked: Berthed): boolean {
  const { aim } = docked;
  if (aim.kind === 'isle') return node.id.startsWith(`isle-${aim.id}-`);
  return node.continent === docked.landmass && !node.id.startsWith('isle-') && byTheCoast(node);
}

/** The ships lying by the island a player walks at `node`: their own where it lies, while it is docked at this island;
 *  every ship parked here (`parked`, the land room's word), but the one lying where the page draws their own, and none
 *  in a passage zone; and at a city's social space (not a town) its pier's sloops (`plan`), in the places of it no
 *  player's ship lies in. */
export function shipsLying(
  node: Pick<NodeInfo, 'id' | 'continent' | 'kind'>,
  plan: Pick<CityPlan, 'social'> | null,
  own: OwnShip,
  parked: readonly SeenShip[],
): LyingShip[] {
  const { docked, lies } = own;
  const ownLying = docked && lies && onIsland(node, docked) ? [{ ...lies, hull: own.hull ?? SLOOP_HULL }] : [];
  // The room's word on the player's own ship lies where the page draws it: it is drawn once, as the page has it.
  const others = parked.filter(
    (ship) => byTheCoast(node) && ownLying.every((each) => Math.hypot(each.x - ship.x, each.y - ship.y) > SAME_M),
  );
  const players = [...ownLying, ...others.map(({ x, y, heading, hull }) => ({ x, y, heading, hull }))];
  const pier = isCitySocial(node) ? (plan?.social.moorings ?? []) : [];
  return [...players, ...freePlaces(pier, players).map(([x, y, heading]) => ({ x, y, heading, hull: SLOOP_HULL }))];
}

/** The ships lying still as a frame draws them at `time` (seconds), in friendly colours, their sails furled, riding
 *  the swell, and their still footprints on the water, each in its hull's own line from `lines`; one with a look,
 *  sails, way or crew of her own in them. */
export function mooredShips(
  lying: readonly LyingShip[],
  time: number,
  water: FriendlyWater,
  lines: Pick<HullLines, 'line'> = HULL_LINES,
): { ships: DrawnShip[]; hulls: HullMask[] } {
  const drawn = lying.map(({ x, y, heading, hull, look = FRIENDLY, rig = furled(hull), way = 0, crew }) => {
    const { lengthM, beamM } = hullWaterline(hull);
    const [halfLength, halfBeam] = [lengthM / 2, beamM / 2];
    const pose = poseOnSwell(water.swell, water.depthAt, { x, y, heading }, halfLength, halfBeam, time);
    const place = { x, y, z: pose.heave, heading, pitch: pose.pitch, roll: pose.roll };
    const ship: DrawnShip = { hull, place, rig, look, ...(crew && { crew }) };
    return { ship, footprint: { x, y, heading, halfLength, halfBeam, way, line: lines.line(hull) } };
  });
  return { ships: drawn.map((each) => each.ship), hulls: drawn.map((each) => each.footprint) };
}
