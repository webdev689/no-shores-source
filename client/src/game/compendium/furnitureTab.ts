// The Compendium's Furniture, after Destiny 2's Collections: every piece by where it comes from, each unique piece's
// source first in its list's order (`content/decor/unique.json`), then the catalogue's ordinary pieces, sold by the
// Cabinetmaker. A unique piece stands dark until found (the gear's `uniques`); an ordinary piece can always be bought,
// so it is never locked and always stands lit, with how many are held. A tile shows the piece's initials, as the
// Cabinetmaker's screen marks it, the Compendium drawing no model; lengthened where two pieces' would read the same.
import unique from '../../../../content/decor/unique.json' with { type: 'json' };
import { RARITIES } from '../../player/gear.ts';
import { words } from '../gearNodes.ts';
import { CATALOGUE, type CataloguePiece, UNIQUE } from '../decor/catalogue.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** Where an ordinary piece comes from, its section's heading and its card's line. */
export const CABINETMAKER = 'Hollis Thorne, the Cabinetmaker';
/** A unique piece's rarity, and an ordinary piece's by how fine it is (plain, fine, grand). */
const UNIQUE_RARITY = 3;
const RANK_RARITY = [0, 1, 2] as const;

/** The words an initial leaves out. */
const SMALL = new Set(['of', 'the', 'a', 'and', 'on']);

/** Each piece's mark, by id, three letters at most: its words' initials, or where an earlier piece has those, its
 *  first word's or its last word's next letters added, whichever is free first. */
export const MARKS: ReadonlyMap<string, string> = (() => {
  const taken = new Map<string, string>();
  for (const piece of [...CATALOGUE, ...UNIQUE]) {
    const said = piece.name.split(/[\s-]+/).filter((word) => !SMALL.has(word.toLowerCase()));
    const [first = '', ...rest] = said;
    const initials = said.map((word) => word.charAt(0)).join('');
    const last = rest.at(-1) ?? '';
    const tried = [
      initials,
      first.slice(0, 2) + rest.map((word) => word.charAt(0)).join(''),
      initials + last.charAt(1),
      first.slice(0, 3),
      initials.charAt(0) + last.slice(0, 2),
    ].map((mark) => mark.slice(0, 3).toUpperCase());
    const used = [...taken.values()];
    taken.set(piece.id, tried.find((mark) => !used.includes(mark)) ?? tried[0] ?? '');
  }
  return taken;
})();

/** The Furniture tab's sections. */
export function furnitureSections(context: Pick<CompendiumContext, 'gear'>): Section[] {
  const found = new Set(context.gear?.uniques ?? []);
  const held = context.gear?.furniture ?? {};
  const entry = (piece: CataloguePiece, rarity: number, more: Partial<Entry>): Entry => ({
    id: `compendium-furniture-${piece.id}`,
    name: piece.name,
    rarity,
    kind: rarity === UNIQUE_RARITY ? 'Unique Furniture' : 'Furniture',
    found: true,
    source: piece.source ?? CABINETMAKER,
    icon: (size) => ({
      width: size,
      height: size,
      alignX: 'center',
      alignY: 'center',
      children: [mark(piece, rarity)],
    }),
    ...more,
  });
  const mark = (piece: CataloguePiece, rarity: number) =>
    words(MARKS.get(piece.id) ?? '', 2, RARITIES[rarity]?.lit ?? RARITIES[0].lit);
  const sources = Object.values(unique.sources);
  const uniques = sources.map((heading) => ({
    heading,
    beside: true,
    entries: UNIQUE.filter((piece) => piece.source === heading).map((piece) =>
      entry(piece, UNIQUE_RARITY, { found: found.has(piece.id) }),
    ),
  }));
  const ordinary = CATALOGUE.map((piece) => entry(piece, RANK_RARITY[piece.rank] ?? 0, { held: held[piece.id] ?? 0 }));
  return [...uniques, { heading: CABINETMAKER, entries: ordinary }];
}
