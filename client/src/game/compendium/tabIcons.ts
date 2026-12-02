// The Compendium's tab icons, Destiny's way of sorting by icon: each tab's thing drawn small over its name, 12 cells
// shown at twice their size. The Titles a seal's shield, the Lore a bound book, the Emblems a hanging banner, the
// Atherics a cut crystal in their rarity's blue, the Cosmetics a dye pot, the Furniture a chair; the Weapons, Armour,
// Ship and Materials take the glyphs their tiles already draw.
import { glyphSvg } from '../gearGlyphs.ts';
import { kindSvg } from './kindGlyphs.ts';

/** Rows of letters, each a colour of the palette in turn ('a' the first), '.' none. */
const MAPS: Readonly<Record<string, readonly string[]>> = {
  titles: [
    '.aaaaaaaaaa.',
    'abbbbbbbbbca',
    'abdddddddeca',
    'abddeeeedeca',
    'abdeddddeeca',
    'abddeeeedeca',
    'abdddeedddca',
    '.abdddddddca',
    '.abddddddca.',
    '..abddddca..',
    '...abccca...',
    '....aaaa....',
  ],
  lore: [
    '.aaaaaaaaa..',
    'abbbbbbbbba.',
    'abcccccccbda',
    'abceeeeecbda',
    'abcccccccbda',
    'abceeeecccda',
    'abcccccccbda',
    'abcccccccbda',
    'abbbbbbbbbda',
    'aedddddddda.',
    'aeffffffffa.',
    '.aaaaaaaaa..',
  ],
  emblems: [
    'aaaaaaaaaaaa',
    'aeeeeeeeeeea',
    '.abbbbbbbba.',
    '.abccccccba.',
    '.abcddddcba.',
    '.abcdeedcba.',
    '.abcddddcba.',
    '.abccccccba.',
    '.abccccccba.',
    '.abcca.ccba.',
    '.abca...cba.',
    '.aaa.....aa.',
  ],
  atherics: [
    '.....aa.....',
    '....abba....',
    '...abbcda...',
    '..abbccdda..',
    '.abccecddda.',
    'abcceeecddda',
    'abccceccddda',
    '.abccccddda.',
    '..abcccdda..',
    '...abcdda...',
    '....abda....',
    '.....aa.....',
  ],
  cosmetics: [
    '....aaaa....',
    '...abbbba...',
    '..aaaaaaaa..',
    '.affffffffa.',
    'abbbbbbbbbba',
    'abccccccccda',
    'abccccccccda',
    'abcccccccdda',
    'abcccccccdda',
    '.abccccddda.',
    '..abddddda..',
    '...aaaaaa...',
  ],
  fish: [
    '............',
    '............',
    '.....aaa....',
    '....abbba..a',
    '..aabbbbbaab',
    '.abebbbbbbbb',
    'abbbccccbbab',
    '.abcccccca.a',
    '..aaccccaa..',
    '....aaaa....',
    '............',
    '............',
  ],
  furniture: [
    '..aaaaaaa...',
    '..abbbbba...',
    '..abcccba...',
    '..abcccba...',
    '..abcccba...',
    '..abbbbbaaa.',
    '..abbbbbbbba',
    '..aaaaaaaaaa',
    '..ac.....ca.',
    '..ac.....ca.',
    '..ac.....ca.',
    '..aa.....aa.',
  ],
};
const PALETTES: Readonly<Record<string, readonly string[]>> = {
  titles: ['#0b0c0f', '#fbe3a0', '#a8741f', '#1d3557', '#e0b050'],
  lore: ['#0b0c0f', '#8a5a32', '#e9e4d9', '#5a3a1e', '#8d97a3', '#c9c2b0'],
  emblems: ['#0b0c0f', '#7a2a2a', '#c04a3a', '#d86a5a', '#e0b050', '#8a5a32'],
  atherics: ['#0b0c0f', '#b8f2fb', '#4fd8f0', '#1f7486', '#f2fdff'],
  cosmetics: ['#0b0c0f', '#8d97a3', '#4f7fb8', '#2f5a8a', '#e9e4d9', '#6a5fc0'],
  furniture: ['#0b0c0f', '#b07a44', '#7a4e26'],
  fish: ['#0b0c0f', '#5a8aa8', '#d8e8ee', '#2e4a5a', '#f2fdff'],
};

/** Rows of letters as an SVG picture, each cell a square. */
function mapSvg(rows: readonly string[], colours: readonly string[]): string {
  const rects = rows.flatMap((row, y) =>
    [...row].flatMap((letter, x) => {
      const fill = colours[letter.charCodeAt(0) - 'a'.charCodeAt(0)];
      return letter === '.' || !fill ? [] : [`<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`];
    }),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 ${rows.length}" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

/** A tab's icon as an SVG picture, by the tab's name. */
export function tabIconSvg(tab: string): string {
  const known = ICONS.get(tab) ?? drawn(tab);
  ICONS.set(tab, known);
  return known;
}

/** Each tab's icon as first drawn. */
const ICONS = new Map<string, string>();

function drawn(tab: string): string {
  const map = MAPS[tab];
  if (map) return mapSvg(map, PALETTES[tab] ?? []);
  if (tab === 'weapons') return kindSvg(2) ?? '';
  if (tab === 'armour') return kindSvg(13) ?? '';
  if (tab === 'ship') return glyphSvg('hull');
  return glyphSvg('weapon-fragments');
}
