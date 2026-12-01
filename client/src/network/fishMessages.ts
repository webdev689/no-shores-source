// A player's fish, the biggest of each caught and the rod, as the gear message carries them (crates/protocol
// gear_state_wire): what the fishing prompt, the toasts, the Compendium's Fish tab and the Angler read.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** The Angler's ask: the rod taken, at her counter, at the first meeting. */
export const FISH_ASKS = { takeRod: 106 } as const;

/** Each kind's count and its biggest in centimetres, by its place in content/fishing/fish.json; whether the rod is
 *  held, and its skin (0 the plain rod). */
export interface FishState {
  readonly fish?: readonly number[];
  readonly fishBiggest?: readonly number[];
  readonly rod?: boolean;
  readonly rodSkin?: number;
}

/** The fish a gear message holds. */
export function fishOf(gear: Gear): FishState {
  return {
    fish: Array.from(gear.fishArray() ?? []),
    fishBiggest: Array.from(gear.fishBiggestArray() ?? []),
    rod: gear.rod(),
    rodSkin: gear.rodSkin(),
  };
}
