// The Compendium's Materials: every currency and material, its icon the inventory's glyph, its name, how much is held
// and where it comes from; one never held (the rules keep `material:<name>` once one is) stands dim.
import resources from '../../../../content/gear/resources.json' with { type: 'json' };
import type { GearState } from '../../network/gearMessages.ts';
import { RESOURCE_COUNT, STOCK_NAMES, resourceName, resourceWords } from '../../player/gear.ts';
import type { Glyph } from '../gearCards.ts';
import { glyphNode, svgNode } from '../gearNodes.ts';
import { shapesSvg } from '../npc/npcMarks.ts';
import { SHIP_MATERIALS } from '../shipGear.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** Each stock's glyph and where it comes from, in `stocks`' order (`asks.rs` dismantling, `clears.rs`, `breach.rs`). */
const STOCKS: readonly { readonly glyph: Exclude<Glyph, 'item'>; readonly rule: string; readonly from: string }[] = [
  {
    glyph: 'weapon-fragments',
    rule: 'weapon_fragments',
    from: 'Dismantling a weapon gives them; they buy weapon nodes.',
  },
  { glyph: 'armor-fragments', rule: 'armor_fragments', from: 'Dismantling armour gives them; they buy armour nodes.' },
  {
    glyph: 'weapon-essence',
    rule: 'weapon_essence',
    from:
      "Dismantling a fine weapon, the week's first Elite and Abyss clears, a Playlist's third clear each week, " +
      "the day's first waves beaten in Underbough's forest and the Breach's chests give it.",
  },
  {
    glyph: 'armor-essence',
    rule: 'armor_essence',
    from:
      "Dismantling fine armour, the week's first Elite and Abyss clears, a Playlist's third clear each week, " +
      "the day's first waves beaten in Underbough's forest and the Breach's chests give it.",
  },
  {
    glyph: 'fruit',
    rule: 'fruit',
    from: 'Grows as you play past level 20; eaten, it grows every piece you wear.',
  },
];

/** Where each of the ship's materials comes from, in `SHIP_MATERIALS`' order: the three common ones are also the
 *  most common draw of an island's trees, plants and rocks (`content/lifeskills/tables.json`). */
const SHIP_FROM = [
  'Felled from trees ashore and found at sea; dismantling a module gives some back.',
  'Reaped from plants ashore and found at sea; dismantling a module gives some back.',
  'Quarried from rock ashore and found at sea; dismantling a module gives some back.',
  'Found at sea; dismantling a module gives some back.',
];

/** One material as a thing held or not; `rule` is its name in the rules' `material:<name>` key. */
function material(
  gear: GearState | null,
  key: string,
  rule: string,
  name: string,
  held: number,
  source: string,
  icon: Entry['icon'],
): Entry {
  const kept = gear?.collected ?? [];
  const found = held > 0 || kept.includes(`material:${rule}`);
  return {
    id: `compendium-material-${key}`,
    name,
    rarity: 0,
    kind: 'Material',
    found,
    held,
    source,
    icon,
    record: `material:${rule}`,
  };
}

/** The Materials tab's sections: the currencies, the stocks, the islands' resources and the ship's materials. */
export function materialSections(context: CompendiumContext): Section[] {
  const { gear } = context;
  const glyph =
    (which: Exclude<Glyph, 'item'>, tint = 0) =>
    (size: number) =>
      glyphNode(which, size, 0, tint);
  return [
    {
      heading: 'Currencies',
      entries: [
        material(
          gear,
          'aurem',
          'aurem',
          'Aurem',
          gear?.aurem ?? 0,
          'Paid by kills, gathers, chests and searches, bounties, missions and every sale; spent at every counter.',
          glyph('aurem'),
        ),
        material(
          gear,
          'shapes',
          'shapes',
          'Shapes',
          gear?.shapes ?? 0,
          "Paid for the week's first Abyss Dungeon cleared; spent at Shape's stall.",
          (size) => svgNode('compendium shapes', shapesSvg(), size),
        ),
      ],
    },
    {
      heading: 'Fragments, Essence and Fruit',
      entries: STOCKS.map((stock, index) =>
        material(
          gear,
          stock.glyph,
          stock.rule,
          STOCK_NAMES[index] ?? '',
          gear?.stocks[index] ?? 0,
          stock.from,
          glyph(stock.glyph),
        ),
      ),
    },
    {
      heading: "The islands' resources",
      entries: Array.from({ length: RESOURCE_COUNT }, (unused, index) =>
        material(
          gear,
          `resource-${index}`,
          `resource:${resources.resources[index]?.id ?? ''}`,
          resourceName(index),
          gear?.resources[index] ?? 0,
          `${resourceWords(index)} Gathered with the life skills, most on its own island; chests and searches hold it too.`,
          glyph('resource', index),
        ),
      ),
    },
    {
      heading: "The ship's materials",
      entries: SHIP_MATERIALS.map(({ name, glyph: which }, index) =>
        material(
          gear,
          `ship-${index}`,
          `ship:${name.toLowerCase()}`,
          name,
          gear?.ship?.stocks[index] ?? 0,
          SHIP_FROM[index] ?? '',
          glyph(which),
        ),
      ),
    },
  ];
}
