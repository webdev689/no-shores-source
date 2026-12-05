import { BIOMES, castOf } from './cast.ts';
import { formsOf } from './flora.ts';
import { type Cleared, type GroundAt, type GroundSampler, smooth } from './ground.ts';
import type { Cast, Kind, Layer } from './kinds.ts';

/** The side of a tile, metres: the plants are scattered, kept and dropped a tile at a time. */
export const TILE_M = 64;
/** The side of a layer's slots: each holds one plant at most, somewhere inside it. */
export const SLOT_M: Readonly<Record<Layer, number>> = { tall: 8, low: 4 };
/** A planted instance's floats: its form (the cast's forms in order), where it stands from its tile's north-west
 *  corner (east, south), its foot's height, its turn, its width and height scales, its tint (-1..1), its rank
 *  (0..1), by which the far ones thin out, the ground's rise a metre east and south under it, and the ground's height
 *  at its foot. */
export const PLANTED_FLOATS = 12;

/** How many times its kind's size a planted plant is grown to stand as a landmark, never thinned out far off: past
 *  any island's growth (1.3 at most) and a town's lane trees and great trees. */
export const LANDMARK_SCALE = 2;

/** A plant a caller planted: its kind's name in the cast and where it stands, metres east and south; and where the
 *  caller knows them, its foot's height (the ground is then not read under it, so it stands on ground of the caller's
 *  own, such as a sea island's), its turn, and how much its drawn size is scaled. */
export interface Planted {
  readonly kind: string;
  readonly at: readonly [number, number];
  readonly z?: number;
  readonly turn?: number;
  readonly scale?: number;
}

/** The ground a scatter reads: the sampler, the caller's cleared places, the snow line, metres, what the caller
 *  planted in a tile, and whether the ground grows plants of its own (unless false, it does). */
export interface ScatterGround {
  readonly sample: GroundSampler;
  readonly cleared: Cleared;
  readonly snowM: number;
  readonly planted?: (tileX: number, tileY: number) => readonly Planted[];
  readonly grows?: boolean;
}

/** A 32-bit hash of whole numbers: every machine plants the same thing in the same slot. */
export function hashOf(...values: readonly number[]): number {
  let hash = HASH_START;
  for (const value of values) hash = mixed(hash, value);
  return finished(hash);
}

/** The hash's start, one number's turn in it, and its end (`hashOf`). */
const HASH_START = 0x811c9dc5;
function mixed(hash: number, value: number): number {
  hash = Math.imul(hash ^ (value | 0), 0x01000193);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  return hash ^ (hash >>> 12);
}
function finished(hash: number): number {
  hash = Math.imul(hash ^ (hash >>> 16), 0x297a2d39);
  return (hash ^ (hash >>> 15)) >>> 0;
}

/** `hashOf` of two, three or four numbers, making no list: the scatter asks them thousands of times a tile. */
const hashOfTwo = (one: number, two: number) => finished(mixed(mixed(HASH_START, one), two));
const hashOfThree = (one: number, two: number, three: number) =>
  finished(mixed(mixed(mixed(HASH_START, one), two), three));
const hashOfFour = (one: number, two: number, three: number, four: number) =>
  finished(mixed(mixed(mixed(mixed(HASH_START, one), two), three), four));

/** The `draw`th number in 0..1 drawn from a slot's hash. */
const drawn = (seed: number, draw: number) => hashOfTwo(seed, draw) / 4294967296;

/** Value noise on a lattice `cellM` apart, 0..1, the same at a world point whoever asks. */
function valueNoise(x: number, y: number, cellM: number, salt: number): number {
  const gridX = x / cellM;
  const gridY = y / cellM;
  const column = Math.floor(gridX);
  const row = Math.floor(gridY);
  const across = smooth(0, 1, gridX - column);
  const down = smooth(0, 1, gridY - row);
  const northWest = hashOfThree(column, row, salt) / 4294967296;
  const northEast = hashOfThree(column + 1, row, salt) / 4294967296;
  const southWest = hashOfThree(column, row + 1, salt) / 4294967296;
  const southEast = hashOfThree(column + 1, row + 1, salt) / 4294967296;
  const top = northWest + (northEast - northWest) * across;
  const bottom = southWest + (southEast - southWest) * across;
  return top + (bottom - top) * down;
}

/** Where the groves stand (toward 1) and the glades open (toward 0): woods half a kilometre across, broken into
 *  stands a couple of hundred metres across, their edges ragged with clumps, so no forest stands like an orchard. */
export function groveAt(x: number, y: number): number {
  return 0.55 * valueNoise(x, y, 560, 17) + 0.3 * valueNoise(x, y, 230, 29) + 0.15 * valueNoise(x, y, 90, 41);
}

/** How far a grove's edge runs, in the grove field: thick woods above it, scattered trees across it, glades below. */
const GROVE_EDGE = [0.4, 0.6] as const;

/** The most a kind's growth can reach over its chance: its groves' and the water's boosts together. */
function mostGrowth(kind: Kind): number {
  const water = kind.growth.byWater && !kind.growth.byWater.only ? kind.growth.byWater.boost : 1;
  return (1 + Math.abs(kind.growth.grove)) * Math.max(1, water);
}

/** How well a kind grows on this ground, from 0 up to mostGrowth: water, marks, height, snow, slope, groves, water's
 *  nearness. */
export function growthAt(kind: Kind, ground: GroundAt, grove: number, snowM: number): number {
  const growth = kind.growth;
  if (ground.water !== 'dry' || ground.mark !== 0) return 0;
  const [gentlest, steepest] = growth.slopes;
  let share = smooth(growth.lowestM, growth.lowestM + 0.5, ground.height);
  share *= 1 - smooth(snowM + growth.snowLineM - 150, snowM + growth.snowLineM, ground.height);
  if (gentlest > 0) share *= smooth(gentlest - 0.06, gentlest + 0.04, ground.slope);
  share *= 1 - smooth(steepest, steepest + 0.15, ground.slope);
  share *= 1 + growth.grove * (2 * smooth(GROVE_EDGE[0], GROVE_EDGE[1], grove) - 1);
  if (growth.byWater) {
    const distance = Math.min(ground.coastM ?? Infinity, ground.freshM ?? Infinity);
    const near = 1 - smooth(growth.byWater.reachM * 0.5, growth.byWater.reachM, distance);
    share *= growth.byWater.only ? near : 1 + (growth.byWater.boost - 1) * near;
  }
  return share;
}

/** Each kind's share of a layer's slots, in order: a slot's first draw picks the kind whose share it falls in, and
 *  the ground then says whether it grows. The shares never shift with the ground, so a slot's choice never does. */
export function shares(cast: Cast, layer: Layer): { kind: number; from: number; to: number }[] {
  const inLayer = cast.kinds.flatMap((kind, index) => (kind.layer === layer ? [{ kind, index }] : []));
  const total = inLayer.reduce((sum, { kind }) => sum + kind.growth.chance * mostGrowth(kind), 0);
  const scale = 1 / Math.max(1, total);
  let from = 0;
  return inLayer.map(({ kind, index }) => {
    const to = from + kind.growth.chance * mostGrowth(kind) * scale;
    const share = { kind: index, from, to };
    from = to;
    return share;
  });
}

/** The first form of each kind: the cast's forms are its kinds' plants in order. */
export function firstForms(cast: Cast): number[] {
  let next = 0;
  return cast.kinds.map((kind) => {
    const first = next;
    next += kind.forms;
    return first;
  });
}

/** The kind of each of the cast's forms. */
export function formKinds(cast: Cast): number[] {
  return cast.kinds.flatMap((kind, index) => Array.from({ length: kind.forms }, () => index));
}

interface Layout {
  readonly kinds: ReturnType<typeof shares>;
  readonly forms: number[];
  readonly kindOf: number[];
  /** How far each kind reaches from its foot at size 1, metres: its widest baked form's crown, or its foot. */
  readonly reach: number[];
}

/** How far each of a cast's kinds reaches from its foot at size 1, metres: its widest baked form's spread, so no
 *  crown stands over cleared ground; a cast with no baked flora its kinds' feet. */
function reachOf(cast: Cast): number[] {
  const forms = formsOf(cast, BIOMES.find((each) => castOf(each) === cast) ?? '');
  const first = firstForms(cast);
  return cast.kinds.map((kind, index) => {
    const own = forms.slice(first[index], (first[index] ?? 0) + kind.forms);
    return own.length ? Math.max(kind.footM, ...own.map((form) => form.spread)) : kind.footM;
  });
}

const layouts = new WeakMap<Cast, Map<Layer, Layout>>();

/** A cast's shares, first forms and forms' kinds for a layer, worked out once a cast. */
function layout(cast: Cast, layer: Layer): Layout {
  const byLayer = layouts.get(cast) ?? new Map<Layer, Layout>();
  layouts.set(cast, byLayer);
  const known = byLayer.get(layer);
  if (known) return known;
  const made = { kinds: shares(cast, layer), forms: firstForms(cast), kindOf: formKinds(cast), reach: reachOf(cast) };
  byLayer.set(layer, made);
  return made;
}

/**
 * One layer of one tile: each slot's plant, if the ground grows it, sorted by form and each form's by rank, so the
 * far plants thinned out at a distance are the end of each form's run. The low layer keeps off the feet
 * of the tile's tall plants (`tall`, that layer's scatter). Nothing grows on water, marks or the caller's cleared
 * ground, nor so near it that its crown would reach over it. A `far` tile holds only kinds drawn past `beyondM`, and
 * of them only ranks below `keepBelow`.
 */
export function scatterTile(
  cast: Cast,
  layer: Layer,
  tileX: number,
  tileY: number,
  ground: ScatterGround,
  tall: Float32Array | null = null,
  far: { readonly beyondM: number; readonly keepBelow: number } | null = null,
): Float32Array {
  const slot = SLOT_M[layer];
  const across = TILE_M / slot;
  const { kinds, forms, kindOf, reach } = layout(cast, layer);
  const total = kinds[kinds.length - 1]?.to ?? 0;
  const planted: number[][] = [];
  const salt = layer === 'tall' ? 1 : 2;
  // What the caller planted stands where it was planted, whatever the ground's growth and clearings say. One grown
  // `LANDMARK_SCALE` times its kind or more (a great oak's crown) is one a place was laid round: never thinned out.
  // The ground's own keep their feet off all of it, thinned out or not, so a far tile's are the whole tile's.
  const [own, feet]: number[][][] = [[], []];
  for (const { kind: name, at, z, turn, scale } of ground.planted?.(tileX, tileY) ?? []) {
    const index = cast.kinds.findIndex((each) => each.name === name && each.layer === layer);
    const kind = cast.kinds[index];
    if (!kind) continue;
    const seed = plantedSeed(at, layer);
    const great = (scale ?? 1) >= LANDMARK_SCALE;
    const here: GroundAt =
      z === undefined ? ground.sample(at[0], at[1]) : { height: z, slope: 0, water: 'dry', mark: 0 };
    if (here.water !== 'dry') continue;
    const place = [at[0] - tileX * TILE_M, at[1] - tileY * TILE_M] as const;
    const plant = plantOf(kind, forms[index] ?? 0, seed, place, here, scale);
    if (turn !== undefined) plant[4] = turn;
    if (great) plant[8] = 0;
    feet.push(plant);
    if (!far || (kind.reachM > far.beyondM && (great || drawn(seed, 8) < far.keepBelow))) own.push(plant);
  }
  const plantedFeet = Float32Array.from(feet.flat());
  const slots = ground.grows === false ? 0 : across * across;
  for (let index = 0; index < slots; index++) {
    const seed = hashOfFour(tileX, tileY, salt, index);
    const pick = drawn(seed, 0);
    if (pick >= total) continue;
    let share: (typeof kinds)[number] | undefined;
    for (let which = 0; which < kinds.length && !share; which++) if (pick < kinds[which]!.to) share = kinds[which];
    const kind = share && cast.kinds[share.kind];
    if (!share || !kind) continue;
    // A far tile keeps only the kinds drawn that far and the plants their thinning leaves, before the ground is read.
    if (far && (kind.reachM <= far.beyondM || drawn(seed, 8) >= far.keepBelow)) continue;
    const east = ((index % across) + drawn(seed, 1)) * slot;
    const south = (Math.floor(index / across) + drawn(seed, 2)) * slot;
    const x = tileX * TILE_M + east;
    const y = tileY * TILE_M + south;
    const here = ground.sample(x, y);
    const growth = growthAt(kind, here, groveAt(x, y), ground.snowM);
    if (((pick - share.from) / (share.to - share.from)) * mostGrowth(kind) >= growth) continue;
    const width = kind.sizes[0] + (kind.sizes[1] - kind.sizes[0]) * drawn(seed, 3);
    if (tall && crowded(cast, kindOf, tall, east, south, kind.footM * width)) continue;
    if (crowded(cast, kindOf, plantedFeet, east, south, kind.footM * width)) continue;
    if (ground.cleared(x, y, (reach[share.kind] ?? 0) * width)) continue;
    planted.push(plantOf(kind, forms[share.kind] ?? 0, seed, [east, south], here));
  }
  planted.push(...own);
  planted.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0) || (a[8] ?? 0) - (b[8] ?? 0));
  return Float32Array.from(planted.flat());
}

/** The seed a caller's plant standing at `spot` (world metres) in `layer` is drawn from. */
export const plantedSeed = (spot: readonly [number, number], layer: Layer): number =>
  hashOf(Math.round(spot[0] * 100), Math.round(spot[1] * 100), (layer === 'tall' ? 1 : 2) + 2);

/** A plant's width and height scales and its form among its kind's, drawn from its seed and grown `scale` times: most
 *  stand a little shorter than their width says and a few half again as tall, a wood's ragged skyline. */
export function plantedLook(kind: Kind, seed: number, scale = 1): { width: number; height: number; form: number } {
  const width = (kind.sizes[0] + (kind.sizes[1] - kind.sizes[0]) * drawn(seed, 3)) * scale;
  const form = Math.min(kind.forms - 1, Math.floor(drawn(seed, 4) * kind.forms));
  return { width, height: width * (0.65 + 0.7 * drawn(seed, 5) ** 2), form };
}

/** A plant of a kind standing at a place in its tile (east, south) on the ground there, drawn from its seed and grown
 *  `scale` times: its form (from the kind's first), place, foot, turn, size, tint, rank and the ground under it, as
 *  PLANTED_FLOATS. */
function plantOf(
  kind: Kind,
  first: number,
  seed: number,
  place: readonly [number, number],
  here: GroundAt,
  scale = 1,
): number[] {
  const { width, height, form } = plantedLook(kind, seed, scale);
  // Sunk by its foot's rise across the slope, so its downhill side never stands clear of the ground.
  const foot = here.height - here.slope * kind.footM * width - 0.1;
  return [
    first + form,
    place[0],
    place[1],
    foot,
    drawn(seed, 6) * Math.PI * 2,
    width,
    height,
    drawn(seed, 7) * 2 - 1,
    drawn(seed, 8),
    here.rise?.[0] ?? 0,
    here.rise?.[1] ?? 0,
    here.height,
  ];
}

/** Whether a point lies within `radius` (and a hand's breadth) of a tall plant's foot. */
function crowded(
  cast: Cast,
  kindOf: readonly number[],
  tall: Float32Array,
  east: number,
  south: number,
  radius: number,
) {
  for (let offset = 0; offset < tall.length; offset += PLANTED_FLOATS) {
    const kind = cast.kinds[kindOf[tall[offset] ?? 0] ?? -1];
    const reach = (kind?.footM ?? 0) * (tall[offset + 5] ?? 1) + radius + 0.3;
    if (Math.hypot((tall[offset + 1] ?? 0) - east, (tall[offset + 2] ?? 0) - south) < reach) return true;
  }
  return false;
}
