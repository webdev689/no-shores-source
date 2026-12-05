// What the gear pages' smaller parts show, from the player's gear: an item's card (its name, kind, rarity, numbers,
// traits and, against the piece it would replace, what changes), a slot's flyout of the nine it carries, the
// inventory page's currencies, its shelves of cells and its life skills, and the vault's. The page draws these in the
// Enhanced Plus kit.

import lifeskills from '../../../content/lifeskills/tables.json' with { type: 'json' };
import resources from '../../../content/gear/resources.json' with { type: 'json' };
import { PHONE } from '../player/phone.ts';
import { ASKS, type GearItem, type GearState, NONE } from '../network/gearMessages.ts';
import {
  CARRIED,
  HORSE,
  RARITIES,
  RESOURCE_COUNT,
  SLOTS,
  STOCK_NAMES,
  VAULTED,
  WORN,
  capital,
  isModule,
  isWeapon,
  moduleOf,
  itemWords,
  resourceName,
  resourceWords,
  forgedOn,
  slotOf,
  statless,
  traitOf,
  wearAsks,
} from '../player/gear.ts';
import type { Press } from './gearScreen.ts';
import { SHIP_MATERIALS, gearKindName, gearName } from './shipGear.ts';
import type { ShipGlyph } from './shipGlyphs.ts';
import { earnedFrom } from '../player/sourceLooks.ts';
import { type StatSheet, craftIdOf, givenTraits, intrinsicIdOf, sheetOf, statsOf } from './itemStats.ts';
import { LEVEL_MOST, levelAt, rankAt, xpFor } from './skills.ts';

/** How many items a slot carries beside the one worn, how many Vestiges are carried, and how many of each the vault
 *  keeps (the gear crate's `CARRIED_MOST`, `VESTIGES_MOST` and `VAULT_MOST`). */
export const CARRIED_MOST = 9;
export const VESTIGES_MOST = 10;
export const VAULT_MOST = 20;

/** An item's card, as Enhanced Plus's hover card shows it. */
export interface Card {
  readonly name: string;
  readonly rarity: number;
  readonly kind: string;
  /** Its main number and what it is. */
  readonly big: { readonly label: string; readonly value: number | string } | null;
  readonly rows: readonly (readonly [string, string])[];
  /** A weapon's element, by the gear crate's numbers: 0 for none. */
  readonly element: number;
  /** Its chosen traits, each with its column's kind, whose glyph marks it. */
  readonly traits: readonly Trait[];
  readonly words: string;
  readonly compare: {
    readonly replaces: string;
    readonly rows: readonly { readonly label: string; readonly from: number; readonly to: number }[];
    /** Neither's chosen nodes count in the numbers compared, as on Inspect. */
    readonly nodesAside?: boolean;
  } | null;
  /** An item's fight numbers as bars, beside the piece it would replace's: set on every item's card, null until the
   *  rules have come or for an item with none (a horse, a ship's module). */
  readonly sheet?: StatSheet | null;
}

/** A trait an item gives: its name, its words, and its column's kind (`COLUMNS`). */
export interface Trait {
  readonly name: string;
  readonly words: string;
  readonly kind: number;
  /** What a perk that gives and takes gives, and costs, apart; empty for any other. */
  readonly gives?: string;
  readonly takes?: string;
  /** Its short line, and its cost's, as a card shows it beside its glyph. */
  readonly short?: string;
  readonly shortTakes?: string;
  /** A word on where it stands: a weapon's Craft or an Atheric module's intrinsic always on, an Atheric's own node not
   *  yet chosen. */
  readonly note?: string;
  /** Whether it acts now; an Atheric's own node not yet chosen does not. */
  readonly off?: boolean;
}

/** The column kind an Atheric's own node has, whose glyph a Craft and an intrinsic show too. */
export const ATHERIC_OWN = 4;

/** A weapon's Craft, always on while it is worn and never a node, as its page and card show it: an Atheric's own, else
 *  its kind's; null for any other item. */
export function craftOf(item: Pick<GearItem, 'kind' | 'named' | 'rarity'>): Trait | null {
  const craft = craftIdOf(item);
  return craft ? { ...traitOf(craft), kind: ATHERIC_OWN, note: 'Craft: always on' } : null;
}

/** An Atheric module's intrinsic, always on while it is fitted and never a node, as its page and card show it; null for
 *  any other item. */
export function intrinsicOf(item: Pick<GearItem, 'named' | 'rarity'>): Trait | null {
  const intrinsic = intrinsicIdOf(item);
  return intrinsic ? { ...traitOf(intrinsic), kind: ATHERIC_OWN, note: 'Intrinsic: always on' } : null;
}

/** An Atheric's own node's perk as its page shows it beside its Craft or intrinsic: on once bought and chosen, else
 *  marked as waiting in its column; null for an item with no such column. */
export function ownOf(item: Pick<GearItem, 'columns' | 'chosen'>): Trait | null {
  const index = item.columns.findIndex((column) => column.kind === ATHERIC_OWN);
  const id = item.columns[index]?.traits[0];
  if (!id) return null;
  const chosen = item.chosen[index] === 0;
  return {
    ...traitOf(id),
    kind: ATHERIC_OWN,
    note: chosen ? 'Its own node' : 'Its own node: not yet chosen',
    off: !chosen,
  };
}

/** Each chosen trait's id and its column's kind. */
function traitsOf(item: Pick<GearItem, 'columns' | 'chosen'>): { readonly id: string; readonly kind: number }[] {
  return item.columns.flatMap((column, index) => {
    const chosen = item.chosen[index] ?? NONE;
    const id = chosen === NONE ? '' : (column.traits[chosen] ?? '');
    return id ? [{ id, kind: column.kind }] : [];
  });
}

/** The traits an item, or an officer, gives now, as its card and page list them: a Forged perk marked so. */
export function traitsShown(
  item: Pick<GearItem, 'columns' | 'chosen'> & Partial<Pick<GearItem, 'breach' | 'hard'>>,
): Trait[] {
  return traitsOf(item).map(({ id, kind }) => {
    const trait = traitOf(id, forgedOn(item, id));
    return trait.forged ? { ...trait, kind, note: FORGED_NOTE } : { ...trait, kind };
  });
}

/** The word under a Forged perk on its card and page. */
export const FORGED_NOTE = 'Forged';

/** An item's card; against `worn`, the piece it would replace, what changes. `nodesAside`, as Inspect sets another
 *  player's piece beside the player's own, whose nodes it never knows: neither's chosen nodes count in their
 *  numbers. */
export function cardOf(item: GearItem, worn: GearItem | null = null, nodesAside = false): Card {
  const big = item.attack
    ? { label: 'Attack', value: item.attack }
    : item.defense
      ? { label: 'Defense', value: item.defense }
      : null;
  // A horse and plain clothes have no level, as they have no stats.
  const rows: [string, string][] = statless(item) ? [] : [['Level', String(item.level)]];
  if (item.prestige) rows.push(['Prestige', String(item.prestige)]);
  // Where it was earned, which its look says too; a ship's module, a horse (its coat its look) and plain clothes keep
  // none of a content.
  if (!isModule(item.kind) && !statless(item)) rows.push(['From', capital(earnedFrom(item))]);
  const changes = (['attack', 'defense', 'prestige'] as const)
    .map((stat) => ({ label: capital(stat), from: worn?.[stat] ?? 0, to: item[stat] }))
    .filter((change) => change.from !== 0 || change.to !== 0);
  // Set beside another piece, never itself: the same object, as an item's own id may be shared by a ware or by
  // another player's piece.
  const beside = worn && worn !== item ? worn : null;
  const against = beside ? statsOf(beside.kind, givenTraits(nodesAside ? { ...beside, columns: [] } : beside)) : null;
  return {
    name: gearName(item),
    rarity: item.rarity,
    kind: `${RARITIES[item.rarity]?.name ?? ''} ${gearKindName(item.kind)}`,
    big,
    rows,
    element: item.element,
    // A weapon's Craft, or a module's intrinsic, heads its perks: always on, and an Atheric is chiefly that.
    traits: [...[craftOf(item), intrinsicOf(item)].filter((trait) => trait !== null), ...traitsShown(item)],
    words: itemWords(item),
    compare: beside ? { replaces: gearName(beside), rows: changes, ...(nodesAside && { nodesAside }) } : null,
    sheet: sheetOf(item, against, givenTraits(nodesAside ? { ...item, columns: [] } : item)),
  };
}

/** The piece worn in the slot `item` is worn in, which its card sets it beside: a ship's module beside the module
 *  fitted in its own slot; none where none is, nor for a horse, which has no numbers to set beside another's. */
export function wornFor(state: GearState, item: Pick<GearItem, 'kind'>): GearItem | null {
  if (item.kind === HORSE) return null;
  const slot = moduleOf(item.kind)?.slot ?? slotOf(item.kind);
  return state.items.find((each) => each.at === WORN + slot) ?? null;
}

/** A slot's flyout: the piece it wears, and its nine carried places, empty ones null. */
export function flyoutOf(
  state: GearState,
  slot: number,
): { readonly worn: GearItem | null; readonly cells: (GearItem | null)[] } {
  const worn = state.items.find((item) => item.at === WORN + slot) ?? null;
  const carried = state.items.filter((item) => item.at === CARRIED && item.bucket === slot);
  return { worn, cells: Array.from({ length: CARRIED_MOST }, (unused, place) => carried[place] ?? null) };
}

/** What wearing a carried item from a slot's flyout asks: wearing it in its own slot, the flyout's. */
export function wearIn(item: GearItem): Press | null {
  const [found] = wearAsks(item);
  return found ? { label: 'Equip', ask: found.ask, role: 'primary' } : null;
}

/** The pictures a cell is drawn with: a glyph of the kit's (and its tint), or an item's own picture. */
export type Glyph =
  | 'aurem'
  | 'weapon-fragments'
  | 'armor-fragments'
  | 'weapon-essence'
  | 'armor-essence'
  | 'fruit'
  | 'resource'
  | 'vestige'
  | 'ammo-box'
  | 'xp'
  | 'empty'
  | 'horse'
  | ShipGlyph
  | 'item';

/** One cell of the inventory's grid. */
export interface Cell {
  readonly key: string;
  readonly glyph: Glyph;
  readonly rarity: number;
  /** A resource's place in the list, which colours its glyph. */
  readonly tint: number;
  readonly count: number | null;
  readonly name: string;
  readonly words: string;
  /** What a click asks, and what a right-click does. */
  readonly press: Press | null;
  readonly other: Press | null;
  readonly item: GearItem | null;
}

/** The inventory page: its currencies, the Vestiges carried in their ten places, its tabs of cells, and the life
 *  skills its Skills shelf shows. */
export interface InventoryPage {
  readonly currencies: readonly { readonly glyph: Glyph; readonly name: string; readonly count: number }[];
  readonly vestiges: { readonly held: number; readonly most: number; readonly cells: readonly Cell[] };
  readonly tabs: readonly { readonly id: string; readonly name: string; readonly cells: readonly Cell[] }[];
  readonly skills: readonly SkillShown[];
}

/** A life skill as the Skills shelf shows it: its row's words and bar, and its card's lines. */
export interface SkillShown {
  readonly name: string;
  readonly level: number;
  readonly rank: string;
  /** Its name, level and rank: "Forestry 34 · Apprentice". */
  readonly title: string;
  /** How far into its level, 0 to 1 (full at the highest), and the words for it. */
  readonly toNext: number;
  readonly toNextWords: string;
  /** What it works and with which tool, where it is found, and what it gives. */
  readonly about: readonly string[];
  /** What its level does for a gather, by the rules' numbers. */
  readonly helps: readonly string[];
}

/** Each life skill in the rules' order (gear's `Skill::ALL`, as `skillXp` holds them): its name, what it works with
 *  which tool, and where it is found. */
export const SKILLS = [
  { name: 'Forestry', works: 'Trees, with the woodaxe.', found: "Found in Explore and the sea's islands." },
  { name: 'Quarrying', works: 'Ore, with the pickaxe.', found: "Found in dungeons and the sea's islands." },
  { name: 'Gathering', works: 'Flora, with the sickle.', found: "Found in Explore and the sea's islands." },
  {
    name: 'Fishing',
    works: 'Water, with the fishing rod.',
    found: "Found in the ocean, Explore's ponds and dungeons' water.",
  },
] as const;

/** A gather's chances of Aurem, a Vestige and a piece of gear: each at level 0, and what level 100 adds to it (gear's
 *  `AUREM_CHANCE`, `VESTIGE_CHANCE` and `ITEM_CHANCE`). */
export const GATHER_CHANCES = [
  ['Aurem', 0.12, 0.08],
  ['a Vestige', 0.02, 0.03],
  ['gear', 0.005, 0.015],
] as const;

/** The catch zone either side of the look, degrees, at Fishing level 0 and 100 (crates/fishing/src/tuning.rs
 *  `ZONE_DEG`, `ZONE_MASTER_DEG`). */
export const CATCH_ZONE_DEG = [5, 8] as const;

/** Words named in a list: "A", "A and B", "A, B and C". */
const listed = (names: readonly string[]): string =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}` : (names[0] ?? '');

/** What skill `place` gives anywhere, by the tables (content/lifeskills/tables.json): the ship's material, the
 *  commonest, first, then the islands' resources in the catalogue's order. */
function givenBy(place: number): string[] {
  const key = SKILLS[place]?.name.toLowerCase() as 'forestry' | 'quarrying' | 'gathering' | 'fishing';
  const tables = [...Object.values(lifeskills.islands), ...Object.values(lifeskills.regions)];
  const ids = new Set(tables.flatMap((table) => Object.keys(table[key])));
  return [
    ...SHIP_MATERIALS.filter(({ name }) => ids.has(name.toLowerCase())).map(({ name }) => name),
    ...resources.resources.filter(({ id }) => ids.has(id)).map(({ name }) => name),
  ];
}
/** What each skill gives, read from the tables once. */
const GIVEN = SKILLS.map((_skill, place) => givenBy(place));

/** Each life skill at its XP in all (`skillXp`, none where the room sends none): its level and rank, the XP into its
 *  level over the level's span, and what it gives and its level does as the rules reckon a gather (gear's `skills`):
 *  the level's share of 100 more of each gather, a material each tier up that share more likely, and each find's
 *  chance grown by it. */
export function skillsOf(skillXp: readonly number[]): SkillShown[] {
  return SKILLS.map(({ name, works, found }, place) => {
    const earned = skillXp[place] ?? 0;
    const level = levelAt(earned);
    const rank = rankAt(level);
    const highest = level >= LEVEL_MOST;
    const [into, span] = [earned - xpFor(level), xpFor(level + 1) - xpFor(level)];
    const gives = GIVEN[place] ?? [];
    const share = level / LEVEL_MOST;
    const likely = (tier: number) => (1 + tier * share).toFixed(2);
    const zone = CATCH_ZONE_DEG[0] + (CATCH_ZONE_DEG[1] - CATCH_ZONE_DEG[0]) * share;
    const chances = GATHER_CHANCES.map(
      ([what, least, more]) => `${what} ${((least + more * share) * 100).toFixed(1)}%`,
    );
    return {
      name,
      level,
      rank,
      title: `${name} ${level} · ${rank}`,
      toNext: highest ? 1 : into / span,
      toNextWords: highest
        ? 'The highest level'
        : `${into.toLocaleString('en')} of ${span.toLocaleString('en')} to ${level + 1}`,
      about: [
        works,
        found,
        `Gives ${listed(gives)}.`,
        gives.length > 1 ? "An island's own resource is rarer, another island's rarest." : '',
      ].filter(Boolean),
      helps: [
        `Gives ${level}% more.`,
        name === 'Fishing' ? `Widens the catch zone to ${zone.toFixed(1)} degrees either side of the look.` : '',
        gives.length > 1 ? `Rarer finds ${likely(1)} times as likely, the rarest ${likely(2)} times.` : '',
        `Each gather: ${listed(chances)}.`,
      ].filter(Boolean),
    };
  });
}

const STOCK_GLYPHS: readonly Glyph[] = ['weapon-fragments', 'armor-fragments', 'weapon-essence', 'armor-essence'];
/** What each stock is for, from the gear crate's costs and dismantling. */
const STOCK_WORDS = [
  'Buys weapon nodes. Dismantling a weapon gives some back.',
  'Buys armour nodes. Dismantling armour gives some back.',
  "Buys a Legendary or Atheric weapon's last upgrades. Dismantling one gives some back.",
  "Buys a Legendary or Atheric armour piece's upgrades. Dismantling one gives some back.",
];

/** What each of the ship's materials is for, in `SHIP_MATERIALS`' order (`materials::made_of`, `price_of`). */
const SHIP_WORDS = [
  "Upgrades your ship's guns, hull and sails. Felled from trees ashore and found at sea; dismantling a hull module gives some back.",
  "Upgrades your ship's sails and rigging. Reaped from plants ashore and found at sea; dismantling a sails or rigging module gives some back.",
  "Upgrades your ship's guns, hull and rigging. Quarried from rock ashore and found at sea; dismantling a guns module gives some back.",
  "Rare. Buys a Legendary or Atheric module's upgrades and a Veteran officer's last ones. Found at sea; dismantling " +
    'a Legendary or Atheric module gives some back.',
];

const held = (each: Cell): boolean => (each.count ?? 0) > 0;

const cell = (key: string, glyph: Glyph, name: string, fields: Partial<Cell> = {}): Cell => ({
  key,
  glyph,
  rarity: 0,
  tint: 0,
  count: null,
  name,
  words: '',
  press: null,
  other: null,
  item: null,
  ...fields,
});

/** The inventory: Aurem its one currency; every other thing a stack, shown only while held. */
export function inventoryPageOf(state: GearState): InventoryPage {
  const currencies = [{ glyph: 'aurem' as const, name: 'Aurem', count: state.aurem }];
  const stocks = STOCK_GLYPHS.map((glyph, index) =>
    cell(`stock-${index}`, glyph, STOCK_NAMES[index] ?? '', {
      count: state.stocks[index] ?? 0,
      words: STOCK_WORDS[index] ?? '',
    }),
  );
  const fruits = state.stocks[4] ?? 0;
  // A Fruit is eaten from here, and grows every piece worn that can still grow (`gear::asks` feed).
  const growing = state.items.some(
    (item) => item.at >= WORN && item.at <= WORN + 6 && item.columns.length > 0 && item.xp < item.xpMost,
  );
  const fruit = cell('fruit', 'fruit', 'Fruit of Dagon', {
    count: fruits,
    words: `It grows every piece you wear.${growing ? '' : ' Everything worn is fully grown.'}`,
    press:
      fruits > 0 && growing
        ? { label: 'Use', ask: { kind: ASKS.feed }, role: 'button', held: true, burst: 'pulse' }
        : null,
  });
  const materials = Array.from({ length: RESOURCE_COUNT }, (unused, index) =>
    cell(`resource-${index}`, 'resource', resourceName(index), {
      count: state.resources[index] ?? 0,
      words: resourceWords(index),
      tint: index,
    }),
  );
  const shipMaterials = SHIP_MATERIALS.map(({ name, glyph }, index) =>
    cell(`ship-${index}`, glyph, name, { count: state.ship?.stocks[index] ?? 0, words: SHIP_WORDS[index] ?? '' }),
  );
  const carried = state.vestiges
    .filter((each) => !each.vaulted)
    .map((each) =>
      vestigeCell(each, vestigeHolds(each), {
        words: state.atMage ? `${PHONE.on ? 'Tap' : 'Click'} to open.` : 'Open at the Mage.',
        press: state.atMage ? { label: 'Open', ask: { kind: ASKS.identify, item: each.id }, role: 'primary' } : null,
      }),
    );
  const empties = Array.from({ length: Math.max(0, VESTIGES_MOST - carried.length) }, (unused, place) =>
    cell(`empty-${place}`, 'empty', 'An empty place'),
  );
  return {
    currencies,
    vestiges: { held: carried.length, most: VESTIGES_MOST, cells: [...carried, ...empties] },
    tabs: [
      { id: 'consumables', name: 'Consumables', cells: [fruit].filter(held) },
      { id: 'materials', name: 'Materials', cells: [...stocks, ...materials, ...shipMaterials].filter(held) },
    ],
    skills: skillsOf(state.standing?.skillXp ?? []),
  };
}

type Vestige = GearState['vestiges'][number];

/** What a Vestige holds, as its cell says: its slot, its level and where it was earned. */
const vestigeHolds = (each: Vestige) =>
  `${capital(SLOTS[each.slot] ?? '')}, level ${each.level}, from ${earnedFrom(each)}.`;

/** A Vestige's cell: its rarity's name, what it holds, and `fields`' words and presses. */
function vestigeCell(each: Vestige, holds: string, fields: Partial<Cell>): Cell {
  const words = [holds, fields.words].filter(Boolean).join(' ');
  return cell(`vestige-${each.id}`, 'vestige', `${RARITIES[each.rarity]?.name ?? ''} Vestige`, {
    rarity: each.rarity,
    ...fields,
    words,
  });
}

/** One shelf of the vault, or of what the player carries beside it: its name, how many it holds of how many (0 where
 *  only each slot's flyout caps it), and whether it holds Vestiges. */
export interface VaultShelf {
  readonly name: string;
  readonly held: number;
  readonly most: number;
  readonly vestiges: boolean;
  readonly cells: readonly Cell[];
}

/** The vault, after Destiny 1's: its weapons, armour and Vestiges, each a click from what the player carries. */
export interface Vault {
  readonly kept: readonly VaultShelf[];
  readonly carried: readonly VaultShelf[];
}

/** The vault's shelves and the player's, each cell a click to move it across. */
export function vaultOf(state: GearState): Vault {
  const shelves = (place: number, most: number): VaultShelf[] => {
    const moving = place === VAULTED ? 'Take out' : 'Put in the vault';
    const items = (weapons: boolean) =>
      state.items
        // A module carried stands on the ship's tab; one already in the vault is still shown, to be taken out.
        .filter(
          (item) => item.at === place && !(place === CARRIED && isModule(item.kind)) && isWeapon(item.kind) === weapons,
        )
        .map((item) =>
          cell(`item-${item.id}`, 'item', gearName(item), {
            rarity: item.rarity,
            item,
            press: {
              label: moving,
              ask: { kind: place === VAULTED ? ASKS.withdraw : ASKS.store, item: item.id },
              role: 'button',
            },
          }),
        );
    const vestiges = state.vestiges
      .filter((each) => each.vaulted === (place === VAULTED))
      .map((each) =>
        vestigeCell(each, vestigeHolds(each), {
          press: {
            label: moving,
            ask: { kind: place === VAULTED ? ASKS.withdrawVestige : ASKS.storeVestige, item: each.id },
            role: 'button',
          },
        }),
      );
    const [weapons, armour] = [items(true), items(false)];
    return [
      { name: 'Weapons', held: weapons.length, most, vestiges: false, cells: weapons },
      { name: 'Armour', held: armour.length, most, vestiges: false, cells: armour },
      { name: 'Vestiges', held: vestiges.length, most: most || VESTIGES_MOST, vestiges: true, cells: vestiges },
    ];
  };
  return { kept: shelves(VAULTED, VAULT_MOST), carried: shelves(CARRIED, 0) };
}
