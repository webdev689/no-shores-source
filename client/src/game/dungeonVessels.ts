// A dungeon's pots, urns and barrels as they stand (crates/room/src/dungeon_pots.rs): each turned on a lathe of rings
// within its box, a pot and an urn in fired clay with a lip at its neck, a barrel in the climate's timber bellied
// between two iron hoops. Each is drawn the same each time from its number, turned a little its own way.
import type { MeshBuilder } from '../models/model.ts';
import type { Box } from './dungeonLayout.ts';
import { COLOUR, face, IRON } from './dungeonMesh.ts';

type Point = readonly [number, number, number];
type Picture = readonly [number, number];

/** How many sides a vessel turns on. */
const SIDES = 10;
/** A pot's and an urn's outline, from its foot to its lip: each its height's share and its radius's; a barrel's. */
const POT = [
  [0, 0.55],
  [0.12, 0.85],
  [0.45, 1],
  [0.75, 0.82],
  [0.88, 0.45],
  [0.94, 0.5],
  [1, 0.58],
] as const;
const BARREL = [
  [0, 0.84],
  [0.25, 0.97],
  [0.5, 1],
  [0.75, 0.97],
  [1, 0.84],
] as const;
/** A barrel's hoops: their heights' shares, how thick they stand proud of its staves and how tall (m). */
const HOOPS = [0.18, 0.82] as const;
const HOOP_PROUD_M = 0.012;
const HOOP_TALL_M = 0.05;
/** The fired clay a pot is drawn in, a plain colour lit as a surface (`DUNGEON_LAYERS.clay`). */
export const CLAY: Picture = [COLOUR.clay, 0];

/** A lathe's rings between `outline`'s heights and radii round `middle`, its first side at `turn`, closed on top. */
function lathe(
  mesh: MeshBuilder,
  picture: Picture,
  [middle, bottom, tall, radius]: readonly [readonly [number, number], number, number, number],
  outline: readonly (readonly [number, number])[],
  turn: number,
): void {
  const point = (side: number, [share, wide]: readonly [number, number]): Point => {
    const angle = turn + (side / SIDES) * Math.PI * 2;
    const reach = radius * wide;
    return [middle[0] + Math.cos(angle) * reach, middle[1] + Math.sin(angle) * reach, bottom + tall * share];
  };
  for (let ring = 1; ring < outline.length; ring += 1) {
    const [below, above] = [outline[ring - 1]!, outline[ring]!];
    for (let side = 0; side < SIDES; side += 1) {
      const angle = turn + ((side + 0.5) / SIDES) * Math.PI * 2;
      const normal: Point = [Math.cos(angle), Math.sin(angle), 0];
      face(
        mesh,
        picture,
        [point(side, below), point(side + 1, below), point(side + 1, above), point(side, above)],
        normal,
        bottom + tall,
      );
    }
  }
  const lip = outline[outline.length - 1]!;
  for (let side = 0; side < SIDES; side += 2) {
    const top = [
      point(side, lip),
      point(side + 1, lip),
      point(side + 2, lip),
      [middle[0], middle[1], bottom + tall * lip[0]] as Point,
    ];
    face(mesh, picture, top, [0, 0, 1], bottom + tall);
  }
}

/** A pot or an urn standing in its box, in clay (`picture`, a dungeon's own colour unless given). */
export function standingPot(mesh: MeshBuilder, solid: Box, index: number, picture: Picture = CLAY): void {
  const [minX, minY, maxX, maxY, bottom, top] = solid;
  const middle = [(minX + maxX) / 2, (minY + maxY) / 2] as const;
  lathe(mesh, picture, [middle, bottom, top - bottom, (maxX - minX) / 2], POT, index * 0.7);
}

/** A barrel standing in its box: its staves in `wood`, its two iron hoops. */
export function standingBarrel(mesh: MeshBuilder, solid: Box, index: number, wood: Picture): void {
  const [minX, minY, maxX, maxY, bottom, top] = solid;
  const middle = [(minX + maxX) / 2, (minY + maxY) / 2] as const;
  const [radius, tall] = [(maxX - minX) / 2, top - bottom];
  lathe(mesh, wood, [middle, bottom, tall, radius], BARREL, index * 0.7);
  for (const share of HOOPS) {
    const wide = 0.84 + (1 - 0.84) * Math.sin(share * Math.PI);
    const band = HOOP_TALL_M / tall;
    const hoop = [
      [share - band / 2, wide + HOOP_PROUD_M / radius],
      [share + band / 2, wide + HOOP_PROUD_M / radius],
    ] as const;
    lathe(mesh, IRON, [middle, bottom, tall, radius], hoop, index * 0.7);
  }
}
