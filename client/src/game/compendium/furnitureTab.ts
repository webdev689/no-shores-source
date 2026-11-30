// The Compendium's Furniture, after Destiny 2's Collections: every piece by where it comes from, each unique piece's
// source first in its list's order (`content/decor/unique.json`), then the catalogue's ordinary pieces, sold by the
// Cabinetmaker. A unique piece stands dark until found (the gear's `uniques`); an ordinary piece can always be bought,
// so it is never locked and always stands lit, with how many are held. A tile shows the piece's own model, pictured
// as the Cabinetmaker's screen pictures it (`piecePicture.ts`); a locked one's stands dark, as every locked entry's.
import unique from '../../../../content/decor/unique.json' with { type: 'json' };
import { CATALOGUE, type CataloguePiece, UNIQUE } from '../decor/catalogue.ts';
import { pieceNode } from '../decor/piecePicture.ts';
import type { CompendiumContext, Entry, Section } from './collection.ts';

/** Where an ordinary piece comes from, its section's heading and its card's line. */
export const CABINETMAKER = 'Hollis Thorne, the Cabinetmaker';
/** A unique piece's rarity, and an ordinary piece's by how fine it is (plain, fine, grand). */
const UNIQUE_RARITY = 3;
const RANK_RARITY = [0, 1, 2] as const;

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
    icon: (size) => pieceNode(piece.id, size),
    ...more,
  });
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
