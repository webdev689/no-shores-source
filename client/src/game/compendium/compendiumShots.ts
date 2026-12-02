// Pictures of the Compendium, headless (`tools/uiShot.mjs`): the menu drawn whole as the game starts it, opened at the
// Compendium over sample lore (`loreForTests.ts`) with some of it found, and over the lore in the repository; its
// Furniture tab; and the display's toast as a unique piece of furniture is found. The game never imports it.
import type { GearState } from '../../network/gearMessages.ts';
import { state } from '../../network/gearForTests.ts';
import type { Node } from '../../ui/node.ts';
import type { Layer } from '../../ui/stack.ts';
import type { Interface } from '../../ui/ui.ts';
import { openGearWindow } from '../gearScreen.ts';
import { startGearWindow } from '../gearWindow.ts';
import { Lore } from './lore.ts';
import { LORE, type LoreFile } from './loreBook.ts';
import { SAMPLE_LORE } from './loreForTests.ts';
import { TRIUMPHS } from '../../plus/titles.ts';
import { Hud } from '../hud.ts';

/** The menu as the game starts it, opened at the Compendium, the player having found `found` of `lore`: built afresh
 *  for each interface a shot draws with. */
export function compendiumShot(
  found: readonly number[],
  lore: LoreFile,
  more: Partial<GearState> = {},
): (ui: Interface) => Node {
  const layers = new WeakMap<Interface, Layer>();
  return (ui) => {
    let layer = layers.get(ui);
    if (!layer) {
      const gear: GearState = state({ level: 12, prologueDone: true, lore: found, ...more });
      const here = { gear, ask: () => undefined, forge: null, dress: null };
      const source = { week: () => null, kept: () => gear };
      const read = new Lore(
        null,
        () => null,
        () => 0,
        lore,
      );
      layer = startGearWindow(
        () => false,
        null,
        () => here,
        () => null,
        undefined,
        undefined,
        undefined,
        source,
        read,
      );
      layers.set(ui, layer);
      openGearWindow({ view: 'compendium' });
    }
    return layer(ui) || {};
  };
}

/** The sample's front: two categories, three of six chapters found, some unread. */
export const compendiumSampleShot = compendiumShot([0, 2, 4], SAMPLE_LORE);
/** The lore in the repository, none found. */
export const compendiumRepoShot = compendiumShot([], LORE);
/** The houses' books, the first four chapters of each road found: the front, and each book as its category opens on it
 *  (`at` a click on the tile), one house found at a time so the category opens at that house's book. */
const range = (from: number, count: number) => Array.from({ length: count }, (unused, step) => from + step);
export const housesShot = compendiumShot([...range(0, 4), ...range(11, 4), ...range(22, 4)], LORE);
export const stormBookShot = compendiumShot(range(0, 4), LORE);
export const lampBookShot = compendiumShot(range(11, 11), LORE);
export const veilBookShot = compendiumShot(range(22, 11), LORE);

/** Each triumph's progress: the Deep's whole, the Vale's along, Saltmere's begun. */
const PROGRESS = TRIUMPHS.map(({ title, triumph }, place) =>
  title === 0
    ? triumph.target
    : title === 1
      ? Math.min(triumph.target, place % 3 === 0 ? triumph.target : 3)
      : place % 4,
);
/** A character some way along: a title earned and worn, triumphs along, emblems kept, pieces collected and held,
 *  cosmetics and a ship's materials kept. */
const ALONG: Partial<GearState> = {
  titles: [0],
  title: 0,
  triumphs: PROGRESS,
  emblems: [2, 3, 5, 8, 16, 18, 23],
  emblem: 18,
  collected: [
    'item:world:sword',
    'item:world:bow',
    'item:elite:greatsword',
    'item:abyss:staff',
    'item:breach:torso',
    'item:world:head',
    'named:the_drowned_oath',
    'named:stormcallers_helm',
    'material:Brineglass',
  ],
  aurem: 18_450,
  shapes: 9,
  stocks: [140, 96, 12, 4, 1],
  resources: [0, 22, 0, 5],
  cosmetics: [1, 4, 16, 17, 24],
  ship: {
    fleet: [{ hull: 0, name: [], named: false, dress: [0, 0, 0, 0, 0] }],
    dresses: [2, 5],
    stocks: [30, 12, 8, 1],
  } as never,
};
/** The Compendium over a character some way along, for every tab and a seal's page (clicked open by the shots). */
export const collectionShot = compendiumShot([0, 1, 2, 11, 12], LORE, ALONG);

/** The Furniture tab over a character who has found five unique pieces and holds some ordinary ones (clicked open by
 *  the shots). */
export const furnitureShot = compendiumShot([], LORE, {
  ...ALONG,
  uniques: ['squall-banner', 'votive-rack', 'seal-stone', 'drowned-bell', 'cracked-relief'],
  furniture: { bed: 2, chair: 4, crate: 1 },
});

/** The display as a unique piece is found: the lore's hearing of the room's word toasts it. */
let found: Hud | null = null;
export function foundShot(ui: Interface): Node {
  if (!found) {
    found = new Hud();
    found.veil(null);
    const told = new Lore(
      null,
      () => 'arlo-fan',
      () => 0,
      LORE,
    );
    told.hear(state({ level: 12, prologueDone: true, uniques: [] }));
    told.hear(state({ level: 12, prologueDone: true, uniques: ['drowned-bell'] }));
    found.toast(...told.toasts);
  }
  return found.node(ui);
}

/** The Fish tab over a character who has landed some of the kinds, a trophy among them (clicked open by the shots). */
export const fishShot = compendiumShot([], LORE, {
  ...ALONG,
  fish: [12, 4, 0, 7, 1, 0, 0, 2, 0, 0, 0, 0, 0, 3, 0, 0, 1, 0, 0],
  fishBiggest: [31, 58, 0, 44, 96, 0, 0, 72, 0, 0, 0, 0, 0, 120, 0, 0, 210, 0, 0],
  rod: true,
});
