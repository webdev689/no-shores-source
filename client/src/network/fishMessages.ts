// A player's fish, the biggest of each caught and the rod, as the gear message carries them (crates/protocol
// gear_state_wire): what the fishing prompt, the toasts, the Compendium's Fish tab and the Angler read.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** The Angler's asks: the rod taken, at her counter, at the first meeting; one of her wares bought for fish, at her
 *  counter, by its place (`column`); and a rod's skin worn, anywhere, by its number (`column`, 0 the plain rod). */
export const FISH_ASKS = { takeRod: 106, buyFromAngler: 118, wearRodSkin: 119 } as const;

/** Each kind's count and its biggest in centimetres, by its place in content/fishing/fish.json; whether the rod is
 *  held, its skin (0 the plain rod) and the skins held, each by its number (content/fishing/angler.json's place plus
 *  one). */
export interface FishState {
  readonly fish?: readonly number[];
  readonly fishBiggest?: readonly number[];
  readonly rod?: boolean;
  readonly rodSkin?: number;
  readonly rodSkins?: readonly number[];
}

/** The fish a gear message holds. */
export function fishOf(gear: Gear): FishState {
  return {
    fish: Array.from(gear.fishArray() ?? []),
    fishBiggest: Array.from(gear.fishBiggestArray() ?? []),
    rod: gear.rod(),
    rodSkin: gear.rodSkin(),
    rodSkins: Array.from(gear.rodSkinsArray() ?? []),
  };
}
