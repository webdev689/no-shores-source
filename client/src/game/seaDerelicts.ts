// The sea's derelicts as the page has them (crates/room/src/sea_derelicts.rs): where each lies as drawn, drifting a
// few metres round where the room keeps it and swinging slowly to the wind and swell, never under way; the room its
// hold is named by; and the one a ship lies by, near enough to board.
import type { SeenDerelict } from '../network/seaHarbour.ts';
import type { Point2 } from '../overworld/ground.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import { derelictHull, derelictModel } from '../ships/derelictHulls.ts';

/** How near a ship at rest lies by a derelict to board it, metres (`BOARDING_M`). */
export const BOARDING_M = 40;
/** How near a derelict a click on the water still means it, metres: past its length, as an island's water does. */
export const DERELICT_CLICK_M = 120;
/** How far a derelict drifts round where the room keeps it, metres, and its drift's and its swing's periods, seconds:
 *  slow enough to read as lying adrift, near enough that a ship boarding it stays well within `BOARDING_M`. */
const DRIFT_M = 6;
const DRIFT_S = 140;
const SWING_RAD = 0.18;
const SWING_S = 95;

/** A derelict as the ships' draw takes it: who it is, where it lies and heads, never under way, and its model. */
export interface DerelictLies {
  readonly who: string;
  readonly lies: { readonly x: number; readonly y: number; readonly heading: number; readonly underWay: false };
  readonly hull: number;
}

/** A number from 0 to 1 from a derelict's seed and a salt, so each drifts and heads its own way. */
function share(seed: string, salt: bigint): number {
  const whole = BigInt.asUintN(64, BigInt(seed) * 0x9e3779b97f4a7c15n + salt);
  return Number(BigInt.asUintN(64, whole ^ (whole >> 29n)) % 10_000n) / 10_000;
}

/** Where a derelict lies drawn at the world's second `worldS`: drifting round its place on a slow ellipse, its head
 *  swung about the way its seed laid it. */
export function derelictLies(seen: SeenDerelict, worldS: number): DerelictLies {
  const phase = share(seen.seed, 1n) * 2 * Math.PI;
  const drift = (2 * Math.PI * worldS) / DRIFT_S + phase;
  const heading = share(seen.seed, 2n) * 2 * Math.PI + SWING_RAD * Math.sin((2 * Math.PI * worldS) / SWING_S + phase);
  const [x, y] = [seen.at[0] + DRIFT_M * Math.cos(drift), seen.at[1] + DRIFT_M * 0.6 * Math.sin(drift)];
  return {
    who: `derelict-${seen.id}`,
    lies: { x, y, heading, underWay: false },
    hull: derelictHull(derelictModel(seen.seed)),
  };
}

/** The room of a derelict's hold: its water's continent, its seed folded to 32 bits in 8 hex digits, and the tier it
 *  is boarded at. The sea names it so at Normal (`derelict_room`), and the room opens only for a derelict it holds. */
export function derelictRoomName(seed: string, continent: string, seas: Difficulty = 'normal'): string {
  const whole = BigInt.asUintN(64, BigInt(seed));
  const folded = BigInt.asUintN(32, whole ^ (whole >> 32n));
  const tier = seas === 'normal' ? '' : `--${seas}`;
  return `sea-derelict-${continent}-${folded.toString(16).padStart(8, '0')}${tier}`;
}

/** The nearest derelict within `within` metres of a point, if any. */
export function derelictNear(derelicts: readonly SeenDerelict[], point: Point2, within: number): SeenDerelict | null {
  let nearest: SeenDerelict | null = null;
  let best = within;
  for (const derelict of derelicts) {
    const away = Math.hypot(derelict.at[0] - point[0], derelict.at[1] - point[1]);
    if (away <= best) [nearest, best] = [derelict, away];
  }
  return nearest;
}
