/**
 * Where a kept character may arrive, judged by the room that held it before (`characters.ts`), never by its page.
 * Overlook's social space takes anyone. Any other node's room takes a character that rejoins it, lands from the sea
 * with its ship off the node's island and region, comes through a gate from a node whose gate leads there, comes out
 * of the node's own dungeon, or comes back to the social space it last stood in; a dungeon's room or a run takes one
 * from its node's room, a guild dungeon's run from its guild's outpost alone. A join to the company in the room is the
 * keeper's (`keeping.ts`). A forest's block takes one on its trip, its hub town one come home (`forestArrival.ts`),
 * and a region's dungeon's run one from the sea with its ship off that region's coast.
 */

import islands from '../content/world/islands.json' with { type: 'json' };
import regionsTable from '../content/world/regions.json' with { type: 'json' };
import { nearestRegion, regionHolds } from '../client/src/overworld/regions.ts';
import { mouthOf } from '../client/src/game/missions.ts';
import { type KeptBody, homeFromForest, intoForest } from './forestArrival.ts';
import {
  forestRoom,
  isleRoom,
  nodeRoom,
  regionDungeonRoom,
  seaDungeonRoom,
  seaRoom,
  startedAtSea,
} from './roomNames.ts';

type Point = readonly [number, number];

/** Every island's regions (`content/world/regions.json`), their points as pairs, for the rule the island's tiles
 *  keep. */
export const REGIONS = regionsTable.flatMap(({ island, regions }) =>
  regions.map(({ name, centre: [x = 0, y = 0], anchorage: [east = 0, south = 0], nodes }) => ({
    island,
    name,
    centre: [x, y] as Point,
    anchorage: [east, south] as Point,
    nodes,
  })),
);

/** Whether a ship at `ship` lies off the region of `island` that holds node `id`, the one whose centre is nearest it,
 *  as the island's tiles show that region's places alone (`nearestRegion`, `regionHolds`); any node of an island with
 *  no regions, or one no region lists, as every region's tiles show it. */
export function offRegionOf(id: string, island: string, ship: Point): boolean {
  const own = REGIONS.filter((region) => region.island === island);
  const region = nearestRegion(own, ship);
  return region === null || regionHolds(own, region, id);
}

/** Where every session begins: Overlook's social space, one room at every tier. */
export const FIRST_ROOM = 'node-overlook-social';

/** Why a room turns away a character that came by no way leading to it. */
export const NO_WAY_HERE = 'Unreachable from here.';

/** How far off an island's coast a kept ship may lie to land there: the page offers a landfall within 30 km
 *  (`SIDE.coastReachM`), and the ship heaves to a moment after it does. */
export const LANDFALL_M = 32_000;

/** How near a living port city's centre a ship lies docked at its port, metres: its pier, and its roadstead about
 *  3.7 km out, where a ship anchors once the pier's places are taken (`berths.ts`), lie within it. */
export const PORT_REACH_M = 5_000;

/** Why the week's run launched from the Playlist turns away one whose ship is not docked at a port. */
export const DOCK_AT_PORT = 'Dock at a port to enter the dungeon of the week.';

/** What a node's room knows of where its node lies: its island (its continent's id) and that island's coast, and where
 *  the living port cities stand. */
export interface Reach {
  readonly continent: string;
  readonly coast: readonly Point[];
  /** Whether its island has no name yet, so its sea is locked: no one comes ashore there from the sea. */
  readonly locked: boolean;
  /** The living port cities' centres (`world::ports::MAIN_PORTS`), not a ruin's. */
  readonly ports: readonly Point[];
  /** Whether it is a social space, one a kept body comes back to where it last stood: an outpost's site, whose room
   *  keeps that place as a social space's does, is entered by its own ways alone. */
  readonly social: boolean;
}

/** A node as the bake's index lists it (`generated/nodes/index.json`). */
export interface Listed {
  readonly id: string;
  readonly kind: string;
  readonly continent: string;
}

/** A node's reach from the bake's index, the world layout's continents and the living port cities' centres; null for a
 *  node the index does not list. */
export function reachOf(
  index: readonly Listed[],
  continents: readonly { readonly id: string; readonly outline: readonly (readonly number[])[] }[],
  id: string,
  ports: readonly Point[] = [],
): Reach | null {
  const node = index.find((each) => each.id === id);
  if (!node) return null;
  const outline = continents.find((each) => each.id === node.continent)?.outline ?? [];
  const coast = outline.map(([x = 0, y = 0]): Point => [x, y]);
  const locked = !Object.hasOwn(islands, node.continent);
  return {
    continent: node.continent,
    coast,
    locked,
    ports,
    social: node.kind === 'social',
  };
}

/** Where a kept character's ship lies, as the sea last kept it; null for none, or a character that does not read. */
export function shipOf(body: string | null): Point | null {
  try {
    const lies = (JSON.parse(body ?? 'null') as { ship_at?: unknown } | null)?.ship_at;
    return Array.isArray(lies) && lies.length === 2 && lies.every(Number.isFinite)
      ? [lies[0] as number, lies[1] as number]
      : null;
  } catch {
    return null;
  }
}

/** The social space a kept body last stood in (its `last`, `gear::last::Last`): its node, null for none. */
export function stoodIn(body: string | null): string | null {
  try {
    const last = (JSON.parse(body ?? 'null') as { last?: { kind?: unknown; node?: unknown } | null } | null)?.last;
    return last?.kind === 'social' && typeof last.node === 'string' ? last.node : null;
  } catch {
    return null;
  }
}

/** A node's room by its whole name, or null for a room that is no node's. */
const nodeOf = (room: string | null) => (room?.startsWith('node-') ? nodeRoom(room.slice('node-'.length)) : null);

/** Whether a node's room is a run's. */
const inside = (place: NonNullable<ReturnType<typeof nodeRoom>>) => place.run !== null;

/** Whether a kept character may arrive in `room` by a way that needs no one there: from `from`, the room that held it
 *  before (null for none), its ship lying at `ship` as the sea kept it, the social space it last stood in `stood` (its
 *  node, null for none: `stoodIn`); `reach` is the node's, null where unknown. A room that is no node's is not
 *  judged here. Words instead turn the character away whatever way it came, one of its company playing there or not. */
export function arrives(
  room: string,
  from: string | null,
  ship: Point | null,
  reach: Reach | null,
  kept: KeptBody | null = null,
  stood: string | null = null,
): boolean | string {
  if (forestRoom(room)) return kept !== null && intoForest(room, from, kept.body, kept.week);
  const region = room === from ? null : regionDungeonRoom(room);
  if (region) return offRegion(region, from, ship, reach);
  if (!room.startsWith('node-') || room === from || room === FIRST_ROOM) return true;
  // Back to the social space it last stood in, as a character logs back in where it left one, whatever held it since.
  if (stood !== null && room === `node-${stood}` && reach?.social === true) return true;
  const [to, was] = [nodeOf(room), nodeOf(from)];
  if (!to) return false;
  if (forestRoom(from)) return kept !== null && homeFromForest(room, from, kept.body);
  // A run started at sea (from the Playlist, beside any port, or an Elite Dungeon's at Normal) is entered from the
  // sea alone; one at Normal, from its island's tile, with the ship off that island's coast. The week's run, launched
  // from the Playlist, only with the ship docked at a port, by any way.
  if (startedAtSea(room)) {
    const docked =
      !!ship && !!reach?.ports.some((port) => Math.hypot(ship[0] - port[0], ship[1] - port[1]) <= PORT_REACH_M);
    if (to.seas > 0 && to.playlist === null && !docked) return DOCK_AT_PORT;
    if (from === null || seaRoom(from) === null) return false;
    const offIsland = !!ship && !!reach && !reach.locked && toCoast(ship, reach.coast) <= LANDFALL_M;
    return to.seas > 0 || to.playlist !== null || offIsland;
  }
  // A guild dungeon's run is entered from its guild's outpost alone and left back to it, at whatever tier it runs.
  if ((to.guild !== null && inside(to)) || (was !== null && was.guild !== null && inside(was)))
    return was?.id === to.id && was.guild === to.guild && inside(was) !== inside(to);
  if (was && was.id === to.id) {
    // An outpost site's wild ground and a guild's plot on it are one place at Normal: a player walks between them.
    const plot = to.guild !== null || was.guild !== null;
    if (plot && !inside(to) && !inside(was) && was.seas === to.seas) return true;
    // Into a run from its node's room at any seas, as an Elite Dungeon's run (the week's at its own tier, or at
    // Normal) is its own tier whatever the seas; out of the node's own run at the seas it was gone into at.
    // The Worm's Throat from its Elite Dungeon's run at its tier, through the wall the run's room opened.
    if (to.throat) return was.run === to.run && !was.throat && was.seas === to.seas && was.playlist === null;
    if (inside(to)) return !inside(was);
    // A run started at sea is left back to the sea, never onto its dungeon's island.
    if (inside(was)) return was.seas === to.seas && !startedAtSea(from ?? '');
  }
  if (inside(to)) return false;
  // Ashore from the sea, which sails at Normal whatever tier the voyage set out at, the ship off its island's coast and
  // off the node's region where one lists it.
  if (from === null || seaRoom(from) === null || !reach || !ship || reach.locked) return false;
  return toCoast(ship, reach.coast) <= LANDFALL_M && offRegionOf(to.id, reach.continent, ship);
}

/** Whether a character comes into a region's dungeon from the sea, its ship lying off that region of its island: off
 *  the island's coast (`reach`, its island's), and nearest that region's centre of the island's own. */
function offRegion(
  region: { readonly island: string; readonly region: number },
  from: string | null,
  ship: Point | null,
  reach: Reach | null,
): boolean {
  if (from === null || seaRoom(from) === null || !ship || !reach || reach.locked) return false;
  const own = REGIONS.filter((each) => each.island === region.island);
  const lies = nearestRegion(own, ship);
  return lies !== null && lies === own[region.region] && toCoast(ship, reach.coast) <= LANDFALL_M;
}

/** An island's reach for a room of no node there, a region's dungeon's: its coast and whether its sea is locked. */
export function islandReach(
  continents: readonly { readonly id: string; readonly outline: readonly (readonly number[])[] }[],
  island: string,
): Reach {
  const outline = continents.find((each) => each.id === island)?.outline ?? [];
  const coast = outline.map(([x = 0, y = 0]): Point => [x, y]);
  return { continent: island, coast, locked: !Object.hasOwn(islands, island), ports: [], social: false };
}

/** How far a point lies from a ring's nearest edge, metres, as the page measures a ship off a coast. */
export function toCoast([x, y]: Point, ring: readonly Point[]): number {
  let nearest = Number.POSITIVE_INFINITY;
  ring.forEach(([fromX, fromY], index) => {
    const [toX, toY] = ring[(index + 1) % ring.length] ?? [fromX, fromY];
    const [edgeX, edgeY] = [toX - fromX, toY - fromY];
    const squared = edgeX * edgeX + edgeY * edgeY;
    const along = squared > 0 ? ((x - fromX) * edgeX + (y - fromY) * edgeY) / squared : 0;
    const share = Math.max(0, Math.min(1, along));
    nearest = Math.min(nearest, Math.hypot(fromX + edgeX * share - x, fromY + edgeY * share - y));
  });
  return nearest;
}

/** Whether a character that came from `from` comes out of the dungeon behind entrance `number` of the node's room
 *  `room`: by its one entrance an Elite Dungeon's run, at the room's seas; by a mission's mouth at its town's gate, its
 *  run; or by the Delve Gate, its guild dungeon's run at any tier. */
export function cameOutOf(room: string, from: string | null, number: number): boolean {
  const [to, was] = [nodeOf(room), nodeOf(from)];
  if (!to || !was || inside(to) || was.id !== to.id || startedAtSea(from ?? '')) return false;
  // Out of a guild dungeon's run, at any tier, before its outpost's Delve Gate, entrance 0.
  if (to.guild !== null || was.guild !== null) return was.guild === to.guild && was.run !== null && number === 0;
  if (was.seas !== to.seas) return false;
  // Out of a mission's run under its town's gate, by its mouth's number.
  if (was.mission !== null) return number === mouthOf(was.id, was.mission);
  return was.run !== null && number === 0;
}

/** Whether `cave` is the dungeon behind the door of the sea island whose room is `isle`: the island's seed folded to 32
 *  bits names it (`dungeonRoomName`, client/src/game/isleLaw.ts). */
function behindIsle(cave: string, isle: string | null): boolean {
  const [dungeon, island] = [seaDungeonRoom(cave), isleRoom(isle?.replace(/^isle-/, '') ?? '')];
  const whole = BigInt(island?.seed ?? 0);
  return dungeon !== null && island !== null && Number(BigInt.asUintN(32, whole ^ (whole >> 32n))) === dungeon.seed;
}

/** Whether a kept character arriving in `room` from `from`, the room that held it before (null for none), comes in
 *  with its ammunition full: in any place but the one it left, unless it goes into a dungeon by its door or back out
 *  of it, as a story mission's cave, an Elite Dungeon's door, a guild's Delve Gate, the Breach's gate, a sea island's
 *  door and a forest block's are gone into; another copy of the forest block it was in is no other place. */
export function fillsAmmo(room: string, from: string | null): boolean {
  if (room === from || behindIsle(room, from) || (seaDungeonRoom(from ?? '') !== null && seaRoom(room) !== null))
    return false;
  const [block, left] = [forestRoom(room), forestRoom(from)];
  const sameBlock = block && left && block.hub === left.hub && block.week === left.week && block.depth === left.depth;
  if (sameBlock) return false;
  const [to, was] = [nodeOf(room), nodeOf(from)];
  return !to || !was || to.id !== was.id || inside(to) === inside(was);
}
