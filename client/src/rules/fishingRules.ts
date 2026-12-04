// Fishing's rules running in the room's WebAssembly module (crates/room-wasm/src/fishing_door.rs), in the same instance
// as the fight's, so a cast is judged on the ground its prediction stands on: the act stepped on from the numbers the
// room last sent, ashore or off a deck alike, and whether the look meets the sea, from the ground or off a deck.

/** How many numbers an act crosses the wire as (crates/fishing/src/act.rs `NUMBERS`). */
export const ACT_NUMBERS = 47;

/** A tick's rod: its buttons for the input (crates/room/src/gather/fishing.rs `ROD_HELD`, `ROD_PUT_AWAY`), and
 *  whether its line is out, which holds the fight's buttons as the room's does. */
export interface RodTick {
  readonly rod: number;
  readonly out: boolean;
}

/** The rod as the fight asks it each input (`Fighting.angling`): whether its line is out, which puts the weapon away
 *  as the room does, and the input's rod by its number, its look (radians) and whether the attack was pressed. */
export interface Angling {
  readonly out: boolean;
  tick(sequence: number, yaw: number, pitch: number, swing: boolean): RodTick;
}

export interface FishingRules {
  /** The act one tick on: from `act` (null for a fresh one, Use just held), with Use held, the attack held and the
   *  look's bearing in degrees. Null for numbers that are not an act. */
  fishStep(act: Float64Array | null, held: boolean, attack: boolean, yawDeg: number): Float64Array | null;
  /** Whether a look from `feet` along `yaw` and `pitch` (radians) meets the sea on the ground predicted on, as the
   *  room judges a cast; `island` where that ground is a sea island's grid of heights, which is held as a deck's. */
  seaAhead(feet: readonly [number, number, number], yaw: number, pitch: number, island: boolean): boolean;
  /** Whether a look from `spot` on hull `hull`'s deck, in its own frame, along `yaw` (radians clockwise from the bow)
   *  meets the sea off it, as the sea judges a cast off the deck; whether the ship lies stopped is the page's own. */
  offDeck(hull: number, spot: readonly [number, number], yaw: number): boolean;
}

/** What fishing asks of the module. */
export interface FishingExports {
  fishing_step(address: number, length: number): bigint;
  fishing_sea(x: number, y: number, z: number, yaw: number, pitch: number, island: number): number;
  fishing_deck(hull: number, x: number, y: number, yaw: number): number;
}

/** Fishing's rules over an instance's exports, lending and taking bytes as the fight's rules do. */
export function fishingOf(
  exports: FishingExports,
  lend: <T>(bytes: Uint8Array, use: (address: number) => T) => T,
  take: (packed: bigint) => Uint8Array,
): FishingRules {
  return {
    fishStep: (act, held, attack, yawDeg) => {
      const asked = new Float64Array([...(act ?? []), held ? 1 : 0, attack ? 1 : 0, yawDeg]);
      const bytes = new Uint8Array(asked.buffer);
      const answer = take(lend(bytes, (address) => exports.fishing_step(address, bytes.length)));
      const numbers = new Float64Array(answer.buffer, answer.byteOffset, answer.length / 8).slice();
      return numbers.length === ACT_NUMBERS ? numbers : null;
    },
    seaAhead: (feet, yaw, pitch, island) =>
      exports.fishing_sea(feet[0], feet[1], feet[2], yaw, pitch, island ? 1 : 0) === 1,
    offDeck: (hull, spot, yaw) => exports.fishing_deck(hull, spot[0], spot[1], yaw) === 1,
  };
}
