// The Compendium's Weapons and Armour, after Destiny's: most pieces are rolled, so what is collected is a kind from a
// place, once held at Magic or above (the rules keep it in `collected` as `item:<source>:<kind>`); a named piece is
// collected once held (`named:<id>`). Each place holds every kind its Vestiges open to: the 18 weapons, or the four
// armour pieces (a cloak is never rolled: the named cloaks stand in their own section). Then the houses' pieces, the
// Atherics, and the named pieces no source gives yet. A tile shows the piece's picture where the forge draws one of
// that place and kind, else its kind's drawn glyph (`kindGlyphs.ts`).
import factions from '../../../../content/gear/factions.json' with { type: 'json' };
import items from '../../../../content/gear/items.json' with { type: 'json' };
import bounties from '../../../../content/gear/atheric_bounties.json' with { type: 'json' };
import islands from '../../../../content/world/islands.json' with { type: 'json' };
import type { GearItem, GearState } from '../../network/gearMessages.ts';
import { called } from '../../player/factionNames.ts';
import { KINDS, RARITIES, isWeapon, kindName, slotOf } from '../../player/gear.ts';
import type { Node } from '../../ui/node.ts';
import { itemIconNode, svgNode } from '../gearNodes.ts';
import { KIND_CELLS, kindSvg } from './kindGlyphs.ts';
import { rarityNumber } from '../appearance/appearanceModel.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** The places a rolled piece comes from, by the gear crate's `Source` numbers, as the rules write each in
 *  `collected`; what each is called in a heading, and where its pieces drop (`gear::source`, `vestige::make`). */
export const PLACES = [
  {
    source: 0,
    key: 'world',
    heading: 'The world',
    from: "Opened from the Vestiges found across the islands: patrols, missions, public events and the sea's fights.",
  },
  { source: 2, key: 'dungeon', heading: 'Dungeons', from: "Dropped in a patrol's dungeons, at any tier." },
  {
    source: 3,
    key: 'elite',
    heading: 'Elite Dungeons',
    from: 'Dropped in Elite Dungeons at Normal and at Elite: the Elite Dungeon of the week and the Elite Playlist.',
  },
  {
    source: 4,
    key: 'abyss',
    heading: 'The Abyss',
    from: 'Dropped in Elite Dungeons at Abyss: the Abyss Dungeon of the week and the Abyss Playlist.',
  },
  { source: 5, key: 'sea', heading: 'Sea dungeons', from: "Dropped in a sea island's dungeons, at any tier." },
  {
    source: 6,
    key: 'breach',
    heading: 'The Breach',
    from: 'Dropped in the Breach, the Drowned Vale; its weapons won at Hard are Forged.',
  },
] as const;

/** The rarity from which a rolled piece counts collected: Magic. */
const COUNTED = 1;
/** Where an Atheric drops, by its catalogue source. */
const ATHERIC_FROM: Readonly<Record<string, string>> = {
  elite: 'Elite Dungeons',
  abyss: 'the Abyss',
  dungeon: "a patrol's dungeons",
  sea: "a sea island's dungeons",
};
const BOUNTY_ITEMS = new Set(bounties.map((bounty) => bounty.item));

/** A named piece as the catalogue holds it. */
type Named = (typeof items.items)[number] & { readonly source?: string; readonly faction?: string };
const NAMED: readonly Named[] = items.items;

/** A kind's number by its catalogue key. */
const kindOf = (key: string): number => KINDS.indexOf(key as (typeof KINDS)[number]);

/** The collected key of a kind from a place. */
export const itemKey = (place: string, kind: number): string => `item:${place}:${KINDS[kind] ?? ''}`;

/** What a kind's tile says while the forge has drawn nothing: one word's first two letters (Sword, Staff), or a
 *  longer name's initials, so no two of a place's kinds read the same. */

/** A stand-in piece the forge draws: a kind from a place at a rarity, or a named piece. */
function pieceOf(kind: number, rarity: number, source: number, named: string | null = null): GearItem {
  // One piece a look, kept: the forge's pictures are kept by the piece itself (`ItemPictures.looks`).
  const key = `${kind} ${rarity} ${source} ${named ?? ''}`;
  const kept = PIECES.get(key) ?? samplePiece(kind, rarity, source, named);
  PIECES.set(key, kept);
  return kept;
}

/** Every sample piece built, by its look. */
const PIECES = new Map<string, GearItem>();

function samplePiece(kind: number, rarity: number, source: number, named: string | null): GearItem {
  return {
    id: 0,
    kind,
    rarity,
    level: 20,
    named,
    name: 0,
    resource: null,
    breach: source === 6,
    hard: false,
    xp: 0,
    xpMost: 0,
    bought: 0,
    chosen: [],
    bucket: slotOf(kind),
    at: 0,
    attack: 0,
    defense: 0,
    prestige: 0,
    columns: [],
    price: 0,
    element: 0,
    source,
  };
}

/** Where a named piece comes from, as the rules give it: a house's counter, an Atheric's Vestige or its bounty, or
 *  none yet. */
export function namedSource(named: Named): string {
  if (named.faction) {
    const house = called(factions.factions.find((each) => each.key === named.faction)?.name ?? 'its house');
    // The rules sell a house's cape only to those pledged to it (`Refusal::NotPledged`).
    if (named.kind === 'cloak') return `Sold by ${house} at their counter, to those pledged to them.`;
    return `Sold by ${house} at their counter; their Magic and Rare pieces drop for those pledged to them.`;
  }
  if (named.rarity === 'atheric') {
    if (BOUNTY_ITEMS.has(named.id)) {
      const bounty = bounties.find((each) => each.item === named.id);
      const island = (islands as Readonly<Record<string, string>>)[bounty?.island ?? ''] ?? 'its island';
      return `Its Atheric bounty: find the ${bounty?.find ?? 'find'} in ${island}'s passages, then see its steps through.`;
    }
    const where = ATHERIC_FROM[named.source ?? ''];
    return `Opened from an Atheric Vestige${where ? ` in ${where}` : ''}; Shape sells two Atherics each week.`;
  }
  // No known place gives it: its card says only that it is not found yet.
  return '';
}

/** A piece's icon: the forge's picture of it where one is ready, else its kind's drawn glyph at the most whole size its
 *  box holds. */
function pieceIcon(context: CompendiumContext, piece: GearItem, size: number): Node {
  const picture = context.picture?.(piece) ?? null;
  if (picture) return itemIconNode(picture, '', size, context.sizes, piece.rarity);
  const svg = kindSvg(piece.kind);
  const side = Math.max(KIND_CELLS, Math.floor(size / KIND_CELLS) * KIND_CELLS);
  return svg ? svgNode(`kind glyph ${piece.kind} ${side}`, svg, side) : { width: size, height: size };
}

/** Whether the character holds, or ever held, something: its key collected, or a piece held now that is it. */
function collected(gear: GearState | null, key: string, holds: (item: GearItem) => boolean): boolean {
  return (gear?.collected?.includes(key) ?? false) || (gear?.items.some(holds) ?? false);
}

/** A kind from a place as a thing found or not, framed in the finest rarity of it held now (Magic once collected). */
function placeEntry(context: CompendiumContext, place: (typeof PLACES)[number], kind: number): Entry {
  const { gear } = context;
  const same = (item: GearItem) =>
    item.kind === kind && item.source === place.source && item.rarity >= COUNTED && item.named === null;
  const found = collected(gear, itemKey(place.key, kind), same);
  const rarity = Math.max(COUNTED, ...(gear?.items.filter(same).map((item) => item.rarity) ?? []));
  const name = kindName(kind);
  const piece = pieceOf(kind, rarity, place.source);
  return {
    id: `compendium-${place.key}-${KINDS[kind]}`,
    name,
    rarity,
    kind: `${place.heading}, ${RARITIES[rarity]?.name ?? ''} and above`,
    found,
    source: place.from,
    record: itemKey(place.key, kind),
    icon: (size) => pieceIcon(context, piece, size),
  };
}

/** A named piece as a thing found or not. */
function namedEntry(context: CompendiumContext, named: Named): Entry {
  const kind = kindOf(named.kind);
  const rarity = rarityNumber(named.rarity);
  const found = collected(context.gear, `named:${named.id}`, (item) => item.named === named.id);
  const piece = pieceOf(kind, rarity, 0, named.id);
  return {
    id: `compendium-named-${named.id}`,
    name: named.name,
    rarity,
    kind: kindName(kind),
    found,
    source: namedSource(named),
    record: `named:${named.id}`,
    icon: (size) => pieceIcon(context, piece, size),
  };
}

/** The named pieces of one family (weapons or armour), split as the tabs show them. */
function namedSections(context: CompendiumContext, weapons: boolean): Section[] {
  const own = NAMED.filter((named) => {
    const kind = kindOf(named.kind);
    return kind > 0 && (weapons ? isWeapon(kind) : slotOf(kind) >= 2 && slotOf(kind) <= 6);
  });
  const entries = (pick: (named: Named) => boolean) => own.filter(pick).map((named) => namedEntry(context, named));
  return [
    { heading: weapons ? "The houses' weapons" : "The houses' pieces and capes", entries: entries((n) => !!n.faction) },
    {
      heading: weapons ? 'Atheric weapons' : 'Atheric armour',
      entries: entries((n) => !n.faction && n.rarity === 'atheric'),
    },
    {
      heading: weapons ? 'Named weapons' : 'Named armour and cloaks',
      entries: entries((n) => !n.faction && n.rarity !== 'atheric'),
    },
  ];
}

/** The Weapons tab's sections: each place's 18 kinds, then the named weapons. */
export function weaponSections(context: CompendiumContext): Section[] {
  const kinds = KINDS.map((unused, kind) => kind).filter(isWeapon);
  return [
    ...PLACES.map((place) => ({
      heading: place.heading,
      entries: kinds.map((kind) => placeEntry(context, place, kind)),
    })),
    ...namedSections(context, true),
  ];
}

/** The Armour tab's sections: each place's four pieces, then the named armour and cloaks. */
export function armourSections(context: CompendiumContext): Section[] {
  const kinds = ['head', 'torso', 'arms', 'legs'].map(kindOf);
  return [
    ...PLACES.map((place) => ({
      heading: place.heading,
      entries: kinds.map((kind) => placeEntry(context, place, kind)),
    })),
    ...namedSections(context, false),
  ];
}
