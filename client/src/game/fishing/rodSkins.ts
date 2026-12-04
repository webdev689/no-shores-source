// The rod's skins the Angler sells (content/fishing/angler.json), each worn as a dye is: their names and words, their
// little pictures on the Appearance screen, at her counter and in the Compendium, and the float's cap the page draws
// (`fishWorld.ts`), in each skin's colours. 0 is the plain rod. The rod in the hand is the forge's, in no skin yet.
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

/** The plain rod, which every player casts with: pale cane, dark cord, iron, and the float's crimson cap. */
export const PLAIN_ROD: RodSkin = {
  id: 'plain',
  name: 'Plain Rod',
  rarity: 'normal',
  words: 'Pale cane and a corded grip.',
  cane: '#9c7a45',
  grip: '#2e1d12',
  fittings: '#3c3c3e',
  float: '#e0574a',
};

/** How the plain rod is had. */
export const PLAIN_HAD = 'Every player casts with it.';

/** Every skin by its number: the plain rod, then the file's in its order. */
export const ROD_SKINS: readonly RodSkin[] = [PLAIN_ROD, ...(angler.skins as readonly RodSkin[])];

/** A skin by its number; the plain rod for 0 or one the file does not hold. */
export const rodSkinOf = (number: number | undefined): RodSkin => ROD_SKINS[number ?? 0] ?? PLAIN_ROD;

/** A skin's float's cap as the world's marks colour it, red, green, blue and alpha from 0 to 1. */
export function floatCap(number: number): readonly [number, number, number, number] {
  const hex = rodSkinOf(number).float;
  const channel = (from: number) => parseInt(hex.slice(from, from + 2), 16) / 255;
  return [channel(1), channel(3), channel(5), 1];
}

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
