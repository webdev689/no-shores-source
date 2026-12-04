// What the Appearance screen shows, apart from how it is drawn: its rows (EMBLEM, DYE, ROD SKINS), each tile kept or
// not and worn or not, its card's words and how it is had; and the dress a hovered tile previews on the display. The
// bardings' tiles are the Mount slot's (`mountSlot.ts`); a coat is a horse's hide, worn as its horse.

import factions from '../../../../content/gear/factions.json' with { type: 'json' };
import { COSMETICS, type CosmeticKind, type CosmeticSource } from '../../forge/cosmetics.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { Dress } from '../../player/dressing.ts';
import { RARITIES } from '../../player/gear.ts';
import { EMBLEMS } from '../../plus/emblemArt.ts';
import { owned } from '../../player/factionNames.ts';
import { PLAIN_HAD, ROD_SKINS } from '../fishing/rodSkins.ts';

/** A row of the screen: the emblems, one kind of cosmetic, or the rod's skins. */
export type AppearanceKind = 'emblem' | CosmeticKind | 'rod';

/** A tile of a row: its number on the wire, its id and name, its rarity by the gear's numbers, its card's kind and
 *  words, how it is had, and whether it is kept and worn. */
export interface AppearanceTile {
  readonly kind: AppearanceKind;
  readonly number: number;
  readonly id: string;
  readonly name: string;
  readonly rarity: number;
  readonly label: string;
  readonly words: string;
  readonly how: string;
  readonly kept: boolean;
  readonly worn: boolean;
}

/** A row: its kind, its engraved heading and its tiles. */
export interface AppearanceRow {
  readonly kind: AppearanceKind;
  readonly heading: string;
  readonly tiles: readonly AppearanceTile[];
}

/** Each row's heading and its cards' kind, in the screen's order. */
const ROWS: readonly { readonly kind: 'emblem' | 'dye' | 'rod'; readonly heading: string; readonly label: string }[] = [
  { kind: 'emblem', heading: 'Emblem', label: 'Emblem' },
  { kind: 'dye', heading: 'Dye', label: 'Armour Dye' },
  { kind: 'rod', heading: 'Rod skins', label: 'Rod Skin' },
];
/** Who sells each kind of cosmetic. */
const SELLER: Readonly<Record<CosmeticKind, string>> = { dye: 'the Tailor', coat: 'the Tack', barding: 'the Tack' };
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** A rarity's number by its name in the catalogues (`legendary`). */
export const rarityNumber = (name: string): number =>
  Math.max(
    0,
    RARITIES.findIndex((each) => each.name.toLowerCase() === name),
  );

/** A faction's name as its own, by its number: the Stormcallers', the Veiled's. */
const factionOwn = (number: number): string =>
  owned(factions.factions.find((each) => each.id === number)?.name ?? 'faction');

/** How a cosmetic is had, in a sentence. */
export function howHad(source: CosmeticSource, kind: CosmeticKind): string {
  if (source.kind === 'sold') {
    const from = (source.level ?? 1) > 1 ? ` from level ${source.level ?? 1}` : '';
    return `Sold by ${SELLER[kind]}${from}.`;
  }
  if (source.kind === 'faction') {
    const rank = source.rank ?? 1;
    return `Reach ${factionOwn(source.faction ?? 0)} ${ORDINALS[rank - 1] ?? `${rank}th`} rank.`;
  }
  if (source.kind === 'angler') return ANGLER_TRADES;
  if (source.kind === 'package') return `Found very rarely in ${factionOwn(source.faction ?? 0)} packages.`;
  // A Breach's dyes come by chance with its last encounter's first clear a week, each at its tier, its horse at either,
  // likelier at Hard (crates/gear/src/breach.rs `rewards_chance`).
  if (source.kind === 'breach')
    return source.tier
      ? `A chance with the Steward's first clear each week, on ${capitalised(source.tier)}.`
      : "A chance with the Steward's first clear each week, likelier at Hard.";
  // Found in play, each by its chance (crates/gear/src/cosmetics.rs).
  if (source.kind === 'dungeon' && source.tier)
    return `Found very rarely as ${source.tier === 'abyss' ? 'an Abyss' : 'an Elite'} Dungeon's run is finished.`;
  if (source.kind === 'dungeon') return "Found now and then as a dungeon's run is finished.";
  if (source.kind === 'event') return `Found very rarely as a public event is won in ${zoneName(source.zone)}.`;
  if (source.kind === 'felled') return `Found very rarely on a foe felled in ${zoneName(source.zone)}.`;
  if (source.kind === 'waves')
    return `Found very rarely as the airship's waves are beaten in ${forestName(source.forest)}.`;
  if (source.kind === 'forest_felled') return `Found very rarely on a foe felled in ${forestName(source.forest)}.`;
  return 'Yours from the start.';
}

/** How the Angler's wares are had. */
export const ANGLER_TRADES = 'Traded for fish by the Angler in Overlook.';

const capitalised = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/** A zone named from its node's id: saltgrass-downs, the Saltgrass Downs. */
const zoneName = (zone = ''): string => `the ${zone.split('-').map(capitalised).join(' ')}`;

/** A hub town's forest named from the hub town's node id: underbough, Underbough's forest. */
const forestName = (forest = ''): string => `${forest.split('-').map(capitalised).join(' ')}'s forest`;

/** The screen's rows for the gear the room last sent: every emblem and every dye, those kept to be worn and the rest
 *  dim. A start piece is always kept; with no word of what is worn, the start piece is. */
export function appearanceRows(gear: GearState): AppearanceRow[] {
  const keptEmblems = new Set(gear.emblems ?? []);
  return ROWS.map(({ kind, heading, label }) => {
    if (kind === 'emblem') {
      const worn = gear.emblem ?? 0;
      const tiles = EMBLEMS.map((emblem, number) => ({
        kind,
        number,
        id: emblem.id,
        name: emblem.name,
        rarity: rarityNumber(emblem.rarity),
        label,
        words: emblem.words,
        how: emblem.words,
        kept: keptEmblems.has(number) || emblem.source.kind === 'start',
        worn: number === worn,
      }));
      return { kind, heading, tiles };
    }
    if (kind === 'rod') return { kind, heading, tiles: rodTiles(gear, label) };
    return { kind, heading, tiles: cosmeticTiles(gear, kind, label) };
  });
}

/** Every dye or barding of the catalogue as a tile, those kept lit and the one worn marked; a start piece is always
 *  kept, and with no word of what is worn, worn. */
export function cosmeticTiles(gear: GearState, kind: CosmeticKind, label: string): AppearanceTile[] {
  const kept = new Set(gear.cosmetics ?? []);
  const tiles: AppearanceTile[] = [];
  COSMETICS.forEach((cosmetic, number) => {
    if (cosmetic.kind !== kind) return;
    const start = cosmetic.source.kind === 'start';
    const worn = gear.worn ? gear.worn[kind] === number : start;
    const [id, name, words] = [cosmetic.id, cosmetic.name, cosmetic.words];
    const [rarity, how] = [rarityNumber(cosmetic.rarity), howHad(cosmetic.source, kind)];
    tiles.push({ kind, number, id, name, rarity, label, words, how, kept: start || kept.has(number), worn });
  });
  return tiles;
}

/** Every skin of the rod as a tile, the plain rod's first: the plain rod always kept, the rest once bought from the
 *  Angler; the one worn marked. */
export function rodTiles(gear: GearState, label: string): AppearanceTile[] {
  const held = new Set(gear.rodSkins ?? []);
  return ROD_SKINS.map((skin, number) => ({
    kind: 'rod',
    number,
    id: skin.id,
    name: skin.name,
    rarity: rarityNumber(skin.rarity),
    label,
    words: skin.words,
    how: number === 0 ? PLAIN_HAD : ANGLER_TRADES,
    kept: number === 0 || held.has(number),
    worn: (gear.rodSkin ?? 0) === number,
  }));
}

/** The dress a tile previews on the display: the player's own with the hovered dye worn in its place (the start
 *  piece its own colours); an emblem previews nothing. */
export function previewDress(dress: Dress, tile: AppearanceTile | null): Dress {
  if (!tile || tile.kind === 'emblem' || tile.kind === 'rod') return dress;
  const start = COSMETICS[tile.number]?.source.kind === 'start';
  return { ...dress, outfit: { ...dress.outfit, [tile.kind]: start ? null : tile.id } };
}

/** The tile the display previews: the one under the pointer, else the one the keys hold focused (the one left
 *  included), else none, for the player as they are; a tile a click focused holds no preview once the pointer goes. */
export function previewedTile(
  tiles: readonly AppearanceTile[],
  hovered: (tile: AppearanceTile) => boolean,
  keyFocused: (tile: AppearanceTile) => boolean,
): AppearanceTile | null {
  return tiles.find(hovered) ?? tiles.find(keyFocused) ?? null;
}
