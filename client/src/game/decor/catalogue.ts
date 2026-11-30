import catalogue from '../../../../content/decor/catalogue.json' with { type: 'json' };

/**
 * What a home, a ship's cabin and an outpost may be decorated with (`content/decor/catalogue.json`): No Shores' own
 * modules and the forged furniture its interiors are furnished with, each by an id of its own, its name, how fine a
 * find it is (`rank`, 0 plain to 2 grand), and its size at size 1: across, deep and high, metres. A piece that hangs
 * stands against a wall at any height; every other stands on the floor.
 */

/** A piece in the catalogue: drawn from a module, or from a forged model by its table's id. */
export interface CataloguePiece {
  readonly id: string;
  readonly name: string;
  readonly rank: number;
  readonly size: readonly [number, number, number];
  readonly module?: string;
  readonly forged?: number;
  readonly hangs?: boolean;
}

/** Every piece, in the catalogue's order. */
export const CATALOGUE: readonly CataloguePiece[] = catalogue.pieces as unknown as readonly CataloguePiece[];
/** What a piece costs: Aurem a metre of its reach at its size, never under the least nor over the most. */
export const DECOR_AUREM: { readonly perMetre: number; readonly least: number; readonly most: number } =
  catalogue.aurem;
/** The finest rank a piece may be. */
export const RANK_MOST = 2;

const BY_ID = new Map(CATALOGUE.map((piece) => [piece.id, piece]));

/** A piece by its id. */
export const cataloguePiece = (id: string): CataloguePiece | undefined => BY_ID.get(id);

/** How far a piece reaches from its middle at size 1, turned any way: half its footprint's diagonal. */
export const reachOf = (piece: Pick<CataloguePiece, 'size'>): number => Math.hypot(piece.size[0], piece.size[1]) / 2;
