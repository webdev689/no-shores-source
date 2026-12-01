// The furniture a player holds to decorate with and the unique pieces they have found, as the gear message carries
// them (crates/protocol gear_state_wire): what the Cabinetmaker's screen and the Compendium read.
import type { Gear } from '../../../generated/messages/ts/overlook/wire/gear.ts';
import catalogue from '../../../content/decor/catalogue.json' with { type: 'json' };
import unique from '../../../content/decor/unique.json' with { type: 'json' };

/** The Cabinetmaker's ask: one of the catalogue's ordinary pieces bought, by its place in it in `item`. */
export const FURNITURE_ASKS = { buyFurniture: 103 } as const;

/** The ordinary pieces held, by catalogue id with how many (none held, none listed), and the unique pieces found, by
 *  id in their list's order. */
export interface FurnitureState {
  readonly furniture?: Readonly<Record<string, number>>;
  readonly uniques?: readonly string[];
}

/** The furniture a gear message holds. */
export function furnitureOf(gear: Gear): FurnitureState {
  const held = Array.from(gear.furnitureArray() ?? []);
  const counted = catalogue.pieces.flatMap((piece, place) => ((held[place] ?? 0) > 0 ? [[piece.id, held[place]]] : []));
  const uniques = Array.from(gear.uniquesArray() ?? []).flatMap((place) => unique.pieces[place]?.id ?? []);
  return { furniture: Object.fromEntries(counted) as Record<string, number>, uniques };
}
