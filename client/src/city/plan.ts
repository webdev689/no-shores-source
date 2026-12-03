// A city's plan as the city crate serialises it, a port city's or a ruin's, and the climate its pictures are drawn
// in. The land worker hands the plan over as JSON; this layer only reads it.
import type { RockShape } from '../rules/rockMesh.ts';
import type { Climate, Season } from '../textures/picture.ts';
import type { Grain } from './walkGrain.ts';

/** A cell's side in metres: the city's survey of its ground, and the drawing's index of what stands where. */
export const CELL_M = 102.4;

/** A solid's shape and what it takes: a column's faces round and its top's share of its base, a dome's faces round,
 *  a frustum's top share, an arch's opening as a share of its height, a natural rock's seed (../rules/rockMesh.ts),
 *  a module's surface group (./modules.ts). */
export type SolidShape =
  | { readonly shape: 'block' }
  | { readonly shape: 'column'; readonly sides: number; readonly top: number }
  | { readonly shape: 'dome'; readonly sides: number }
  | { readonly shape: 'pyramid'; readonly top: number }
  | { readonly shape: 'gable' }
  | { readonly shape: 'arch'; readonly opening: number }
  | { readonly shape: 'module'; readonly module: number; readonly group: number }
  | RockShape;

export type SolidMaterial =
  | 'stone'
  | 'trim'
  | 'roof'
  | 'timber'
  | 'plaster'
  | 'paving'
  | 'path'
  | 'lawn'
  | 'earth'
  | 'gold'
  | 'iron'
  | 'bone'
  | 'glow'
  | 'water'
  | 'rubble'
  | 'chalk'
  | 'turf'
  | 'canvas'
  | 'crystal'
  | 'bark'
  | ClothMaterial;

/** Cloth's plain dyed colours (the city crate's `Material`): linen, crimson, verdant, black, straw, and each
 *  faction's dye. */
export type ClothMaterial =
  'linen' | 'crimson' | 'verdant' | 'black' | 'straw' | 'stormcaller_blue' | 'lamplighter_gold' | 'veiled_dusk';

/** One solid: the middle of its base in world metres (z up), its width, depth and height, its turn clockwise from
 *  north (its own x east and y south at 0), its lean toward its own +y and its roll about its own y, radians. */
export type Solid = SolidShape & {
  readonly at: readonly [number, number, number];
  readonly size: readonly [number, number, number];
  readonly turn: number;
  readonly lean: number;
  readonly roll: number;
  readonly material: SolidMaterial;
};

/** What a cell's ground is and what it is used for. Only a levelled cell carries its level: the survey's, which only
 *  the landmark's cells and the forecourts are set to (`pads`); the town stands on the land itself. */
export type PlanCell = {
  readonly column: number;
  readonly row: number;
  readonly ground: 'level' | 'steep' | 'shore' | 'outside';
  readonly level?: number;
  /** 'pieces' holds models already placed in the world (a layout's): levelled for the tiers, with no plate. */
  readonly use: 'open' | 'landmark' | 'forecourt' | 'town' | 'pieces';
  readonly district?: string;
};

/** A way of a grown town (the town crate's `Way`): a road in, a street or a lane, its width in metres, and its line,
 *  each point east, south and the ground's height there. */
export type Way = {
  readonly kind: 'Road' | 'Street' | 'Lane';
  readonly width: number;
  readonly points: readonly (readonly [number, number, number])[];
};

/** A square of a grown town (the town crate's `Square`): a market, a village green, a fenced field or a clearing, its
 *  four corners in turn and its ground's level. */
export type Square = {
  readonly kind: 'Market' | 'Green' | 'Field' | 'Clearing';
  readonly ring: readonly (readonly [number, number])[];
  readonly level: number;
};

/** A rectangle of ground the city sets to a level: at its west or north edge, falling to `fall`'s level at its east
 *  or south edge where it slopes (a ramp). */
export type Pad = {
  readonly bounds: readonly [number, number, number, number];
  readonly level: number;
  readonly fall?: { readonly east: number } | { readonly south: number };
};

/** One walked piece of a ramp or a switchback (the city crate's `ramps::Ramp`): its pad, its rise over its run, and
 *  its centre line from its top to its foot (east, south, level), which the next piece's line carries on from. */
export type Ramp = Pad & {
  readonly piece: 'ramp' | 'leg' | 'landing';
  readonly slope: number;
  readonly line: readonly [readonly [number, number, number], readonly [number, number, number]];
};

/** A wreck settled in a ruin's harbour (the city crate's `Wreck`): which ship, where it lies, its heading clockwise
 *  from north and its heel to starboard, radians. */
export type Wreck = {
  readonly ship: 'sloop' | 'schooner';
  readonly at: readonly [number, number];
  readonly heading: number;
  readonly heel: number;
};

/** A forged model already placed in the world: its id, whether it is a building, its origin (east, south, up) and
 *  its yaw in degrees clockwise from north. */
export type Piece = {
  readonly model: number;
  readonly building: boolean;
  /** A building walked into: its doorways stand open. */
  readonly open?: boolean;
  readonly at: readonly [number, number, number];
  readonly yaw: number;
};

/** A station in a social space's arcades (the city crate's `Station`): what it is, where its keeper stands, and its
 *  counter, where a player comes to it. */
export interface StationInfo {
  readonly kind: string;
  readonly keeper: readonly [number, number];
  readonly counter: readonly [number, number];
}

/** A point of a social space's ways (the city crate's `WayPoint`): where it stands, and what it is, as
 *  "counter:mage" or "view:seaward-2", or "" for a plain turn. */
export interface WayPoint {
  readonly at: readonly [number, number];
  readonly name: string;
}

/** The ways a social space's townsfolk walk: its points, and the links between them by their place among the points,
 *  each walked either way. */
export interface Ways {
  readonly points: readonly WayPoint[];
  readonly links: readonly (readonly [number, number])[];
}

/** What someone does at a post: a move the forge draws for every townsfolk garment, an instrument's naming it. */
export type Task =
  | 'idle'
  | 'sweep'
  | 'carry'
  | 'smith'
  | 'gesture'
  | 'drink'
  | 'dance'
  | 'juggle'
  | 'charm'
  | 'hold'
  | 'pray'
  | 'play_lute'
  | 'play_flute'
  | 'play_recorder'
  | 'play_tambourine';

/** Who keeps a post: one person always there, one walking the posts of a round in turn, or the walkers by. */
export type Keep = 'kept' | 'visited' | { readonly round: number };

/** A place where someone works, plays or stays (the city crate's `Post`): their task, where they stand and face (the
 *  compass bearing, `bearingTo`), who keeps it, and the way point it is reached from, by its place among the points. */
export interface Post {
  readonly task: Task;
  readonly at: readonly [number, number];
  readonly facing: number;
  readonly keep: Keep;
  readonly reached_from: number;
}

/** A plant a city stands (the city crate's `hub::plants::Plant`): a tree or a bush, where its foot stands (east,
 *  south, up), its turn and how much its drawn size is scaled. */
export interface CityPlant {
  readonly growth: 'tree' | 'bush';
  readonly at: readonly [number, number, number];
  readonly turn: number;
  readonly scale: number;
}

export type CityPlan = {
  readonly id: string;
  readonly name: string;
  readonly motif: string;
  readonly centre: readonly [number, number];
  readonly grid: { readonly west: number; readonly north: number };
  readonly cells: readonly PlanCell[];
  readonly gates: readonly (readonly [number, number])[];
  readonly harbour: readonly [number, number] | null;
  readonly landmark: readonly Solid[];
  readonly works: readonly Solid[];
  readonly social: {
    readonly bounds: readonly [number, number, number, number];
    readonly level: number;
    readonly ring: readonly (readonly [number, number])[];
    readonly spawns: readonly (readonly [number, number])[];
    readonly solids: readonly Solid[];
    /** The trees and bushes its beds, pots and planters stand, drawn as the land's own plants. */
    readonly plants?: readonly CityPlant[];
    /** The grain of each walk piece among `solids`; every other piece of ground takes the world's. */
    readonly grains?: readonly Grain[];
  };
  readonly pads: readonly Pad[];
  /** The ramps and switchbacks joining each avenue's terraces and climbing to the platform: their pads are among
   *  `pads`, their walls and paving among `works`. A layout's plan has none. */
  readonly ramps?: readonly Ramp[];
  /** Whether the city is a ruin, desolate and destroyed (the city crate's `ruins`); a port city's plan says false. */
  readonly ruined?: boolean;
  readonly wrecks?: readonly Wreck[];
  /** Models placed in the world: the town's buildings and its yards' props, or a layout's. */
  readonly pieces?: readonly Piece[];
  /** The town's ways and squares, painted on the land (the game's groundPaint.ts). A layout's plan has none. */
  readonly ways?: readonly Way[];
  readonly squares?: readonly Square[];
  /** The ground the city's wall closes round (the city crate's `Footprint`): its middle and each ray's way out and
   *  reach, whose ends in turn ring the ground inside the wall. A layout's plan has none. */
  readonly footprint?: {
    readonly centre: readonly [number, number];
    readonly rays: readonly { readonly direction: readonly [number, number]; readonly reach: number }[];
  };
  /** The plots the town left unbuilt, each its four corners: the only grass inside the wall. */
  readonly gardens?: readonly (readonly (readonly [number, number])[])[];
  /** How far from its centre the town stands in rows, its dense middle, metres (the town crate's `rows`). */
  readonly dense?: number;
  /** The dense middle's terraces: runs of `pieces` (its buildings lead them) standing wall to wall in turn, each drawn
   *  far off as one mass (`cityMasses.ts` terraceMass); none in a ruin. */
  readonly terraces?: readonly (readonly number[])[];
  /** Round ground kept clear of the wild: a camp's floor, a landing's shore, an arena. */
  readonly clearings?: readonly { readonly at: readonly [number, number]; readonly radius: number }[];
  /** The lights the city burns at night (the city crate's `lights`): Overlook's alone, never a ruin's. */
  readonly lights?: readonly CityLight[];
};

/** A light a city burns at night (the city crate's `lights::Light`): where its post stands on the ground (east,
 *  south, up), and its kind: a street lamp, a lantern on the quay or a pier, or the harbour mouth's light. */
export interface CityLight {
  readonly at: readonly [number, number, number];
  readonly kind: 'lamp' | 'lantern' | 'mouth';
}

/** The climate and season a city's pictures are drawn in, and its land's snow line in metres (none: no roof snowed),
 *  on the heights the terrain draws its snow by: a building's roof is snowed where its floor stands under the snow. */
export type CityClimate = { readonly climate: Climate; readonly season: Season; readonly snowM?: number };

/** Each continent's biome, as the layout names it, read as Daggerfall's climate sets. The tundra takes the mountain's
 *  set without snow: its coast lies below its snow line, and roofs under snow on bare ground read wrong. */
const BIOME_CLIMATES: Readonly<Record<string, CityClimate>> = {
  'temperate-coast': { climate: 'temperate', season: 'summer' },
  woodland: { climate: 'temperate', season: 'summer' },
  highland: { climate: 'mountain', season: 'summer' },
  steppe: { climate: 'mountain', season: 'summer' },
  desert: { climate: 'desert', season: 'summer' },
  savanna: { climate: 'desert', season: 'summer' },
  rainforest: { climate: 'swamp', season: 'summer' },
  swamp: { climate: 'swamp', season: 'summer' },
  tundra: { climate: 'mountain', season: 'summer' },
};

/** The climate a continent's city is drawn in, from its biome (temperate for a biome the table does not know), with
 *  its land's snow line where it has one. */
export function cityClimate(biome: string | undefined, snowM?: number): CityClimate {
  const climate = BIOME_CLIMATES[biome ?? ''] ?? { climate: 'temperate', season: 'summer' };
  return snowM === undefined ? climate : { ...climate, snowM };
}

/** The north-west corner of a cell in world metres. */
export function cellCorner(plan: CityPlan, cell: { column: number; row: number }): [number, number] {
  return [plan.grid.west + cell.column * CELL_M, plan.grid.north + cell.row * CELL_M];
}

/** How far a solid reaches from the middle of its base across the ground: round its base, and as far as its top
 *  swings out where it leans or rolls: never less than the city crate's `Solid::bounds`. */
export function solidReach(solid: Solid): number {
  const swing = Math.max(Math.abs(Math.sin(solid.lean)), Math.abs(Math.sin(solid.roll)));
  return Math.hypot(solid.size[0], solid.size[1]) / 2 + solid.size[2] * swing;
}
