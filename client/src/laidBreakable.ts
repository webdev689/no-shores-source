// A patrol's breakable as its layout lists it, in a file of its own: the rooms read it through the world's data
// (worldData.ts), and a layout's breakables are the same (layouts.ts), without the rooms importing the layouts.

/** A patrol's breakable as its layout lists it (crates/layout/src/breakables.rs): what it is (1 a wooden prop, 2 a pot
 *  or an urn, 3 a barrel), its box (min x, min y, max x, max y, bottom, top), its number among the layout's props for a
 *  prop, and the boxes of it a body meets, each west, north, east, south, top and bottom. */
export interface LaidBreakable {
  readonly kind: number;
  readonly at: readonly [number, number, number, number, number, number];
  readonly prop?: number;
  readonly boxes: readonly (readonly [number, number, number, number, number, number])[];
}
