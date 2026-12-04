// What the rules lay in a dungeon beyond its cells, as the page reads them from the room's answer (`dungeon_door.rs`
// in room-wasm): the dressing, the great spaces and their sights, and what comes down.

import type { CrossingLaid } from './dungeonCrossings.ts';
import type { Box } from './dungeonLayout.ts';

type Triple = readonly [number, number, number];

/** A solid standing on its storey's floor: min x, min y, max x, max y and top. */
export type Standing = readonly [number, number, number, number, number];

/** A carved panel on a straight rock wall: its room, its two cells along the wall, the wall's side and its solid. */
export interface MuralLayout {
  readonly room: number;
  readonly cells: readonly [number, number];
  readonly wall: number;
  readonly solid: Standing;
}

/** A statue on its plinth in a room's corner: its room, its plinth's middle on the floor, the way it faces (a unit
 *  step east and south, toward its room's middle) and its solid. */
export interface StatueLayout {
  readonly room: number;
  readonly at: Triple;
  readonly facing: readonly [number, number];
  readonly solid: Standing;
}

/** A relic on its plinth: its room, where it rests on the plinth's top, its own light and the plinth's solid. */
export interface RelicLayout {
  readonly room: number;
  readonly at: Triple;
  readonly glow: Triple;
  readonly solid: Standing;
}

/** A great space: a whole block as deep as the dungeon, its floor room on its bottom storey and open air over it. Its
 *  kind is 0 a Chasm, 1 a Descent, 2 a Shaft or 3 a Crossing; its block is its number in the way's order; its entry
 *  and exit are the landings its doorways open onto (cells of the whole layout); and its ledges are boxes, in the
 *  order a body takes them from the entry. */
export interface SpaceLayout {
  readonly kind: number;
  readonly block: number;
  readonly entry: number;
  readonly exit: number;
  readonly floor: number;
  readonly ledges: readonly Box[];
  /** What stands and shows in it, in the whole layout's metres (crates/dungeon/src/sights.rs); none from a module
   *  older than them. Its solids are among the layout's boxes, after the fixtures' and before the landmarks'. */
  readonly sights?: SpaceSights;
  /** How a Crossing opens; none in any other kind, nor from a module older than them. */
  readonly crossing?: CrossingLaid | null;
  /** A Chasm's moving platform; none in any other kind, nor from a module older than them. */
  readonly platform?: PlatformLaid | null;
}

/** A Chasm's moving platform (crates/dungeon/src/platform.rs): the ledge it leaves from by its number (it shuttles
 *  between that one and the next), its middle where it waits at each, its half side, its underside and top (m), how
 *  long it waits at each (s) and how fast it glides between them on the whole (m/s). */
export interface PlatformLaid {
  readonly after: number;
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  readonly half: number;
  readonly bottom: number;
  readonly top: number;
  readonly wait: number;
  readonly speed: number;
}

/** A collapse: its kind as a breakable (5 a pillar, 6 a chandelier, 7 a leaning wall of masonry, 8 a scaffold), its
 *  room, the box a hit strikes, the side it falls to (none: straight down), the floor it crushes up to its room's
 *  ceiling, and the pillar it is by its number among `pillars`. */
export interface CollapseLaid {
  readonly kind: number;
  readonly room: number;
  readonly box: Box;
  readonly fall: number | null;
  readonly crushed: Box;
  readonly pillar: number | null;
}

/** A side by its number: 0 east, 1 south, 2 west and 3 north. */
export type SideNumber = number;

/** A great space's sights: a Chasm's piers (each its shaft, its flared foot and the ways, x and y, its arches spring
 *  toward), its colossus, a Descent's great braziers (boxes), its style's spectacle and a Chasm's vista on its
 *  floor. */
export interface SpaceSights {
  readonly piers: readonly { readonly shaft: Box; readonly foot: Box; readonly arches: readonly Pair[] }[];
  readonly colossus: ColossusLaid | null;
  readonly braziers: readonly Box[];
  readonly spectacle: SpectacleLaid | null;
  readonly vista: VistaLaid | null;
}

type Pair = readonly [number, number];

/** A colossus: its figure by its style (`king`, `crowned`, `saint`, `gaoler`, `idol`, `engine` or `barrowKing`), its
 *  height (m), whether it stands, and its parts in order: its plinth, then its legs, its body and its head (a toppled
 *  one's feet left on its plinth first), each its box and the share of its height it runs from and to; a part lying
 *  on its side names the side its height runs toward (`up`), and each the side it faces. */
export interface ColossusLaid {
  readonly figure: string;
  readonly height: number;
  readonly standing: boolean;
  readonly parts: readonly {
    readonly box: Box;
    readonly kind: 'plinth' | 'legs' | 'body' | 'head';
    readonly from: number;
    readonly to: number;
    readonly up: SideNumber | null;
    readonly front: SideNumber;
  }[];
}

/** A space's spectacle: a shaft of light (its middle, radius, top and foot), a waterfall down a wall's face (the
 *  wall's side, its sheet's ends on the wall, its top and foot, and its pool: x, y and radius), or giant fires in iron
 *  cressets (each where its fire burns, x, y and z, and its wall's side). */
export type SpectacleLaid =
  | { readonly kind: 'beam'; readonly at: Pair; readonly radius: number; readonly top: number; readonly foot: number }
  | {
      readonly kind: 'falls';
      readonly wall: SideNumber;
      readonly from: Pair;
      readonly to: Pair;
      readonly top: number;
      readonly foot: number;
      readonly pool: readonly [number, number, number];
    }
  | { readonly kind: 'fires'; readonly cressets: readonly (readonly [number, number, number, SideNumber])[] };

/** A Chasm's vista: a lake (its water's height and its shore's width along the walls) or a buried city (each building
 *  its kind, `house`, `tower`, `dome` or `colonnade`, its footprint, min x, min y, max x and max y, and its top). */
export type VistaLaid =
  | { readonly kind: 'lake'; readonly level: number; readonly shore: number }
  | {
      readonly kind: 'city';
      readonly buildings: readonly (readonly [string, readonly [number, number, number, number], number])[];
    };
