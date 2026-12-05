// A player's fish, as the gear message carries them (crates/protocol gear_state_wire, crates/gear/src/catches.rs):
// how many of each kind they hold and the biggest of each caught, the rod's skin worn and the skins held; and the
// Angler's asks. What the Angler's page, the Compendium's fish and the rod's skins read.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';

/** The Angler's asks (crates/protocol/src/gear_wire.rs): one of her wares bought for fish, by its place in
 *  content/fishing/angler.json's `wares` in `column`, at her counter; and a rod's skin worn, by its number in `column`
 *  (its place in that file's `skins` plus one, 0 the plain rod), anywhere. */
export const FISH_ASKS = { buyFromAngler: 118, wearRodSkin: 119 } as const;

/** Each kind's count and biggest (centimetres, 0 for none caught), in content/fishing/fish.json's order; the rod's
 *  skin worn and the skins held, each by its number (0 the plain rod). */
export interface FishState {
  readonly fish?: readonly number[];
  readonly fishBiggest?: readonly number[];
  readonly rodSkin?: number;
  readonly rodSkins?: readonly number[];
}

/** The fish a gear message holds. */
export function fishOf(gear: Gear): FishState {
  return {
    fish: Array.from(gear.fishArray() ?? []),
    fishBiggest: Array.from(gear.fishBiggestArray() ?? []),
    rodSkin: gear.rodSkin(),
    rodSkins: Array.from(gear.rodSkinsArray() ?? []),
  };
}
