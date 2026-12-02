// Pictures of the Angler's trade, headless (`tools/uiShot.mjs`): her counter's page over a character with fish to
// trade and some of her wares held, the Appearance screen's Rod row, and the Compendium's tabs that hold her wares
// (clicked open by the shots). The game never imports it.
import type { GearState } from '../../network/gearMessages.ts';
import { compendiumShot } from '../compendium/compendiumShots.ts';
import { LORE } from '../compendium/loreBook.ts';
import { GEAR } from '../journalShots.ts';
import { menuShot } from '../mountShots.ts';
import { COSMETICS } from '../../forge/cosmetics.ts';
import { EMBLEMS } from '../../plus/emblemArt.ts';
import { SHIP_DRESSES } from '../../ships/fleetDress.ts';

const cosmetic = (id: string) => COSMETICS.findIndex((each) => each.id === id);
const dress = (id: string) => SHIP_DRESSES.findIndex((each) => each.id === id);

/** A character with a catch to trade: commons by the tens, a few of each uncommon, some rares and a Storm Marlin;
 *  the Tackle Chest, the Scale Band, Herring Silver and the Driftwood skin traded for already, the Driftwood worn. */
const ANGLER_GEAR: GearState = {
  ...GEAR,
  rod: true,
  fish: [24, 31, 6, 1, 44, 12, 9, 2, 20, 26, 7, 1, 35, 18, 12, 1, 0, 1, 1],
  fishBiggest: [48, 70, 61, 140, 30, 44, 66, 81, 39, 52, 40, 120, 41, 88, 30, 260, 0, 140, 380],
  rodSkins: [1],
  rodSkin: 1,
  uniques: ['tackle-chest'],
  cosmetics: [cosmetic('herring_silver')],
  ship: {
    fleet: [{ hull: 0, name: [], named: false, dress: [0, 0, 0, 0, 0] }],
    dresses: [dress('scale_band')],
    stocks: [30, 12, 8, 1],
  } as never,
  emblems: [EMBLEMS.findIndex((each) => each.id === 'anglers_mark')],
};

export const anglerShot = menuShot('angler', ANGLER_GEAR);
export const anglerAppearanceShot = menuShot('character', {
  ...ANGLER_GEAR,
  worn: { dye: cosmetic('moonscale'), coat: 0, barding: 0 },
  cosmetics: [cosmetic('moonscale')],
});
export const anglerCompendiumShot = compendiumShot([], LORE, ANGLER_GEAR);
