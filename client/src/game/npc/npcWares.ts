// What each keeper's screen offers, from the player's gear as the room sent it: the rows of wares under their
// headings, as Destiny 1's vendors lay out ARMOR, EMBLEMS and MATERIAL EXCHANGE, and the currencies the keeper deals
// in. The page (npcScreen.ts) only draws these; a faction's rows are factionRows.ts's.
import cosmetics from '../../../../content/gear/cosmetics.json' with { type: 'json' };
import { cosmeticRamp } from '../../forge/cosmetics.ts';
import { GAME_PALETTE } from '../appearance/gamePalette.ts';
import { ASKS, type GearAsk, type GearItem, type GearState } from '../../network/gearMessages.ts';
import {
  CARRIED,
  HORSE,
  MOUNT_SLOT,
  RARITIES,
  SLOTS,
  STOCK_NAMES,
  FIRST_HORSE,
  capital,
  coatOfHorse,
  itemName,
  kindName,
} from '../../player/gear.ts';
import type { KeeperKind } from '../keepers.ts';
import { KEEPERS } from '../keepers.ts';
import { emblemOf } from '../../plus/emblemArt.ts';
import { type Card, cardOf } from '../gearCards.ts';
import { vendorsOf } from '../gearScreen.ts';
import { factionRows } from './factionRows.ts';
import { CATALOGUE, type CataloguePiece } from '../decor/catalogue.ts';
import { decorPrice } from '../decor/decorLaw.ts';
import { FURNITURE_MOST } from '../decor/dwellings.ts';
import { anglerRows } from './anglerWares.ts';
import { FISH } from '../fishing/fishWords.ts';

/** What a ware's tile shows: an item's own picture (a horse's too), a Vestige, a dye's colours, an emblem, a
 *  barding's mark, an Art or one of its fragments, a faction's package, a piece of furniture's own model, a ship's
 *  dress or a rod's skin. */
export type WarePicture =
  | { readonly kind: 'item'; readonly item: GearItem }
  | { readonly kind: 'vestige'; readonly rarity: number }
  | { readonly kind: 'swatch'; readonly colours: readonly string[] }
  | { readonly kind: 'emblem'; readonly emblem: number | string }
  | { readonly kind: 'barding'; readonly barding: string }
  | { readonly kind: 'art'; readonly art: number }
  | { readonly kind: 'fragment'; readonly art: number; readonly fragment: number }
  | { readonly kind: 'package' }
  | { readonly kind: 'piece'; readonly id: string }
  | { readonly kind: 'dress'; readonly dress: number }
  | { readonly kind: 'rod'; readonly skin: number };

/** One kind of fish a ware costs at the Angler's: the fish's place in content/fishing/fish.json, how many it takes,
 *  and how many the player holds. */
export interface FishCost {
  readonly fish: number;
  readonly count: number;
  readonly held: number;
}

/** A price: how much, in what, and anything more the keeper takes beside it. */
export interface Price {
  readonly amount: number;
  readonly currency: 'aurem' | 'shapes';
  readonly more?: string;
}

/** One ware as its tile shows it: its name and rarity, picture, what it is and its words for its card, its price
 *  (none when free or not sold), whether the player is short of it, a word in place of the price (Kept, Pledged,
 *  From level 5), and the ask holding it sends, none when it cannot be had now. `dim` rests a tile not had; `opens`
 *  marks the press that opens the Art's choice of fragments rather than asking. */
export interface Ware {
  readonly key: string;
  readonly name: string;
  readonly rarity: number | null;
  readonly picture: WarePicture;
  readonly about: string;
  readonly words: string;
  readonly price: Price | null;
  /** The fish it costs at the Angler's, in place of a price. */
  readonly fish?: readonly FishCost[];
  readonly short: boolean;
  readonly note: string;
  readonly ask: GearAsk | null;
  readonly dim?: boolean;
  readonly opens?: 'rise';
}

/** An Art's standing as its row shows it: its level as pips, its bar toward the next and the words for it. */
export interface ArtShown {
  readonly art: number;
  readonly level: number;
  readonly toNext: number;
  readonly words: string;
}

/** A row of wares under its engraved heading; `empty` says why it holds none. */
export interface Row {
  readonly heading: string;
  readonly wares: readonly Ware[];
  readonly empty?: string;
  readonly art?: ArtShown;
}

/** A currency the keeper takes or gives, as the screen's top shows it. */
export interface Coin {
  readonly glyph:
    'aurem' | 'shapes' | 'weapon-fragments' | 'armor-fragments' | 'weapon-essence' | 'armor-essence' | 'fish';
  readonly amount: number;
  readonly name: string;
  /** A fish's place in content/fishing/fish.json, for a fish's glyph. */
  readonly fish?: number;
}

interface Cosmetic {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly rarity: string;
  readonly words: string;
  readonly source: { readonly kind: string; readonly aurem?: number; readonly level?: number };
  readonly look: readonly string[];
}
const COSMETICS: readonly Cosmetic[] = cosmetics.cosmetics;

/** The word under a ware's price, and whether it is short: a ware that cannot be asked for says why (its note), as a
 *  low level or a full pack is no matter of Aurem; one that can be is "Not enough" when short. */
export function priceWord(ware: Ware): { readonly words: string; readonly short: boolean } {
  const short = ware.short && (ware.ask !== null || ware.opens !== undefined);
  return { words: short ? 'Not enough' : ware.note, short };
}

const SHAPE_AWAY_WORDS = 'Away until Friday.';

export const rarityNamed = (name: string): number =>
  Math.max(
    0,
    RARITIES.findIndex((each) => each.name.toLowerCase() === name),
  );

/** A ware sold for Aurem from a level, kept once bought: the kept say so, the low say from when, the short are red
 *  and still held, for the room to refuse. */
function soldOnce(gear: GearState, aurem: number, level: number, kept: boolean, ask: GearAsk) {
  const short = !kept && gear.aurem < aurem;
  const low = !kept && gear.level < level;
  return {
    price: kept ? null : { amount: aurem, currency: 'aurem' as const },
    short,
    note: kept ? 'Kept' : low ? `From level ${level}` : '',
    ask: kept || low ? null : ask,
  };
}

/** An item ware's card: the item's own, beside the piece `worn` in its slot, saying the ware's words where it has
 *  its own (a faction piece's colour, the cape's reputation). */
export function wareCard(ware: Ware, item: GearItem, worn: GearItem | null): Card {
  const card = cardOf(item, worn);
  return ware.words ? { ...card, words: ware.words } : card;
}

/** An item sold for a price: its picture, its rarity and kind, red when short. A short ware is still held to buy: the
 *  room refuses it, and the keeper answers that refusal. */
export function itemWare(key: string, item: GearItem, price: Price, short: boolean, ask: GearAsk | null): Ware {
  return {
    key,
    name: itemName(item),
    rarity: item.rarity,
    picture: { kind: 'item', item },
    about: `${RARITIES[item.rarity]?.name ?? ''} ${kindName(item.kind)} · level ${item.level}`,
    words: '',
    price,
    short,
    note: '',
    ask,
  };
}

/** A coat sold as its horse, an item to the pack (`horses.rs`): kept once a horse in that coat is held. The first
 *  horse is free to one who keeps none and pledged before the round reached the Tack, whose goal gives it
 *  (`buy_cosmetic`), as the Harbourmaster's Sloop is. */
function horseWare(gear: GearState, coat: Cosmetic, number: number): Ware {
  const name = COSMETICS.filter((each) => each.kind === 'coat').indexOf(coat);
  const horse: GearItem = {
    id: 0,
    kind: HORSE,
    rarity: 0,
    level: 1,
    named: null,
    name,
    resource: null,
    breach: false,
    hard: false,
    xp: 0,
    xpMost: 0,
    bought: 0,
    chosen: [],
    bucket: MOUNT_SLOT,
    at: CARRIED,
    attack: 0,
    defense: 0,
    prestige: 0,
    columns: [],
    price: 0,
    element: 0,
    source: 0,
  };
  const kept = gear.items.some((item) => coatOfHorse(item) === coat.id);
  const { aurem = 0, level = 1 } = coat.source;
  const ask = { kind: ASKS.buyCosmetic, item: number };
  const given = coat.id === FIRST_HORSE && !kept && (gear.standing?.pledge ?? 0) !== 0;
  const sold = given ? { price: null, short: false, note: 'Free', ask } : soldOnce(gear, aurem, level, kept, ask);
  const ware = itemWare(`cosmetic-${number}`, horse, { amount: aurem, currency: 'aurem' }, false, null);
  return { ...ware, about: `${RARITIES[0]?.name ?? ''} ${kindName(HORSE)}`, words: coat.words, ...sold };
}

function cosmeticWares(gear: GearState, kinds: readonly string[]): Ware[] {
  const kept = new Set(gear.cosmetics ?? []);
  return (gear.cosmeticsSold ?? []).flatMap((number) => {
    const cosmetic = COSMETICS[number];
    if (!cosmetic || !kinds.includes(cosmetic.kind)) return [];
    if (cosmetic.kind === 'coat') return [horseWare(gear, cosmetic, number)];
    const { aurem = 0, level = 1 } = cosmetic.source;
    const sold = soldOnce(gear, aurem, level, kept.has(number), { kind: ASKS.buyCosmetic, item: number });
    const swatch = cosmetic.kind === 'dye';
    return [
      {
        key: `cosmetic-${number}`,
        name: cosmetic.name,
        rarity: rarityNamed(cosmetic.rarity),
        // A swatch in the ramp's own four colours, on the palette as the figure draws them.
        picture: swatch
          ? {
              kind: 'swatch',
              colours: (cosmeticRamp(cosmetic.id, GAME_PALETTE) ?? [])
                .filter((_rgb, step) => step % 5 === 0)
                .map((rgb) => `rgb(${rgb.join(' ')})`),
            }
          : { kind: 'barding', barding: cosmetic.id },
        about: `${RARITIES[rarityNamed(cosmetic.rarity)]?.name ?? ''} ${swatch ? 'Dye' : 'Barding'}`,
        words: cosmetic.words,
        ...sold,
      },
    ];
  });
}

function emblemWares(gear: GearState): Ware[] {
  const kept = new Set(gear.emblems ?? []);
  return (gear.emblemsSold ?? []).map((number) => {
    const emblem = emblemOf(number);
    const { aurem = 0, level = 1 } = emblem.source;
    return {
      key: `emblem-${emblem.id}`,
      name: emblem.name,
      rarity: rarityNamed(emblem.rarity),
      picture: { kind: 'emblem', emblem: number },
      about: `${RARITIES[rarityNamed(emblem.rarity)]?.name ?? ''} Emblem`,
      words: emblem.words,
      ...soldOnce(gear, aurem, level, kept.has(number), { kind: ASKS.buyEmblem, item: number }),
    };
  });
}

/** A smith's rows: their starter stock under "To start", then the day's wares under `heading`. */
function smithRows(gear: GearState, vendor: number, heading: string): Row[] {
  const wares = (vendorsOf(gear)[vendor]?.wares ?? []).map((ware, place) => {
    const price = { amount: ware.price, currency: 'aurem' as const };
    const sold = itemWare(`buy-${vendor}-${place}`, ware.item, price, !ware.affordable, ware.press.ask);
    // The room sends a starter piece at no price while it is the Weaponsmith's gift (`gifts.rs`).
    const given = ware.starter && ware.price === 0;
    return { starter: ware.starter, ware: given ? { ...sold, price: null, note: 'Free', words: GIFT_WORDS } : sold };
  });
  const day = { heading, wares: wares.filter((each) => !each.starter).map((each) => each.ware), empty: SOCIAL_ONLY };
  const start = wares.filter((each) => each.starter).map((each) => each.ware);
  const starting = start.length > 0 ? [{ heading: 'To start', wares: start }] : [];
  // The Weaponsmith's eighteen plain pieces fill the screen: they lead while her gift is owed, and follow after.
  const leads = vendor !== WEAPONSMITH || start.some((ware) => ware.note === 'Free');
  return leads ? [...starting, day] : [day, ...starting];
}

/** What a starter piece given free says on its card. */
const GIFT_WORDS = 'My gift to you: one Melee weapon and one Ranged, your choice.';
/** The Weaponsmith's number among the vendors (`Vendor::ALL`). */
const WEAPONSMITH = 1;
const SOCIAL_ONLY = 'Sold only in a social space.';

function mageRows(gear: GearState): Row[] {
  const wares: Ware[] = gear.vestiges
    .filter((each) => !each.vaulted)
    .map((each) => ({
      key: `vestige-${each.id}`,
      name: `${RARITIES[each.rarity]?.name ?? ''} Vestige`,
      rarity: each.rarity,
      picture: { kind: 'vestige', rarity: each.rarity },
      about: `${capital(SLOTS[each.slot] ?? '')} · level ${each.level}`,
      words: 'Hold to open.',
      price: null,
      short: false,
      note: '',
      ask: { kind: ASKS.identify, item: each.id },
    }));
  const rows: Row[] = [{ heading: 'Vestiges', wares, empty: 'No Vestiges carried.' }];
  const opened = gear.items.find((each) => each.id === gear.identified);
  if (opened)
    rows.push({
      heading: 'Opened',
      wares: [
        {
          ...itemWare('opened', opened, { amount: 0, currency: 'aurem' }, false, { kind: ASKS.identify }),
          price: null,
          ask: null,
        },
      ],
    });
  return rows;
}

/** Shape's week's wares while he is here; while away, the words for when he comes, whatever the day. */
function shapeRows(gear: GearState): Row[] {
  if (!gear.shape) return [{ heading: 'Wares', wares: [], empty: SHAPE_AWAY_WORDS }];
  const shapes = gear.shapes ?? 0;
  const wares = gear.shape.wares.map((item, place) => {
    // Each piece is made at its own level, and the room sells none to a player who could not wear it yet.
    const low = gear.level < item.level;
    // The piece shown, by the number the room sent with it, so a room whose week drew another there refuses it.
    const ask = low ? null : { kind: ASKS.buyFromShape, node: place, item: item.id };
    const ware = itemWare(`shape-${place}`, item, { amount: item.price, currency: 'shapes' }, shapes < item.price, ask);
    return low ? { ...ware, short: false, note: `From level ${item.level}`, dim: true } : ware;
  });
  return [{ heading: 'Wares', wares }];
}

/** The Cabinetmaker's rows: the catalogue's ordinary pieces under how fine they are, in its order, each at its price
 *  in Aurem and saying how many are held; one held to the most is sold no more. */
function furnitureRows(gear: GearState): Row[] {
  return ['Plain', 'Fine', 'Grand'].map((heading, rank) => ({
    heading,
    wares: CATALOGUE.flatMap((piece, place) =>
      piece.rank === rank ? [furnitureWare(gear, piece, place, heading)] : [],
    ),
  }));
}

function furnitureWare(gear: GearState, piece: CataloguePiece, place: number, rank: string): Ware {
  const [held, price] = [gear.furniture?.[piece.id] ?? 0, decorPrice(piece)];
  const full = held >= FURNITURE_MOST;
  return {
    key: `furniture-${piece.id}`,
    name: piece.name,
    rarity: null,
    picture: { kind: 'piece', id: piece.id },
    about: `${rank} furniture`,
    words: piece.hangs ? 'Hangs on a wall.' : 'Stands on the floor.',
    price: full ? null : { amount: price, currency: 'aurem' },
    short: gear.aurem < price,
    note: full ? 'Most held' : held > 0 ? `Held ×${held}` : '',
    ask: full ? null : { kind: ASKS.buyFurniture, item: place },
  };
}

/** A keeper's rows of wares; `choosing`, a faction's Art waits on the fragment its rise takes. */
export function rowsOf(kind: KeeperKind, gear: GearState, choosing = false): Row[] {
  const faction = KEEPERS[kind].faction;
  if (faction !== undefined) return factionRows(faction, gear, choosing);
  switch (kind) {
    case 'mage':
      return mageRows(gear);
    case 'armorsmith':
      return smithRows(gear, 0, 'Armour');
    case 'weaponsmith':
      return smithRows(gear, 1, 'Weapons');
    case 'tailor':
      return [
        { heading: 'Dyes', wares: cosmeticWares(gear, ['dye']), empty: 'Sold only in a social space.' },
        { heading: 'Emblems', wares: emblemWares(gear), empty: 'Sold only in a social space.' },
      ];
    case 'tack':
      return [
        { heading: 'Mount', wares: cosmeticWares(gear, ['coat', 'barding']), empty: 'Sold only in a social space.' },
      ];
    case 'shape':
      return shapeRows(gear);
    case 'cabinetmaker':
      return furnitureRows(gear);
    case 'angler':
      return anglerRows(gear);
    default:
      return [];
  }
}

/** The currencies a keeper deals in: Shapes for Shape, what an Art's rise takes for a faction, the fish the player
 *  holds at the Angler's, none at the Mage's and the Postmaster's, who sell nothing, else Aurem. */
export function purseOf(kind: KeeperKind, gear: GearState): Coin[] {
  if (kind === 'shape') return [{ glyph: 'shapes', amount: gear.shapes ?? 0, name: 'Shapes' }];
  // The Angler deals in fish: each kind the player holds.
  if (kind === 'angler')
    return FISH.flatMap((fish, place) => {
      const amount = gear.fish?.[place] ?? 0;
      return amount > 0 ? [{ glyph: 'fish', amount, name: fish.name, fish: place } as const] : [];
    });
  const aurem: Coin = { glyph: 'aurem', amount: gear.aurem, name: 'Aurem' };
  if (KEEPERS[kind].faction === undefined) return kind === 'mage' || kind === 'mail' ? [] : [aurem];
  const stocks = ['weapon-fragments', 'armor-fragments', 'weapon-essence', 'armor-essence'] as const;
  return [
    aurem,
    ...stocks.map((glyph, place) => ({ glyph, amount: gear.stocks[place] ?? 0, name: STOCK_NAMES[place] ?? '' })),
  ];
}
