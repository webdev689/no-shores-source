import { type Rect, type Space, capOf } from './decorLaw.ts';

/**
 * The spaces a player owns to decorate, each a room of its own: a home behind one of the doors under the arcades of
 * Overlook's stone ranges, and the cabin every ship opens into. A home is the share of its range behind its door, as
 * `tools/modules/ranges.py` builds it: 8 m along the range, 6 m deep from the arcade's back wall, one storey high,
 * its door in the middle of its front wall. The cabin is `tools/ships/build_cabin.py`'s, in its frame turned to the
 * world's (its bow east, its port north): its stern's bench, its table, bunk, desk, shelves and rack, its stairs and
 * its stores by them stand where they were built, kept clear, its middle and forward floor open.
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

/** A rect on the floor and how high what stands on it reaches, metres. */
export type Solid = readonly [number, number, number, number, number];

/** A dwelling's room: its space, what is built in it that no one walks through, where one coming in stands and faces
 *  (radians clockwise from north), and where its way out is, which "Leave" is offered within reach of. */
export interface Dwelling {
  readonly space: Space;
  readonly solids: readonly Solid[];
  readonly arrive: readonly [number, number, number];
  readonly door: readonly [number, number];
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

/** What a home costs, in Aurem: by its floor, 250 a square metre. */
export const HOME_PRICE = Math.round((HOME_FLOOR[2] - HOME_FLOOR[0]) * (HOME_FLOOR[3] - HOME_FLOOR[1]) * 250);
/** The most Aurem a character holds (`gear::character::AUREM_MOST`). */
export const AUREM_MOST = 25_000;
/** The most of one piece of furniture a character keeps owned (`gear::furniture::FURNITURE_MOST`). */
export const FURNITURE_MOST = 99;
/** The share of what a home cost that selling it pays back. */
export const SALE_SHARE = 0.85;
/** What selling a home bought for `paid` pays back. */
export const saleBack = (paid: number): number => Math.trunc(Math.max(0, paid) * SALE_SHARE);

/** A home's room by its key, and a cabin's by its owner's account's key (its id without hyphens, in lowercase). */
export const homeRoom = (key: string): string => `home-${key}`;
export const cabinRoom = (account: string): string => `cabin-${account.replaceAll('-', '').toLowerCase()}`;
/** A home's key: the range it is in, west or east, and its door's number from the sea landward, 1 to 9. */
export const HOME_KEY = /^(west|east)-[1-9]$/;
const CABIN_KEY = /^[0-9a-f]{32}$/;

/** What a dwelling's room's name says: a home by its key, or a cabin by its owner's key; null for any other room. */
export function dwellingOf(room: string): { readonly kind: 'home' | 'cabin'; readonly key: string } | null {
  const [kind, ...rest] = room.split('-');
  const key = rest.join('-');
  if (kind === 'home' && HOME_KEY.test(key)) return { kind, key };
  if (kind === 'cabin' && CABIN_KEY.test(key)) return { kind, key };
  return null;
}

/** The dwelling a room's name names. */
export const dwellingIn = (kind: 'home' | 'cabin'): Dwelling => (kind === 'home' ? HOME : CABIN);
