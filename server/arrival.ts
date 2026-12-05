/**
 * Where a kept character may arrive, judged by the room that held it before (`characters.ts`), never by its page.
 * Overlook's social space takes anyone. Any other node's room takes a character that rejoins it, lands from the sea
 * with its ship off the node's island and region, comes through a gate from a node whose gate leads there, comes out
 * of the node's own dungeon, or comes back to the social space it last stood in; a dungeon's room or a run takes one
 * from its node's room, a guild dungeon's run from its guild's outpost alone. A join to the company in the room is the
 * keeper's (`keeping.ts`). A passage zone's room takes one on its kept dive (`intoPassage`), a patrol zone one that lit
 * a lamp in the zone it comes from, a forest's block one on its trip, its hub town one come home (`forestArrival.ts`),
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
  passageRoom,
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

/** What a node's room knows of where its node lies and what leads into it: its island (its continent's id) and that
 *  island's coast, the nodes whose gates lead into it, and where the living port cities stand. */
export interface Reach {
  readonly continent: string;
  readonly coast: readonly Point[];
  readonly gatedFrom: readonly string[];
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
  readonly gates?: readonly string[];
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
  const gatedFrom = index.filter((each) => each.gates?.includes(id)).map((each) => each.id);
  const locked = !Object.hasOwn(islands, node.continent);
  return {
    continent: node.continent,
    coast,
    gatedFrom,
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

/** Whether a node's room is a dungeon's or a run's. */
const inside = (place: NonNullable<ReturnType<typeof nodeRoom>>) => place.dungeon !== null || place.run !== null;

/** Whether `dungeon` is a patrol's dungeon at a harder tier than the patrol's room `patrol`. */
const harder = (dungeon: NonNullable<ReturnType<typeof nodeRoom>>, patrol: NonNullable<ReturnType<typeof nodeRoom>>) =>
  dungeon.dungeon !== null && dungeon.seas > patrol.seas;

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
  if (passageRoom(room)) return withWebs(kept) && intoPassage(room, from, kept);
  if (forestRoom(room)) return kept !== null && intoForest(room, from, kept.body, kept.week);
  const region = room === from ? null : regionDungeonRoom(room);
  if (region) return offRegion(region, from, ship, reach);
  if (!room.startsWith('node-') || room === from || room === FIRST_ROOM) return true;
  // Back to the social space it last stood in, as a character logs back in where it left one, whatever held it since.
  if (stood !== null && room === `node-${stood}` && reach?.social === true) return true;
  const [to, was] = [nodeOf(room), nodeOf(from)];
  if (!to) return false;
  const left = passageRoom(from);
  if (left) return withWebs(kept) && !inside(to) && to.guild === null && litHome(left, to, kept);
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
    // Into a dungeon from its node's room at its seas or, a patrol's, at a harder tier drawn for the character; an
    // Elite Dungeon's run (the week's at its own tier, or at Normal) from its node at any, as its tier is its own
    // whatever the seas; out of the node's own dungeon or run at the seas it was gone into at, or a patrol's dungeon's
    // to its patrol at the easier seas it was gone into from.
    // The Worm's Throat from its Elite Dungeon's run at its tier, through the wall the run's room opened.
    if (to.throat) return was.run === to.run && !was.throat && was.seas === to.seas && was.playlist === null;
    if (inside(to))
      return !inside(was) && (was.seas === to.seas || harder(to, was) || (to.dungeon === null && to.run !== null));
    // A run started at sea is left back to the sea, never onto its dungeon's island.
    if (inside(was)) return (was.seas === to.seas || harder(was, to)) && !startedAtSea(from ?? '');
  }
  if (inside(to)) return false;
  // Through a gate, from a node whose gate leads here, at the same seas.
  if (was && !inside(was) && was.seas === to.seas && reach?.gatedFrom.includes(was.id)) return true;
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
  return { continent: island, coast, gatedFrom: [], locked: !Object.hasOwn(islands, island), ports: [], social: false };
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
 *  `room`: that patrol's dungeon of the number or a run of it (at the room's seas or a harder tier), or by its one
 *  entrance an Elite Dungeon's run, at the room's seas; by a mission's mouth at its town's gate, its run; or by the
 *  Delve Gate,
 *  its guild dungeon's run at any tier. A crossing gate, named for the node it leads to, is come through from that
 *  node's own room at the room's seas. */
export function cameOutOf(room: string, from: string | null, number: number | string): boolean {
  const [to, was] = [nodeOf(room), nodeOf(from)];
  if (typeof number === 'string')
    return !!to && !!was && was.id === number && !inside(to) && !inside(was) && was.seas === to.seas && !to.guild;
  if (!to || !was || inside(to) || was.id !== to.id || startedAtSea(from ?? '')) return false;
  // Out of a guild dungeon's run, at any tier, before its outpost's Delve Gate, entrance 0.
  if (to.guild !== null || was.guild !== null) return was.guild === to.guild && was.run !== null && number === 0;
  if (was.seas !== to.seas && !harder(was, to)) return false;
  // Out of a mission's run under its town's gate, by its mouth's number past a patrol's dungeons'.
  if (was.mission !== null) return number === mouthOf(was.id, was.mission);
  return was.dungeon === number || (was.dungeon === null && was.run !== null && number === 0);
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
 *  of it, as a patrol's dungeons, a story mission's cave, an Elite Dungeon's door, a guild's Delve Gate, the Breach's
 *  gate, a sea island's door and a forest block's are gone into; another copy of the passage zone or the forest block
 *  it was in is no other place. */
export function fillsAmmo(room: string, from: string | null): boolean {
  if (room === from || behindIsle(room, from) || (seaDungeonRoom(from ?? '') !== null && seaRoom(room) !== null))
    return false;
  const [block, left] = [forestRoom(room), forestRoom(from)];
  const sameBlock = block && left && block.hub === left.hub && block.week === left.week && block.depth === left.depth;
  if (sameBlock) return false;
  const [here, there] = [passageRoom(room), passageRoom(from)];
  if (here && there && here.island === there.island && here.week === there.week && here.zone === there.zone)
    return false;
  const [to, was] = [nodeOf(room), nodeOf(from)];
  return !to || !was || to.id !== was.id || inside(to) === inside(was);
}

/** A patrol zone's gate crossing to another, named for the node it leads to, at its middle (`bake::crossings_of`). */
export interface Crossing {
  readonly name: string;
  readonly at: Point;
}

/** A node file's crossing gates, read leniently: none for a file with none, or no file. */
export const crossingsOf = (text: string | null): readonly Crossing[] => namedPlaces(text, 'crossings');

/** A patrol zone's landing zones, each named for the place nearest it, where a body lands (`bake::landings_of`):
 *  its landing's first. Read leniently, as its crossings are. */
export const landingsOf = (text: string | null): readonly Crossing[] => namedPlaces(text, 'landings');

/** A node file's list of named places under `key`, read leniently: none for a file with none, or no file. */
function namedPlaces(text: string | null, key: 'crossings' | 'landings'): readonly Crossing[] {
  try {
    const read = (JSON.parse(text ?? 'null') as Record<string, unknown> | null)?.[key];
    const each = (Array.isArray(read) ? read : []) as { name?: unknown; at?: unknown }[];
    return each.flatMap(({ name, at }) => {
      const [x, y] = Array.isArray(at) ? (at as unknown[]) : [];
      return typeof name === 'string' && typeof x === 'number' && typeof y === 'number' ? [{ name, at: [x, y] }] : [];
    });
  } catch {
    return [];
  }
}

/** The crossing gate toward the node a join says it crosses from (`?from=<node>`), or null for none of the room's. */
export function crossingAsked(request: Request, crossings: readonly Crossing[]): Crossing | null {
  const from = new URL(request.url).searchParams.get('from');
  return crossings.find((each) => each.name === from) ?? null;
}

/** The landing zone a join asks to land at (`?landing=<number>`), or null for none of the room's. */
export function landingAsked(request: Request, landings: readonly Crossing[]): Crossing | null {
  const asked = new URL(request.url).searchParams.get('landing');
  return asked !== null && /^[0-9]$/.test(asked) ? (landings[Number(asked)] ?? null) : null;
}

/** Where a node's room may stand a join: its gates' crossings to the others and its landing zones. */
export interface JoinPlaces {
  readonly crossings: readonly Crossing[];
  readonly landings: readonly Crossing[];
}

/** A node file's crossings and landing zones, for its patrol zone's room; none for a dungeon's or a run's (`open`). */
export const joinPlacesOf = (text: string | null, open: boolean): JoinPlaces =>
  open ? { crossings: crossingsOf(text), landings: landingsOf(text) } : { crossings: [], landings: [] };

/** Where a join is stood: at the gate it crossed by (`?from=`), named as the `door` it came through, else at the
 *  landing zone it chose (`?landing=`), through no door; null for neither. */
export function joinPlace(
  request: Request,
  places: JoinPlaces,
): { readonly at: Point; readonly door: string | null } | null {
  const across = crossingAsked(request, places.crossings);
  if (across) return { at: across.at, door: across.name };
  const landed = landingAsked(request, places.landings);
  return landed && { at: landed.at, door: null };
}

/** What the arrivals read of an island's passages' web for a week (`web_json`): its patrol zone, the zone behind each
 *  of its mouths, and each zone's number, the zones its ways on lead to and its lamp's number (null for none). */
export interface PassageWeb {
  readonly patrol: string;
  readonly mouths: readonly { readonly zone: number }[];
  readonly zones: readonly {
    readonly number: number;
    readonly onward: readonly number[];
    readonly lamp: number | null;
  }[];
}

/** What a passage's arrivals are judged by: the kept body and the week (`KeptBody`), and an island's passages' web for
 *  a week, null for none. */
export interface Passages extends KeptBody {
  readonly web: (island: string, week: number) => PassageWeb | null;
}

/** Whether what arrivals are judged by holds the passages' webs. */
function withWebs(kept: KeptBody | null): kept is Passages {
  return kept !== null && 'web' in kept;
}

/** The dive of a kept character's body, as `gear::dive::Dive` keeps it; empty for a body that does not read. */
interface Diving {
  readonly passage?: {
    readonly island?: unknown;
    readonly week?: unknown;
    readonly route?: unknown;
    readonly mouth?: unknown;
    readonly zone?: unknown;
    readonly depth?: unknown;
    readonly began?: unknown;
    readonly lamp?: unknown;
    readonly homeward?: unknown;
    readonly seas?: unknown;
    /** The zone it went on from, its number first, until it comes into the zone it went on to. */
    readonly from?: unknown;
  } | null;
}

function divingOf(body: string | null): Diving {
  try {
    const read: unknown = JSON.parse(body ?? 'null');
    return typeof read === 'object' && read !== null ? (read as Diving) : {};
  } catch {
    return {};
  }
}

/** Whether a kept character may come into the passage zone's room `room` from `from`: on a dive of its island, week
 *  and zone, by its route (a company's route's room for a company's dive, a public room for a public one); from the
 *  island's patrol zone, at the seas the dive began at, where it begins at the mouth leading to the zone or at the
 *  zone's lamp; from a passage zone of the same web and route whose ways on lead to it, as the dive went
 *  on from it once its deal was done there; or from another public copy of its zone. A dive gone on but not yet come
 *  into the zone it went to comes back into the zone it went on from, from that zone's room or a public copy of it,
 *  as a way on that fails stands the player where they were (`step_back`). */
function intoPassage(room: string, from: string | null, passages: Passages): boolean {
  const to = passageRoom(room);
  const diving = divingOf(passages.body);
  const dive = diving.passage;
  const back = Array.isArray(dive?.from) && dive.from[0] === to?.zone && dive?.homeward !== true;
  if (!to || !dive || dive.island !== to.island || dive.week !== to.week || (dive.zone !== to.zone && !back))
    return false;
  // Once the week turns, the web's ways lead elsewhere: no dive goes on into last week's.
  if ((dive.route === 'company') !== (to.run !== null) || to.week !== passages.week) return false;
  if (room === from) return true;
  const was = passageRoom(from);
  // Back into the zone gone on from: from its room, above, or another public copy of it.
  if (dive.zone !== to.zone)
    return was !== null && was.island === to.island && was.week === to.week && was.zone === to.zone && to.run === null;
  const web = passages.web(to.island, to.week);
  const zone = web?.zones.find((each) => each.number === to.zone);
  if (!web || !zone) return false;
  if (was)
    return (
      was.island === to.island &&
      was.week === to.week &&
      (was.run === null) === (to.run === null) &&
      // Another public copy of the dive's own zone, as a full one sends it on, or a zone its ways lead to.
      ((was.zone === to.zone && to.run === null) ||
        web.zones.some((each) => each.number === was.zone && each.onward.includes(to.zone)))
    );
  const patrol = nodeOf(from);
  if (!patrol || patrol.id !== web.patrol || inside(patrol) || patrol.guild !== null || patrol.seas !== seasOf(dive))
    return false;
  const lamp = typeof dive.lamp === 'number' ? dive.lamp : 0;
  if (lamp === 0) return typeof dive.mouth === 'number' && web.mouths[dive.mouth]?.zone === to.zone;
  // Begun at the zone's lamp, still at the depth it began at: the rules begin a dive there only at a lamp lit this
  // week or one whose zone's foes stand at or under the player's level (`begin_dive`), as only they can judge.
  return zone.lamp === lamp && typeof dive.began === 'number' && dive.began === dive.depth;
}

/** Whether a kept character comes home to the patrol zone `to` out of the passage zone `left`, as the rules sent it
 *  (`go_home`): its dive homeward from that very zone, whose lamp it lit this dive, to its island's patrol zone at the
 *  seas it began at. The dive is judged, not this week's lamps, which a week turned since may have cleared. */
function litHome(
  left: NonNullable<ReturnType<typeof passageRoom>>,
  to: NonNullable<ReturnType<typeof nodeOf>>,
  passages: Passages,
): boolean {
  const web = passages.web(left.island, left.week);
  const lamp = web?.zones.find((each) => each.number === left.zone)?.lamp ?? null;
  const dive = divingOf(passages.body).passage;
  if (web?.patrol !== to.id || lamp === null || !dive || dive.homeward !== true) return false;
  const here = dive.island === left.island && dive.week === left.week && dive.zone === left.zone;
  return here && typeof dive.lamp === 'number' && dive.lamp >= lamp && seasOf(dive) === to.seas;
}

/** The seas a dive began at, by their number (0 Normal, 1 Elite, 2 Abyss); a dive kept before it kept them, Normal. */
function seasOf(dive: NonNullable<Diving['passage']>): number {
  return Math.max(0, ['normal', 'elite', 'abyss'].indexOf(typeof dive.seas === 'string' ? dive.seas : 'normal'));
}
