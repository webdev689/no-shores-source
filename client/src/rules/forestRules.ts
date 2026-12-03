// Explore's forest's two doors in the room module (crates/room-wasm/src/forest_door.rs): the tract a region's week's
// trip stands at a depth, laid whole, and its ground, each read whole and checked before anything is drawn from it,
// laid by the same rules the room lays it by, so the page draws and predicts on the room's own ground. Every point of
// a tract is in its own frame: metres, x east, y south, z up.
import { exportsOf } from '../../../server/roomExports.ts';
import { type IsleBlock, type IslePlacement, type Point2, readPassageHeights } from './passageRules.ts';

/** A way into or out of a tract: its middle on the trail and the way it faces, into the tract. */
export interface ForestDoor {
  readonly at: Point2;
  readonly facing: number;
}

/** A tract laid whole: its stop on the trip (how deep, its kind, the name it is shown by), the region's climate and
 *  kit, every module set in it, the blocks they stand as, the square its ground is laid in, its trail and how far
 *  either side of it is kept clear, and where a body arrives and faces, its way in and its way on. */
export interface ForestTract {
  readonly stop: { readonly depth: number; readonly kind: string; readonly name: string };
  readonly climate: string;
  readonly kit: string;
  readonly placements: readonly IslePlacement[];
  readonly blocks: readonly IsleBlock[];
  readonly ring: readonly Point2[];
  readonly trail: readonly Point2[];
  readonly trailHalf: number;
  readonly sites: {
    readonly arrive: Point2;
    readonly facing: number;
    readonly wayIn: ForestDoor;
    readonly wayOn: ForestDoor;
  };
}

type Raw = Record<string, unknown>;

const fail = (what: string): never => {
  throw new Error(`the forest's ${what}`);
};

const objectOf = (value: unknown, what: string): Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Raw) : fail(`${what} is no object`);

const finite = (value: unknown, what: string): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fail(`${what} is no number`);

const text = (value: unknown, what: string): string => (typeof value === 'string' ? value : fail(`${what} is no text`));

function numbers(value: unknown, count: number, what: string): number[] {
  if (!Array.isArray(value) || value.length !== count || !value.every((each) => Number.isFinite(each)))
    fail(`${what} is not ${count} numbers`);
  return value as number[];
}

const point = (value: unknown, what: string): Point2 => numbers(value, 2, what) as unknown as Point2;

function list<T>(value: unknown, what: string, each: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) fail(`${what} is no list`);
  return (value as unknown[]).map(each);
}

const doorOf = (value: unknown, what: string): ForestDoor => {
  const raw = objectOf(value, what);
  return { at: point(raw.at, `${what}'s place`), facing: finite(raw.facing, `${what}'s facing`) };
};

/** A tract as the room module answers it; null where the region has no forest. */
export function readForestTract(answer: string): ForestTract | null {
  if (answer === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(answer);
  } catch {
    fail('tract is not JSON');
  }
  const raw = objectOf(parsed, 'tract');
  const stop = objectOf(raw.stop, "tract's stop");
  const ground = objectOf(raw.ground, "tract's ground");
  const sites = objectOf(raw.sites, "tract's sites");
  const depth = finite(stop.depth, "stop's depth");
  if (!Number.isInteger(depth) || depth < 1) fail(`stop's depth ${depth} is no depth of a trip`);
  const trail = list(raw.trail, 'trail', (each) => point(each, 'a turn of the trail'));
  if (trail.length < 2) fail('trail has no way through');
  return {
    stop: { depth, kind: text(stop.kind, "stop's kind"), name: text(stop.name, "stop's name") },
    climate: text(raw.climate, "tract's climate"),
    kit: text(raw.kit, "tract's kit"),
    placements: list(ground.placements, 'placements', (each) => {
      const numbered = numbers(each, 7, 'a placement');
      if (!Number.isInteger(numbered[0]) || (numbered[0] ?? -1) < 0) fail('placement names no whole module');
      return numbered as unknown as IslePlacement;
    }),
    blocks: list(ground.blocks, 'blocks', (each) => numbers(each, 5, 'a block') as unknown as IsleBlock),
    ring: list(ground.ring, 'ring', (each) => point(each, 'a ring point')),
    trail,
    trailHalf: finite(raw.trailHalf, "trail's half breadth"),
    sites: {
      arrive: point(sites.arrive, 'arrival'),
      facing: finite(sites.facing, "arrival's facing"),
      wayIn: doorOf(sites.wayIn, 'way in'),
      wayOn: doorOf(sites.wayOn, 'way on'),
    },
  };
}

/** The room module's exports the forest's doors use. */
interface ForestExports {
  readonly memory: WebAssembly.Memory;
  reserve(length: number): number;
  release(address: number, length: number): void;
  room_forest_tract(week: number, depth: number, address: number, length: number): bigint;
  room_forest_heights(week: number, depth: number, address: number, length: number): bigint;
}

/** The forest's doors on an instance of the room module: a tract laid whole and its ground, each read whole. A
 *  module older than the forest has neither, and this throws saying so. */
export interface ForestDoors {
  tract(region: string, week: number, depth: number): ForestTract | null;
  heights(region: string, week: number, depth: number): Float64Array | null;
}

export function startForestDoors(module: WebAssembly.Module | WebAssembly.Instance): ForestDoors {
  const exports = exportsOf(module) as unknown as ForestExports;
  if (typeof exports.room_forest_tract !== 'function') throw new Error('this room module has no forest');
  const ask = (region: string, entry: (address: number, length: number) => bigint): Uint8Array => {
    const bytes = new TextEncoder().encode(region);
    const address = exports.reserve(bytes.length);
    new Uint8Array(exports.memory.buffer, address, bytes.length).set(bytes);
    let packed: bigint;
    try {
      packed = entry(address, bytes.length);
    } finally {
      exports.release(address, bytes.length);
    }
    const [handed, length] = [Number(packed >> 32n), Number(packed & 0xffff_ffffn)];
    const answer = new Uint8Array(exports.memory.buffer, handed, length).slice();
    exports.release(handed, length);
    return answer;
  };
  return {
    tract: (region, week, depth) =>
      readForestTract(
        new TextDecoder().decode(
          ask(region, (address, length) => exports.room_forest_tract(week, depth, address, length)),
        ),
      ),
    heights: (region, week, depth) =>
      readPassageHeights(ask(region, (address, length) => exports.room_forest_heights(week, depth, address, length))),
  };
}
