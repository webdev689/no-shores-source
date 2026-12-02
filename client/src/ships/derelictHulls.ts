// The derelicts' hulls as the page draws them: each derelict is one of the game's hulls stripped, holed and listing,
// in one of its looks (tools/wreck/derelict.py), drawn by the ships' own models under a number of its own past the
// ships' hulls, so the ships' draw takes it beside them. Its seed says its hull and look, as the sea's rules draw them
// (crates/room/src/sea_derelicts.rs `hull_and_look`).
import ships from '../../../content/ships/ships.json' with { type: 'json' };
import { contentBytes } from '../contentCache.ts';
import { HULL_NAMES } from './hulls.ts';
import { readShipMesh, type ShipMesh } from './shipMesh.ts';

/** How many looks each hull's derelict is built in. */
export const DERELICT_LOOKS = 2;
/** The first number a derelict's model is drawn under, past every ship's hull. */
export const DERELICT_HULL_FIRST = 16;

/** A derelict's model: the hull it was (0 the Sloop to 3 the Frigate), its look of that hull's, and its name in the
 *  manifest (`brig-2`). */
export interface DerelictModel {
  readonly was: number;
  readonly look: number;
  readonly name: string;
}

/** The model a derelict's seed (a decimal of 64 bits) draws: its hull the seed's last two bits, its look the next. */
export function derelictModel(seed: string): DerelictModel {
  const whole = BigInt.asUintN(64, BigInt(seed));
  const was = Number(whole % 4n);
  const look = Number((whole / 4n) % BigInt(DERELICT_LOOKS));
  return { was, look, name: `${HULL_NAMES[was] ?? 'sloop'}-${look + 1}` };
}

/** The number a derelict's model is drawn under. */
export function derelictHull(model: DerelictModel): number {
  return DERELICT_HULL_FIRST + model.was * DERELICT_LOOKS + model.look;
}

/** The derelict's model a number draws, or null for a ship's hull. */
export function derelictOf(hull: number): DerelictModel | null {
  const index = hull - DERELICT_HULL_FIRST;
  if (index < 0 || index >= HULL_NAMES.length * DERELICT_LOOKS) return null;
  const [was, look] = [Math.floor(index / DERELICT_LOOKS), index % DERELICT_LOOKS];
  return { was, look, name: `${HULL_NAMES[was] ?? 'sloop'}-${look + 1}` };
}

/** The hull a number is drawn in the measure of: a derelict's the hull it was, a ship's its own. */
export function measuredHull(hull: number): number {
  return derelictOf(hull)?.was ?? hull;
}

/** Each derelict's manifest entry, by its name (none before its meshes are published). */
const DERELICTS: Readonly<Record<string, { readonly mesh: string }>> =
  (ships as { readonly derelicts?: Readonly<Record<string, { readonly mesh: string }>> }).derelicts ?? {};

/** Fetches a derelict's mesh from R2 by its manifest entry. */
export async function loadDerelict(name: string): Promise<ShipMesh> {
  const entry = DERELICTS[name];
  if (!entry) throw new Error(`no derelict is published as "${name}"`);
  return readShipMesh((await contentBytes(ships.base + entry.mesh)).bytes);
}
