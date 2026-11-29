// The Compendium's Cosmetics: the dyes, the horses' coats and the bardings, each found once kept, as the Appearance
// screen and the Mount slot wear them, with how each is had.
import { COSMETICS } from '../../forge/cosmetics.ts';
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

/** A bay's coat, which the catalogue leaves to the horse's own colours. */
const BAY = ['#2a170b', '#5a3418', '#8a5530', '#c08a5c'];

/** A coat's tile: the horse's glyph over a strip of the coat's colours, dark to light, so each coat reads apart.
 *  shortcut: not the horse drawn in its coat; draw it as the Mount slot does once wanted. */
function coatNode(id: string, size: number): Node {
  const look = COSMETICS.find((each) => each.id === id)?.look ?? [];
  const tones = look.length > 0 ? look : BAY;
  return {
    width: size,
    height: size,
    direction: 'column',
    alignX: 'center',
    gap: 2,
    children: [
      glyphNode('horse', Math.round(size * 0.75)),
      {
        width: Math.round(size * 0.8),
        height: 6,
        children: tones.map((tone) => ({ width: 'grow', height: 6, fill: tone })),
      },
    ],
  };
}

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
      icon: (size): Node => {
        if (tile.kind === 'coat') return coatNode(tile.id, size);
        const mark = markOf(context, tile);
        // Without the forge a barding has no picture yet: the horse's glyph stands for it, as for a coat.
        return mark && (mark.picture || tile.kind === 'dye')
          ? { ...mark, width: size, height: size }
          : glyphNode('horse', size);
      },
    })),
  }));
}
