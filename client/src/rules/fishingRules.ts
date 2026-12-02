// Fishing's rules running in the room's WebAssembly module (crates/room-wasm/src/fishing_door.rs), in the same
// instance as the fight's, so a cast is judged on the ground its prediction stands on: the act stepped on from the
// numbers the room last sent, whether the look meets water a cast takes, and the sea's schools near a point.

/** How many numbers an act crosses the wire as (crates/fishing/src/act.rs `NUMBERS`). */
export const ACT_NUMBERS = 47;

/** A school at sea: its cell's column and row and its hour, which name it, and its middle (x east, y south, m). */
export interface School {
  readonly column: number;
  readonly row: number;
  readonly hour: number;
  readonly x: number;
  readonly y: number;
}

export interface FishingRules {
  /** The act one tick on: from `act` (null for a fresh one, Use just held), with Use held, the attack held and the
   *  look's bearing in degrees. Null for numbers that are not an act. */
  fishStep(act: Float64Array | null, held: boolean, attack: boolean, yawDeg: number): Float64Array | null;
  /** Why the ground predicted on refuses a cast from `feet` looking along `yaw` and `pitch` (radians), as the room's
   *  answer number, or 0 where it takes one; `social` in a social space or a home, `pond` over the tests' pond, which
   *  no room lays. */
  fishSpot(feet: readonly [number, number, number], yaw: number, pitch: number, social: boolean, pond: boolean): number;
  /** The water's surface under (x, y) on the ground predicted on, or null where it is dry. */
  waterAt(x: number, y: number, pond: boolean): number | null;
  /** The schools within `reachM` of (x, y) at world time `worldS`. */
  schoolsNear(x: number, y: number, reachM: number, worldS: number): School[];
}

/** What fishing asks of the module. */
export interface FishingExports {
  fishing_step(address: number, length: number): bigint;
  fishing_spot(x: number, y: number, z: number, yaw: number, pitch: number, social: number, pond: number): number;
  fishing_schools(x: number, y: number, reach: number, worldS: number): bigint;
  fishing_water(x: number, y: number, pond: number): number;
}

/** Fishing's rules over an instance's exports, lending and taking bytes as the fight's rules do. */
export function fishingOf(
  exports: FishingExports,
  lend: <T>(bytes: Uint8Array, use: (address: number) => T) => T,
  take: (packed: bigint) => Uint8Array,
): FishingRules {
  const floats = (bytes: Uint8Array) => new Float64Array(bytes.buffer, bytes.byteOffset, bytes.length / 8).slice();
  return {
    fishStep: (act, held, attack, yawDeg) => {
      const asked = new Float64Array([...(act ?? []), held ? 1 : 0, attack ? 1 : 0, yawDeg]);
      const bytes = new Uint8Array(asked.buffer);
      const answer = floats(take(lend(bytes, (address) => exports.fishing_step(address, bytes.length))));
      return answer.length === ACT_NUMBERS ? answer : null;
    },
    fishSpot: (feet, yaw, pitch, social, pond) =>
      exports.fishing_spot(feet[0], feet[1], feet[2], yaw, pitch, social ? 1 : 0, pond ? 1 : 0),
    waterAt: (x, y, pond) => {
      const surface = exports.fishing_water(x, y, pond ? 1 : 0);
      return Number.isNaN(surface) ? null : surface;
    },
    schoolsNear: (x, y, reachM, worldS) => {
      const numbers = floats(take(exports.fishing_schools(x, y, reachM, worldS)));
      const schools: School[] = [];
      for (let start = 0; start + 5 <= numbers.length; start += 5) {
        const [column = 0, row = 0, hour = 0, atX = 0, atY = 0] = numbers.subarray(start, start + 5);
        schools.push({ column, row, hour, x: atX, y: atY });
      }
      return schools;
    },
  };
}
