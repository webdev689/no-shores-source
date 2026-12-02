// The rod's skins the Angler sells (content/fishing/angler.json), each worn as a dye is: their names and words, and
// their little pictures on the Appearance screen, at her counter and in the Compendium, in each skin's colours. 0 is
// the plain rod. The forge's layers of each are forge/rodLayers.ts's.
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };

/** A skin as the file holds it: its id, name, rarity and words, and the colours of its cane, grip, fittings and
 *  float. */
export interface RodSkin {
  readonly id: string;
  readonly name: string;
  readonly rarity: string;
  readonly words: string;
  readonly cane: string;
  readonly grip: string;
  readonly fittings: string;
  readonly float: string;
}

/** The plain rod, as lifetools.py colours it: pale cane, dark cord, iron, and a red and white float. */
export const PLAIN_ROD: RodSkin = {
  id: 'plain',
  name: 'Fishing Rod',
  rarity: 'normal',
  words: 'The rod the Angler gives. Pale cane and a corded grip.',
  cane: '#9c7a45',
  grip: '#2e1d12',
  fittings: '#3c3c3e',
  float: '#c8352b',
};

/** Every skin by its number: the plain rod, then the file's in its order. */
export const ROD_SKINS: readonly RodSkin[] = [PLAIN_ROD, ...(angler.skins as readonly RodSkin[])];

/** A skin by its number; the plain rod for 0 or one the file does not hold. */
export const rodSkinOf = (number: number | undefined): RodSkin => ROD_SKINS[number ?? 0] ?? PLAIN_ROD;

/** The rod laid corner to corner in 16 cells: 'f' its float hanging from the tip, 'c' its cane, 'r' its fittings (the
 *  spool and the tip's ring), 'g' its grip, 'l' the line. */
const ROD_CELLS = [
  '..............rr',
  '.............cr.',
  '............cl..',
  '...........c.l..',
  '..........c..l..',
  '.........c...l..',
  '........c....l..',
  '.......c.....ff.',
  '......c......ff.',
  '.....c..........',
  '....rr..........',
  '...rrr..........',
  '..gg............',
  '.ggg............',
  'ggg.............',
  'gg..............',
];

/** A skin's picture: the rod in its colours, its line pale, on no ground. */
export function rodSkinSvg(number: number): string {
  const skin = rodSkinOf(number);
  const paint: Readonly<Record<string, string>> = {
    c: skin.cane,
    g: skin.grip,
    r: skin.fittings,
    f: skin.float,
    l: '#d8d4c8',
  };
  const rects = ROD_CELLS.flatMap((row, y) =>
    [...row].flatMap((letter, x) => {
      const fill = paint[letter];
      return fill ? [`<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`] : [];
    }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}
