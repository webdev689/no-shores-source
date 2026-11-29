// The Compendium's Cosmetics: the dyes, the horses' coats and the bardings, each found once kept, as the Appearance
// screen and the Mount slot wear them, with how each is had.
import type { GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import { type AppearanceTile, cosmeticTiles } from '../appearance/appearanceModel.ts';
import { markOf } from '../appearance/appearancePage.ts';
import { glyphNode } from '../gearNodes.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** The rows, their headings and their cards' kinds. */
const ROWS = [
  { kind: 'dye', heading: 'Dyes', label: 'Armour Dye' },
  { kind: 'coat', heading: "Horses' coats", label: "Horse's Coat" },
  { kind: 'barding', heading: 'Bardings', label: 'Barding' },
] as const;

/** An empty gear's word, for a Compendium shown before any room spoke. */
const NONE = { cosmetics: [] } as unknown as GearState;

/** The Cosmetics tab's sections. */
export function cosmeticSections(context: CompendiumContext): Section[] {
  return ROWS.map(({ kind, heading, label }) => ({
    heading,
    entries: cosmeticTiles(context.gear ?? NONE, kind, label).map((tile: AppearanceTile): Entry => ({
      id: `compendium-${tile.kind}-${tile.id}`,
      name: tile.name,
      rarity: tile.rarity,
      kind: tile.label,
      found: tile.kept,
      words: tile.words,
      source: tile.how,
      // shortcut: a coat shows the horse's glyph, not the horse in its coat; draw it as the Mount slot does once
      // wanted.
      icon: (size): Node =>
        tile.kind === 'coat' ? glyphNode('horse', size) : { ...markOf(context, tile), width: size, height: size },
    })),
  }));
}
