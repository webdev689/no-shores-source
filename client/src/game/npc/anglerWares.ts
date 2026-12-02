// The Angler's wares (content/fishing/angler.json), as her counter's rows show them: each a thing held once, a unique
// piece for a home or the cabin, a ship's dress, a dye, her emblem or a rod's skin, priced in kinds of fish, its price
// drawn as each fish's picture and count; and the player's own fish, ready to trade. The room decides each trade.
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };
import { cosmeticRamp } from '../../forge/cosmetics.ts';
import { ASKS, type GearState } from '../../network/gearMessages.ts';
import { RARITIES } from '../../player/gear.ts';
import { EMBLEMS } from '../../plus/emblemArt.ts';
import { SHIP_DRESSES } from '../../ships/fleetDress.ts';
import { GAME_PALETTE } from '../appearance/gamePalette.ts';
import { COSMETICS } from '../../forge/cosmetics.ts';
import { UNIQUE } from '../decor/catalogue.ts';
import { UNIQUE_LOOKS } from '../decor/uniqueLooks.ts';
import { FISH, bitesWords, sizeWords } from '../fishing/fishWords.ts';
import { ROD_SKINS } from '../fishing/rodSkins.ts';
import type { FishCost, Row, Ware, WarePicture } from './npcWares.ts';

/** A ware as the file holds it: what it is, its id in its own list, and its price, each a fish's id and how many. */
interface AnglerWare {
  readonly kind: 'furniture' | 'dress' | 'cosmetic' | 'emblem' | 'skin';
  readonly id: string;
  readonly price: readonly (readonly [string, number])[];
}

/** Her wares, numbered by their place, as her ask names them. */
export const ANGLER_WARES: readonly AnglerWare[] = angler.wares as unknown as readonly AnglerWare[];

/** Each kind's heading on her page, in its order. */
const HEADINGS: readonly [AnglerWare['kind'], string][] = [
  ['furniture', 'For a home'],
  ['dress', 'For the ship'],
  ['cosmetic', 'Dyes'],
  ['emblem', 'Emblem'],
  ['skin', 'Rod skins'],
];

const PART_WORDS: Readonly<Record<string, string>> = {
  paint: 'Hull Paint',
  stripe: 'Stripe',
  canvas: 'Canvas',
  flag: 'Flag',
  guns: 'Guns',
};

/** What a ware is as its tile and card show it: its name, rarity, picture, kind in words, its words, and whether the
 *  player holds it. */
interface Shown {
  readonly name: string;
  readonly rarity: string;
  readonly picture: WarePicture;
  readonly about: string;
  readonly words: string;
  readonly held: boolean;
}

/** A ware's look, by its kind and what the player holds. */
function shownOf(ware: AnglerWare, gear: GearState): Shown | null {
  switch (ware.kind) {
    case 'furniture': {
      const piece = UNIQUE.find((each) => each.id === ware.id);
      const look = UNIQUE_LOOKS.find((each) => each.id === ware.id);
      if (!piece || !look) return null;
      const picture = { kind: 'piece', id: piece.id } as const;
      const held = (gear.uniques ?? []).includes(piece.id);
      return { name: piece.name, rarity: 'legendary', picture, about: 'Unique furniture', words: look.look, held };
    }
    case 'dress': {
      const number = SHIP_DRESSES.findIndex((each) => each.id === ware.id);
      const dress = SHIP_DRESSES[number];
      if (!dress) return null;
      const held = (gear.ship?.dresses ?? []).includes(number);
      const about = `Ship's ${PART_WORDS[dress.part] ?? 'Dress'}`;
      return {
        name: dress.name,
        rarity: dress.rarity,
        picture: { kind: 'dress', dress: number },
        about,
        words: dress.words,
        held,
      };
    }
    case 'cosmetic': {
      const number = COSMETICS.findIndex((each) => each.id === ware.id);
      const dye = COSMETICS[number];
      if (!dye) return null;
      const colours = (cosmeticRamp(dye.id, GAME_PALETTE) ?? [])
        .filter((_rgb, step) => step % 5 === 0)
        .map((rgb) => `rgb(${rgb.join(' ')})`);
      const held = (gear.cosmetics ?? []).includes(number);
      return {
        name: dye.name,
        rarity: dye.rarity,
        picture: { kind: 'swatch', colours },
        about: 'Dye',
        words: dye.words,
        held,
      };
    }
    case 'emblem': {
      const number = EMBLEMS.findIndex((each) => each.id === ware.id);
      const emblem = EMBLEMS[number];
      if (!emblem) return null;
      const held = (gear.emblems ?? []).includes(number);
      const picture = { kind: 'emblem', emblem: number } as const;
      return { name: emblem.name, rarity: emblem.rarity, picture, about: 'Emblem', words: emblem.words, held };
    }
    case 'skin': {
      const number = ROD_SKINS.findIndex((each, place) => place > 0 && each.id === ware.id);
      const skin = ROD_SKINS[number];
      if (!skin) return null;
      const held = (gear.rodSkins ?? []).includes(number);
      return {
        name: skin.name,
        rarity: skin.rarity,
        picture: { kind: 'rod', skin: number },
        about: 'Rod Skin',
        words: skin.words,
        held,
      };
    }
  }
}

/** A ware's price: each fish it takes by its place in the fish's table, how many, and how many the player holds. */
export function fishCost(ware: AnglerWare, gear: GearState): FishCost[] {
  return ware.price.map(([id, count]) => {
    const fish = FISH.findIndex((each) => each.id === id);
    return { fish, count, held: gear.fish?.[fish] ?? 0 };
  });
}

/** One ware's tile: held once and held then, its fish price shown until it is, short in red where any fish is. */
function anglerWare(gear: GearState, ware: AnglerWare, place: number): Ware | null {
  const shown = shownOf(ware, gear);
  if (!shown) return null;
  const rarity = Math.max(
    0,
    RARITIES.findIndex((each) => each.name.toLowerCase() === shown.rarity),
  );
  const cost = fishCost(ware, gear);
  return {
    key: `angler-${place}`,
    name: shown.name,
    rarity,
    picture: shown.picture,
    about: `${RARITIES[rarity]?.name ?? ''} ${shown.about}`,
    words: shown.words,
    price: null,
    ...(shown.held ? {} : { fish: cost }),
    short: !shown.held && cost.some((each) => each.held < each.count),
    note: shown.held ? 'Held' : '',
    ask: shown.held ? null : { kind: ASKS.buyFromAngler, column: place },
  };
}

/** The player's fish held, each with its picture, its count and their biggest. */
function fishHeld(gear: GearState): Ware[] {
  return FISH.flatMap((fish, kind) => {
    const count = gear.fish?.[kind] ?? 0;
    if (count === 0) return [];
    const biggest = gear.fishBiggest?.[kind] ?? 0;
    const ware: Ware = {
      key: `fish-${fish.id}`,
      name: fish.name,
      rarity: null,
      picture: { kind: 'fish', fish: kind },
      about: bitesWords(fish),
      words: biggest > 0 ? `Biggest ${sizeWords(biggest)}.` : '',
      price: null,
      short: false,
      note: `Held ×${count}`,
      ask: null,
    };
    return [ware];
  });
}

/** The Angler's rows: her wares under their kinds, then the player's fish. */
export function anglerRows(gear: GearState): Row[] {
  const wares = HEADINGS.map(([kind, heading]) => ({
    heading,
    wares: ANGLER_WARES.flatMap((ware, place) => (ware.kind === kind ? (anglerWare(gear, ware, place) ?? []) : [])),
  }));
  return [...wares, { heading: 'Your fish', wares: fishHeld(gear), empty: 'Land a fish and bring it here.' }];
}
