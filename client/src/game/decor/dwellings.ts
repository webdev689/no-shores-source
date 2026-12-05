import { type Rect, type Space, type Storey, capOf } from './decorLaw.ts';
import { VILLA_HOUSES, type VillaHouse } from './villaHouses.ts';

/**
 * The spaces a player owns to decorate, each a room of its own: a home behind a house's shared door, in Overlook's
 * ranges (`tools/modules/ranges.py`: 8 m along, 6 m deep, one storey) or Underbough's villa, and every ship's cabin.
 * A villa house inside is as big as it is outside (`villaHouses.ts`): its ground storey on its footprint and, in a
 * house of two, its upper storey over it, jettied as it is, up a stair along its back wall. The cabin is
 * `tools/ships/build_cabin.py`'s, in its frame turned to the world's (its bow east, its port north): its stern's
 * bench, its table, bunk, desk, shelves and rack, its stairs and its stores by them stand where they were built, kept
 * clear, its middle and forward floor open.
 */

/** Who may come into a home or a cabin besides its owner: no one, their company, their guild, or anyone. */
export type Entry = 'private' | 'company' | 'guild' | 'open';
export const ENTRIES: readonly Entry[] = ['private', 'company', 'guild', 'open'];
/** How each reads on the owner's page. */
export const ENTRY_WORDS: Readonly<Record<Entry, string>> = {
  private: 'Only you',
  company: 'Your company',
  guild: 'Your guild',
  open: 'Anyone',
};

/** A rect on the floor, how high what stands on it reaches, and, for what stands clear of the floor, how high its
 *  underside is, metres. */
export type Solid = readonly [number, number, number, number, number, number?];

/** An open stair up a back wall, climbing east: its foot's west edge, its open side (north), the wall (south), each
 *  tread's run and each step's rise, and how many treads it has, the floor over it a step over the last. */
export interface Stair {
  readonly west: number;
  readonly north: number;
  readonly south: number;
  readonly tread: number;
  readonly rise: number;
  readonly treads: number;
}

/** A dwelling's room: its space, what is built in it that no one walks through, where one coming in stands and faces
 *  (radians clockwise from north), where its way out is, which "Leave" is offered within reach of, and where its
 *  upper floor lies open over its stair, and the stair, if it has one. */
export interface Dwelling {
  readonly space: Space;
  readonly solids: readonly Solid[];
  readonly arrive: readonly [number, number, number];
  readonly door: readonly [number, number];
  readonly well?: Rect;
  readonly stair?: Stair;
}

/** A home's floor, its height and its door's middle on its front wall, metres. */
const HOME_FLOOR: Rect = [0, 0, 8, 6];
const HOME_HEIGHT_M = 5.2;
const HOME_DOOR: readonly [number, number] = [4, 0];
/** The way in kept clear before the door: its width and depth into the room. */
const DOOR_CLEAR_M: readonly [number, number] = [1.8, 1.4];

export const HOME: Dwelling = {
  space: {
    floor: HOME_FLOOR,
    height: HOME_HEIGHT_M,
    cap: capOf(HOME_FLOOR),
    clear: [[HOME_DOOR[0] - DOOR_CLEAR_M[0] / 2, 0, HOME_DOOR[0] + DOOR_CLEAR_M[0] / 2, DOOR_CLEAR_M[1]]],
  },
  solids: [],
  arrive: [HOME_DOOR[0], 1, Math.PI],
  door: [HOME_DOOR[0], 0.3],
};

/** A rect in the cabin's own frame (x toward the bow, y to port: aft, starboard, fore, port) in the world's. */
const fromCabin = ([aft, starboard, fore, port]: Rect): Rect => [aft, -port, fore, -starboard];
/** The cabin's floor: 10 m long, 3.2 m either side of its middle; 3 m high. */
const CABIN_FLOOR: Rect = [-5, -3.2, 5, 3.2];
const CABIN_HEIGHT_M = 3;
/** Where `build_cabin.py`'s `Cabin.Inside` and `Cabin.Exit` stand: before the stairs' foot, and at it. */
const CABIN_INSIDE: readonly [number, number] = [0.5, 0];
const CABIN_EXIT: readonly [number, number] = [1, 0];

/** The cabin's built furniture in its own frame, each its rect and how high it stands, metres, as
 *  `tools/ships/cabin_props.py` and `build_cabin.py` build it. */
const CABIN_BUILT: readonly Solid[] = [
  [-5, -3.2, -4.45, 3.2, 0.55], // the bench under the stern windows
  [-3.45, -0.5, -1.75, 0.5, 0.76], // the table
  [-2.72, 0.63, -2.28, 1.07, 1.05], // its chairs
  [-2.72, -1.07, -2.28, -0.63, 1.05],
  [-4, -3.2, -2, -2.3, 2], // the curtained bunk to starboard
  [-1.87, -3.12, -1.03, -2.52, 0.6], // the sea chest by it
  [-4.1, 2.6, -2.7, 3.2, 1.3], // the desk to port
  [-2.43, 2.77, -0.97, 3.2, 2.16], // the bookshelf
  [-0.7, -3.2, 0.6, -2.88, 1.6], // the weapon rack
  [1.1, -0.66, 4.9, 0.66, 3], // the stairs up to the hatch
  [4.15, -3, 4.75, -2.4, 0.85], // the barrel and the crate by them
  [3.3, -3, 4, -2.4, 0.55],
];
/** A rect cut to the cabin's floor. */
const onFloor = ([west, north, east, south]: Rect): Rect => [
  Math.max(west, CABIN_FLOOR[0]),
  Math.max(north, CABIN_FLOOR[1]),
  Math.min(east, CABIN_FLOOR[2]),
  Math.min(south, CABIN_FLOOR[3]),
];
/** How far round each built piece the floor is kept clear, metres. */
const BUILT_CLEAR_M = 0.05;

export const CABIN: Dwelling = {
  space: {
    floor: CABIN_FLOOR,
    height: CABIN_HEIGHT_M,
    cap: capOf(CABIN_FLOOR),
    clear: [
      ...CABIN_BUILT.map(([aft, starboard, fore, port]) =>
        onFloor(
          fromCabin([aft - BUILT_CLEAR_M, starboard - BUILT_CLEAR_M, fore + BUILT_CLEAR_M, port + BUILT_CLEAR_M]),
        ),
      ),
      // The stairs' foot, where one comes down and goes back up.
      fromCabin([0.2, -0.75, 1.1, 0.75]),
    ],
  },
  solids: CABIN_BUILT.map(([aft, starboard, fore, port, top]) => [...fromCabin([aft, starboard, fore, port]), top]),
  arrive: [CABIN_INSIDE[0], -CABIN_INSIDE[1], -Math.PI / 2],
  door: [CABIN_EXIT[0], -CABIN_EXIT[1]],
};

/** A villa house's storeys inside as `explore_hub::houses` builds them outside: its ground storey's height, the
 *  floor over it, its upper storey's height, and how far that is jettied over the walls under it, metres. */
const GROUND_STOREY_M = 2.7;
const FLOOR_M = 0.25;
const UPPER_STOREY_M = 2.5;
const JETTY_M = 0.5;
/** Its stair up its back wall: how wide, the most a step rises, each step's tread, how far from the west wall its
 *  foot stands (the way onto it kept clear), and the floor kept clear at its head, metres. */
const STAIR_WIDE_M = 1;
const RISE_M = 0.2;
const TREAD_M = 0.28;
const STAIR_FROM_M = 1.2;
const LANDING_M = 0.8;
/** An open stair's parts: each tread's thickness; its strings' thickness and depth under its nosings; its rail's top
 *  over the nosings (and over the floor round its well), its width and depth; its balusters' side; its newels' side
 *  and how far they stand over the rail, metres. */
export const STAIR_M = {
  tread: 0.05,
  string: 0.05,
  stringDeep: 0.29,
  rail: 0.9,
  railWide: 0.06,
  railDeep: 0.05,
  baluster: 0.035,
  newel: 0.08,
  newelOver: 0.12,
} as const;

/** How high a stair's nosings stand at `x`: a rise at its foot, climbing a rise a tread. */
export const nosingAt = ({ west, tread, rise }: Stair, x: number): number => rise + ((x - west) * rise) / tread;

/** What of a stair no one walks through: each tread, the string and rail over its open side along it, its newels at
 *  its foot and head (that one from the ceiling under the floor over it), and the rail round its well on that floor,
 *  each side but its head's, behind it too where the floor runs on behind it. */
function stairSolids(stair: Stair, ceiling: number, behind: boolean): Solid[] {
  const { west, north, south, tread, rise, treads } = stair;
  const { rail, railWide, newel, newelOver } = STAIR_M;
  const [east, level] = [west + treads * tread, (treads + 1) * rise];
  const steps = Array.from({ length: treads }, (_unused, step): Solid[] => {
    const [from, to, top] = [west + step * tread, west + (step + 1) * tread, (step + 1) * rise];
    const side = nosingAt(stair, from) - STAIR_M.stringDeep;
    return [
      [from, north, to, south, top, top - STAIR_M.tread],
      [from, north, to, north + railWide, nosingAt(stair, to) + rail, side],
    ];
  });
  const around: Solid[] = [
    [west - railWide, north - railWide, east, north, level + rail, level],
    [west - railWide, north, west, behind ? south + railWide : south, level + rail, level],
  ];
  if (behind) around.push([west, south, east, south + railWide, level + rail, level]);
  return [
    ...steps.flat(),
    [west - newel / 2, north, west + newel / 2, north + newel, rise + rail + newelOver],
    [east - newel, north - railWide, east, north + railWide, level + rail + newelOver, ceiling],
    ...around,
  ];
}

/** A villa house's room: its ground floor its footprint, its door on its north wall where the town shows it (the
 *  right of one facing it outside is the room's west), and in a house of two storeys its stair rising east along its
 *  back wall to the upper floor, open over it. */
function villaDwelling([wide, deep, storeys, backJetty, door]: VillaHouse): Dwelling {
  const floor: Rect = [0, 0, wide, deep];
  const doorX = wide / 2 - door;
  const doorClear: Rect = [doorX - DOOR_CLEAR_M[0] / 2, 0, doorX + DOOR_CLEAR_M[0] / 2, DOOR_CLEAR_M[1]];
  const ways = { arrive: [doorX, 1, Math.PI] as const, door: [doorX, 0.3] as const };
  if (storeys < 2)
    return { space: { floor, height: GROUND_STOREY_M, cap: capOf(floor), clear: [doorClear] }, solids: [], ...ways };
  const level = GROUND_STOREY_M + FLOOR_M;
  const rises = Math.ceil(level / RISE_M);
  const [west, north] = [STAIR_FROM_M, deep - STAIR_WIDE_M];
  const stair: Stair = { west, north, south: deep, tread: TREAD_M, rise: level / rises, treads: rises - 1 };
  const east = west + stair.treads * TREAD_M;
  const upperFloor: Rect = [0, -JETTY_M, wide, deep + (backJetty ? JETTY_M : 0)];
  const { railWide } = STAIR_M;
  // Upstairs, the landing at the stair's head and the rail round its well are kept clear.
  const landing: Rect = [west - railWide, north - railWide, east + LANDING_M, deep + (backJetty ? railWide : 0)];
  const upper: Storey = { level, floor: upperFloor, height: UPPER_STOREY_M, clear: [landing] };
  // Downstairs, the stair, the way along its back to its foot and a landing before that way in are kept clear.
  const clear: Rect[] = [doorClear, [0, north, east, deep], [0, north - LANDING_M, west, north]];
  const space: Space = { floor, height: GROUND_STOREY_M, cap: capOf(floor, upperFloor), clear, upper };
  const solids = stairSolids(stair, GROUND_STOREY_M, backJetty);
  return { space, solids, well: [west, north, east, deep], stair, ...ways };
}

/** Underbough's houses' rooms, `villa-1` on. */
const VILLAS = VILLA_HOUSES.map(villaDwelling);
const villaOf = (key: string): Dwelling | undefined => VILLAS[Number(/^villa-([1-9]\d*)$/.exec(key)?.[1]) - 1];

/** What a home costs, in Aurem: 250 a square metre of its floor, every storey counted. */
const AUREM_A_SQUARE_METRE = 250;
const area = ([west, north, east, south]: Rect) => (east - west) * (south - north);
export const homePrice = ({ space }: Dwelling): number =>
  Math.round((area(space.floor) + (space.upper ? area(space.upper.floor) : 0)) * AUREM_A_SQUARE_METRE);
/** The most Aurem a character holds (`gear::character::AUREM_MOST`). */
export const AUREM_MOST = 100_000;
/** The most of one piece of furniture a character keeps owned (`gear::furniture::FURNITURE_MOST`). */
export const FURNITURE_MOST = 99;
/** The share of what a home cost that selling it pays back. */
export const SALE_SHARE = 0.85;
/** What selling a home bought for `paid` pays back. */
export const saleBack = (paid: number): number => Math.trunc(Math.max(0, paid) * SALE_SHARE);

/** A home's room by its house's key and its own id, and a cabin's by its owner's account's key (its id without
 *  hyphens, in lowercase). */
export const homeRoom = (key: string, home: string): string => `home-${key}-${home}`;
export const cabinRoom = (account: string): string => `cabin-${account.replaceAll('-', '').toLowerCase()}`;
/** A new home's own id: 16 hex digits, by chance. */
export const mintHome = (): string =>
  [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
/** Every house's key: an Overlook range's, west or east, and its door's number from the sea landward, 1 to 9; and
 *  Underbough's, `villa-1` on. */
export const HOME_KEYS: ReadonlySet<string> = new Set([
  ...['west', 'east'].flatMap((side) => Array.from({ length: 9 }, (_unused, nth) => `${side}-${nth + 1}`)),
  ...VILLAS.map((_unused, nth) => `villa-${nth + 1}`),
]);

/** What a dwelling's room's name says: a home by its house's key and its own id, or a cabin by its owner's key; null
 *  for any other room. */
export function dwellingOf(
  room: string,
): { readonly kind: 'home' | 'cabin'; readonly key: string; readonly home?: string } | null {
  const [, key = '', home] = /^home-(.+)-([0-9a-f]{16})$/.exec(room) ?? [];
  if (home && HOME_KEYS.has(key)) return { kind: 'home', key, home };
  const cabin = /^cabin-([0-9a-f]{32})$/.exec(room)?.[1];
  return cabin ? { kind: 'cabin', key: cabin } : null;
}

/** The dwelling of a kind and key: a home by its house's key, a cabin. */
export const dwellingIn = (kind: 'home' | 'cabin', key: string): Dwelling =>
  kind === 'cabin' ? CABIN : (villaOf(key) ?? HOME);
