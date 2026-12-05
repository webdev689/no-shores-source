// The Compendium's Cosmetics: the dyes, the horses' coats, the bardings and the fishing rod's skins, each found once
// kept, as the Appearance screen and the Mount slot wear them, with how each is had.
import { COSMETICS } from '../../forge/cosmetics.ts';
import type { GearState } from '../../network/gearMessages.ts';
import type { Node } from '../../ui/node.ts';
import { type AppearanceTile, cosmeticTiles, rodTiles } from '../appearance/appearanceModel.ts';
import { markOf } from '../appearance/appearancePage.ts';
import { svgNode } from '../gearNodes.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';
import { rodSkinSvg } from '../fishing/rodSkins.ts';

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

/** A horse's head in profile, 12 cells: 'a' its outline, 'l' its lit coat, 'b' its coat, 's' its shaded coat, 'm' its
 *  mane, 'e' its eye; a barding's plate over its brow and nose in 'p' and 'q'. */
const HEAD = [
  '.......a.a..',
  '......alal..',
  '.....allbba.',
  '....albbbbma',
  '...albebbbma',
  '..albbbbbbma',
  '.albbbbbbsma',
  'albbbbbbbsma',
  'albbbbbbssma',
  '.aaaabbbssma',
  '.....abssmma',
  '.....aaaaaa.',
];
const PLATE = new Set([
  '2,6',
  '3,6',
  '3,7',
  '4,5',
  '4,6',
  '4,7',
  '5,4',
  '5,5',
  '5,6',
  '6,3',
  '6,4',
  '6,5',
  '7,2',
  '7,3',
]);

/** A horse's head filled in a coat's four tones (dark to light), plated where it wears a barding. */
function headSvg(tones: readonly string[], plated: boolean): string {
  const [mane, shade, coat, lit] = [tones[0], tones[1], tones[2], tones[3]];
  const paint: Readonly<Record<string, string | undefined>> = {
    a: '#0b0c0f',
    l: lit,
    b: coat,
    s: shade,
    m: mane,
    e: '#0b0c0f',
  };
  const rects = HEAD.flatMap((row, y) =>
    [...row].flatMap((letter, x) => {
      const plate = plated && letter !== '.' && letter !== 'a' && PLATE.has(`${y},${x}`);
      const fill = plate ? ((y + x) % 3 === 0 ? '#e4ebf2' : '#8d97a3') : paint[letter];
      return fill ? [`<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`] : [];
    }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

/** A coat's or a barding's tile: a horse's head filled in the coat's colours (a bay's for a barding), plated for a
 *  barding, at the most whole size its box holds. */
function headNode(id: string, size: number, plated: boolean): Node {
  const look = COSMETICS.find((each) => each.id === id)?.look ?? [];
  const tones = look.length === 4 && look.every((tone) => tone.startsWith('#')) ? look : BAY;
  const side = Math.max(12, Math.floor(size / 12) * 12);
  const key = `compendium head ${plated ? 'plated' : id}`;
  const svg = HEADS.get(key) ?? headSvg(tones, plated);
  HEADS.set(key, svg);
  return svgNode(key, svg, side);
}

/** Each head as first drawn. */
const HEADS = new Map<string, string>();

/** The Cosmetics tab's sections. */
export function cosmeticSections(context: CompendiumContext): Section[] {
  const rows = ROWS.map(({ kind, heading, label }) => ({
    heading,
    tiles: cosmeticTiles(context.gear ?? NONE, kind, label),
  }));
  const rods = { heading: 'Rod skins', tiles: rodTiles(context.gear ?? NONE, 'Rod Skin') };
  return [...rows, rods].map(({ heading, tiles }) => ({
    heading,
    entries: tiles.map((tile: AppearanceTile): Entry => ({
      id: `compendium-${tile.kind}-${tile.id}`,
      name: tile.name,
      rarity: tile.rarity,
      kind: tile.label,
      found: tile.kept,
      words: tile.words,
      source: tile.how,
      icon: (size): Node => {
        if (tile.kind === 'coat') return headNode(tile.id, size, false);
        if (tile.kind === 'rod') return svgNode(`rod ${tile.number} ${size}`, rodSkinSvg(tile.number), size);
        const mark = markOf(context, tile);
        // Without the forge a barding has no picture yet: a plated head stands for it.
        return mark && (mark.picture || tile.kind === 'dye')
          ? { ...mark, width: size, height: size }
          : headNode(tile.id, size, tile.kind === 'barding' && tile.id !== 'bare');
      },
    })),
  }));
}
