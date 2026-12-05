// Explore's forest's doors in the room module (crates/room-wasm/src/forest_door.rs, `forest_mission_door.rs`): the
// tract a hub town's week's trip stands at a depth, or a forest mission's block, laid whole, and its ground, each read
// whole and checked before anything is drawn from it, laid by the same rules the room lays it by, so the page draws and
// predicts on the room's own ground. Every point of a tract is in its own frame: metres, x east, y south, z up.
import { exportsOf } from '../../../server/roomExports.ts';
import {
  answerChecks,
  askRoom,
  type IsleBlock,
  type IslePlacement,
  type Point2,
  readHeights,
  u32,
} from './roomAnswers.ts';

/** A way into or out of a tract: its middle on the trail and the way it faces, into the tract. */
export interface ForestDoor {
  readonly at: Point2;
  readonly facing: number;
}

/** A dungeon's tiers, as the held map names them. */
type Tier = 'normal' | 'elite' | 'abyss';

/** A block's dungeon's door (crates/room/src/forest_dungeon.rs): where it stands and the way out of it, its module
 *  set on the ground and the blocks it stands as, and the style, seed and tier of the dungeon behind it. */
export interface ForestDungeonDoor extends ForestDoor {
  readonly module: IslePlacement | null;
  readonly blocks: readonly IsleBlock[];
  readonly style: string;
  readonly seed: number;
  readonly tier: Tier;
}

/** Where nothing grows: a middle and how far round it, metres. */
export interface ForestBare {
  readonly at: Point2;
  readonly reach: number;
}

/** A block's pond (crates/wilds `pond.rs`): its middle, the height its water stands at and its bed's under the middle,
 *  and how far round its middle nothing grows. */
export interface ForestPond {
  readonly at: Point2;
  readonly level: number;
  readonly bed: number;
  readonly reach: number;
}

/** One of a block's dead (crates/room `forest_dead.rs`): where it lies and the way it faces, what it is (posed where
 *  it fell, beside a note to read, or to search), its note's place among the notes (a note's alone) and the number
 *  its look is drawn from. */
export interface ForestDead {
  readonly at: Point2;
  readonly facing: number;
  readonly kind: 'posed' | 'note' | 'search';
  readonly note: number;
  readonly look: number;
}

/** A tract laid whole: its stop on the trip (how deep, its kind, the name it is shown by), the forest's climate, the
 *  middle of the region round its hub in the world (whose sky lights it), every module set in it, the blocks they
 *  stand as, where nothing grows (under a cave's roof), the square its ground is laid in, its trail and how far either
 *  side of it is kept clear, where a body arrives and faces, its way in and its way on, whether it is barren (the
 *  Grey Tithe's waves shut its way on until the last is down), its dungeon's door, where it has one, its dead,
 *  where its questline's marked body lies and its cache stands, its life skills' nodes in the room's order, as an
 *  island's plan lists them (`islePlan.ts`): the placement each is, and 0 a tree or 2 a fern; and its pond, where it
 *  holds one. */
export interface ForestTract {
  readonly stop: { readonly depth: number; readonly kind: string; readonly name: string };
  readonly climate: string;
  readonly regionAt: Point2;
  readonly placements: readonly IslePlacement[];
  readonly blocks: readonly IsleBlock[];
  readonly bare: readonly ForestBare[];
  readonly ring: readonly Point2[];
  readonly trail: readonly Point2[];
  readonly trailHalf: number;
  readonly sites: {
    readonly arrive: Point2;
    readonly facing: number;
    readonly wayIn: ForestDoor;
    readonly wayOn: ForestDoor;
  };
  readonly barren: boolean;
  readonly door: ForestDungeonDoor | null;
  readonly dead: readonly ForestDead[];
  readonly marks: { readonly body: Point2; readonly cache: Point2 };
  readonly nodes: readonly (readonly [placement: number, growth: number])[];
  readonly pond: ForestPond | null;
}

/** Every block a body stands against in a tract: its modules' and its dungeon's door's. */
export const tractBlocks = (tract: ForestTract): readonly IsleBlock[] => [
  ...tract.blocks,
  ...(tract.door?.blocks ?? []),
];

const { fail, objectOf, finite, whole, text, numbers, point, list, oneOf, parsed, placement, block, ring } =
  answerChecks("the forest's");

/** A bearing in radians, clockwise from north: one past a whole turn either way was sent in degrees. */
const bearing = (value: unknown, what: string): number => {
  const radians = finite(value, what);
  return Math.abs(radians) <= 2 * Math.PI ? radians : fail(`${what} ${radians} is no bearing in radians`);
};

const bareOf = (value: unknown): ForestBare => {
  const [x = NaN, y = NaN, reach = NaN] = numbers(value, 3, 'a bare ground');
  return reach > 0 ? { at: [x, y], reach } : fail(`a bare ground's reach ${reach} bares nothing`);
};

const DEAD_KINDS: readonly ForestDead['kind'][] = ['posed', 'note', 'search'];
/** What a block's node is, as an island's plan numbers it: 0 a tree, 2 a fern (a shrub); its rocks are none. */
const NODE_GROWTHS: readonly number[] = [0, 2];

const deadOf = (value: unknown): ForestDead => {
  const raw = objectOf(value, 'a body');
  return {
    ...{ at: point(raw.at, "a body's place"), facing: bearing(raw.facing, "a body's facing") },
    ...{ kind: oneOf(raw.kind, DEAD_KINDS, "a body's kind"), note: whole(raw.note, "a body's note") },
    look: whole(raw.look, "a body's look"),
  };
};

const doorOf = (value: unknown, what: string): ForestDoor => {
  const raw = objectOf(value, what);
  return { at: point(raw.at, `${what}'s place`), facing: bearing(raw.facing, `${what}'s facing`) };
};

const TIERS: readonly Tier[] = ['normal', 'elite', 'abyss'];

/** A block's pond as the room module answers it: its water over its bed; null where the block holds none. */
const pondOf = (value: unknown): ForestPond | null => {
  if (value === null) return null;
  const raw = objectOf(value, "tract's pond");
  const [level, bed, reach] = [
    finite(raw.level, "pond's level"),
    finite(raw.bed, "pond's bed"),
    finite(raw.reach, "pond's reach"),
  ];
  if (!(level > bed)) fail(`pond's water ${level} stands over no bed at ${bed}`);
  if (!(reach > 0)) fail(`pond's reach ${reach} keeps nothing clear`);
  return { at: point(raw.at, "pond's middle"), level, bed, reach };
};

/** A block's dungeon's door as the room module answers it; null where the block has none. */
const dungeonDoorOf = (value: unknown): ForestDungeonDoor | null => {
  if (value === null) return null;
  const raw = objectOf(value, "dungeon's door");
  const tier = oneOf(raw.tier, TIERS, "dungeon's tier");
  const seed = finite(raw.seed, "dungeon's seed");
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) fail(`dungeon's seed ${seed} is no 32-bit seed`);
  return {
    ...doorOf(raw, "dungeon's door"),
    module: raw.module === null ? null : placement(raw.module),
    blocks: list(raw.blocks, "door's blocks", (each) => block(each)),
    style: text(raw.style, "dungeon's style"),
    seed,
    tier,
  };
};

/** A quest place of a forest mission's block: its name, its middle and how far round it it reaches. */
export interface ForestPlace {
  readonly name: string;
  readonly at: Point2;
  readonly radius: number;
}

/** A forest mission's block (crates/room `forest_mission.rs`): its tract, at depth 0, and its places in the way's
 *  order, its boss's last. */
export interface MissionBlock {
  readonly tract: ForestTract;
  readonly places: readonly ForestPlace[];
}

const placeOf = (value: unknown): ForestPlace => {
  const raw = objectOf(value, 'a place');
  const radius = finite(raw.radius, "a place's reach");
  if (!(radius > 0)) fail(`a place's reach ${radius} holds nothing`);
  return { name: text(raw.name, "a place's name"), at: point(raw.at, "a place's middle"), radius };
};

/** A forest mission's block as the room module answers it; null for a mission not out in the forest. */
export function readMissionBlock(answer: string): MissionBlock | null {
  const tract = readForestTract(answer, 0);
  if (!tract) return null;
  const places = list(parsed(answer, 'tract').places, 'places', placeOf);
  return places.length > 0 ? { tract, places } : fail('a mission block has no places');
}

/** A tract as the room module answers it, a block of a trip at a depth from 1, or a mission's at depth 0 (`mission`
 *  0); null where the hub has no forest. */
export function readForestTract(answer: string, mission?: 0): ForestTract | null {
  if (answer === '') return null;
  const raw = parsed(answer, 'tract');
  const stop = objectOf(raw.stop, "tract's stop");
  const ground = objectOf(raw.ground, "tract's ground");
  const sites = objectOf(raw.sites, "tract's sites");
  const marks = objectOf(raw.marks, "tract's marks");
  const depth = finite(stop.depth, "stop's depth");
  if (mission === 0 ? depth !== 0 : !Number.isInteger(depth) || depth < 1)
    fail(`stop's depth ${depth} is no depth of a ${mission === 0 ? "mission's block" : 'trip'}`);
  const trail = list(raw.trail, 'trail', (each) => point(each, 'a turn of the trail'));
  if (trail.length < 2) fail('trail has no way through');
  const trailHalf = finite(raw.trailHalf, "trail's half breadth");
  if (!(trailHalf > 0)) fail(`trail's half breadth ${trailHalf} keeps nothing clear`);
  const laidRing = ring(ground.ring);
  const arrive = point(sites.arrive, 'arrival');
  const [easts, souths] = [laidRing.map(([x]) => x), laidRing.map(([, y]) => y)];
  if (
    arrive[0] < Math.min(...easts) ||
    arrive[0] > Math.max(...easts) ||
    arrive[1] < Math.min(...souths) ||
    arrive[1] > Math.max(...souths)
  )
    fail(`arrival [${arrive.join(', ')}] lies outside its ground`);
  const [wayIn, wayOn] = [doorOf(sites.wayIn, 'way in'), doorOf(sites.wayOn, 'way on')];
  const placements = list(ground.placements, 'placements', placement);
  const nodeOf = (value: unknown): readonly [number, number] => {
    const [piece = NaN, growth = NaN] = numbers(value, 2, 'a node');
    if (whole(piece, "a node's placement") >= placements.length) fail(`a node is placement ${piece}, past the tract's`);
    return NODE_GROWTHS.includes(growth) ? [piece, growth] : fail(`a node's growth ${growth} is no tree's nor fern's`);
  };
  // The doors stand at the trail's ends (crates/wilds `Tract::lay`).
  for (const [door, end, what] of [
    [wayIn, trail[0], 'way in'],
    [wayOn, trail[trail.length - 1], 'way on'],
  ] as const)
    if (Math.hypot(door.at[0] - (end?.[0] ?? NaN), door.at[1] - (end?.[1] ?? NaN)) > 1e-6)
      fail(`${what} stands off the trail's end`);
  return {
    stop: { depth, kind: text(stop.kind, "stop's kind"), name: text(stop.name, "stop's name") },
    climate: text(raw.climate, "tract's climate"),
    regionAt: point(raw.regionAt, "region's middle"),
    placements,
    blocks: list(ground.blocks, 'blocks', (each) => block(each)),
    bare: list(raw.bare, 'bare grounds', bareOf),
    ring: laidRing,
    trail,
    trailHalf,
    sites: { arrive, facing: bearing(sites.facing, "arrival's facing"), wayIn, wayOn },
    barren: raw.barren === true,
    door: dungeonDoorOf(raw.door ?? null),
    dead: list(raw.dead, 'dead', deadOf),
    marks: { body: point(marks.body, "the marked body's place"), cache: point(marks.cache, "the cache's place") },
    nodes: list(raw.nodes, 'nodes', nodeOf),
    pond: pondOf(raw.pond ?? null),
  };
}

/** The room module's exports the forest's doors use. */
interface ForestExports {
  readonly memory: WebAssembly.Memory;
  reserve(length: number): number;
  release(address: number, length: number): void;
  room_forest_tract(week: number, depth: number, address: number, length: number): bigint;
  room_forest_heights(week: number, depth: number, address: number, length: number): bigint;
  room_mission_tract(address: number, length: number): bigint;
  room_mission_heights(address: number, length: number): bigint;
}

/** The forest's doors on an instance of the room module: a tract laid whole and its ground, each read whole, a
 *  block of a trip's by its hub town, week and depth, a forest mission's block's by its mission's id. A module older
 *  than the forest has none, and this throws saying so. */
export interface ForestDoors {
  tract(hub: string, week: number, depth: number): ForestTract | null;
  heights(hub: string, week: number, depth: number): Float64Array | null;
  mission(id: string): MissionBlock | null;
  missionHeights(id: string): Float64Array | null;
}

export function startForestDoors(module: WebAssembly.Module | WebAssembly.Instance): ForestDoors {
  const exports = exportsOf(module) as unknown as ForestExports;
  const doors = ['room_forest_tract', 'room_forest_heights', 'room_mission_tract', 'room_mission_heights'] as const;
  if (doors.some((door) => typeof exports[door] !== 'function')) throw new Error('this room module has no forest');
  // A depth of the trip counts from 1.
  const stop = (week: number, depth: number): [number, number] =>
    depth >= 1 ? [u32(week, 'week'), u32(depth, 'depth')] : fail(`depth ${depth} is no depth of a trip`);
  return {
    tract: (hub, week, depth) => {
      const [onWeek, atDepth] = stop(week, depth);
      const tract = readForestTract(
        new TextDecoder().decode(
          askRoom(exports, hub, (address, length) => exports.room_forest_tract(onWeek, atDepth, address, length)),
        ),
      );
      if (tract && tract.stop.depth !== atDepth) fail(`tract asked at depth ${atDepth} stands at ${tract.stop.depth}`);
      return tract;
    },
    heights: (hub, week, depth) => {
      const [onWeek, atDepth] = stop(week, depth);
      return readHeights(
        askRoom(exports, hub, (address, length) => exports.room_forest_heights(onWeek, atDepth, address, length)),
        fail,
      );
    },
    mission: (id) =>
      readMissionBlock(
        new TextDecoder().decode(
          askRoom(exports, id, (address, length) => exports.room_mission_tract(address, length)),
        ),
      ),
    missionHeights: (id) =>
      readHeights(
        askRoom(exports, id, (address, length) => exports.room_mission_heights(address, length)),
        fail,
      ),
  };
}
