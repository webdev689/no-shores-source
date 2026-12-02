// The phone's top buttons' and the drink's pictures, drawn pixel by pixel as the Arts' and the gear's glyphs are: the
// menu a stack of brass plates, the map a folded chart with its path and cross, the chat a speech bubble, the horse a
// head in profile, the ship a hull under sail, the way down from the saddle the horse over a step, and the drink a
// flask of red. Each is an SVG of whole pixels, 16 by 16, crisp at any whole multiple, in the interface's brass and
// parchment over the disc's dark glass.

import { OUTLINE } from '../combat/dropPictures.ts';
import { pixelSvg } from './appearance/appearanceMarks.ts';
import type { Picture } from '../ui/node.ts';

/** The marks' colours by letter: the outline, brass's shade, body and light, parchment's shade and body, glass and the
 *  drink's red. */
const COLOURS = [OUTLINE, '#7a5420', '#c08a3e', '#f3cf86', '#a08a62', '#e8dcbc', '#cfe3e8', '#c0392b'];

/** Each mark's rows, 16 by 16; a dot is none. */
export const PHONE_MARKS = {
  menu: [
    '................',
    '................',
    '...aaaaaaaaaa...',
    '...adddddddda...',
    '...aaaaaaaaaa...',
    '................',
    '................',
    '...aaaaaaaaaa...',
    '...adddddddda...',
    '...aaaaaaaaaa...',
    '................',
    '................',
    '...aaaaaaaaaa...',
    '...adddddddda...',
    '...aaaaaaaaaa...',
    '................',
  ],
  map: [
    '................',
    '.aaaaaaaaaaaaaa.',
    '.affffeffffeffa.',
    '.afbffeffffeffa.',
    '.affbfefffhefha.',
    '.afffbeffffehfa.',
    '.affffbbffhefha.',
    '.affffefbbfeffa.',
    '.affffeffffbffa.',
    '.affffeffffebfa.',
    '.affffeffffeffa.',
    '.affffeffffeffa.',
    '.aaaaaaaaaaaaaa.',
    '................',
    '................',
    '................',
  ],
  chat: [
    '................',
    '................',
    '..aaaaaaaaaaaa..',
    '.affffffffffffa.',
    '.afbbbbbbbbbbfa.',
    '.affffffffffffa.',
    '.afbbbbbbbffffa.',
    '.affffffffffffa.',
    '.afbbbbbffffffa.',
    '.affffffffffffa.',
    '..aaafaaaaaaaa..',
    '....afa.........',
    '....aa..........',
    '...a............',
    '................',
    '................',
  ],
  horse: [
    '................',
    '.......a.a......',
    '......acaca.....',
    '.....acccccaa...',
    '....accaccccbaa.',
    '...acccccccccbba',
    '..acccccccaccbba',
    '.acccccaa.accbba',
    '.adcaaa...accbba',
    '..aa......accbba',
    '..........accbba',
    '.........acccbba',
    '.........aaaaaaa',
    '................',
    '................',
    '................',
  ],
  down: [
    '.......a.a......',
    '......acaca.....',
    '.....acccccaa...',
    '....accaccccbaa.',
    '...acccccccccbba',
    '..acccccccaccbba',
    '.acccccaa.accbba',
    '..aaaa....aaaaaa',
    '................',
    '......aaaa......',
    '......adda......',
    '......adda......',
    '....aaaddaaa....',
    '.....adddda.....',
    '......adda......',
    '.......aa.......',
  ],
  ship: [
    '.......a........',
    '.......aa.......',
    '.......afa......',
    '.......affa.....',
    '.......afffa....',
    '.......affffa...',
    '.......afffffa..',
    '.......affffffa.',
    '.......aaaaaaaa.',
    '.......a........',
    'aaaaaaaaaaaaaaaa',
    '.acccccccccccca.',
    '..adddddddddda..',
    '...acccccccca...',
    '....aaaaaaaa....',
    '................',
  ],
  drink: [
    '................',
    '.....aaaaaa.....',
    '.....abbbba.....',
    '.....aaaaaa.....',
    '......agga......',
    '......agga......',
    '....aaggggaa....',
    '...agggggggga...',
    '..agggggggggga..',
    '..ahhhhhhhhhha..',
    '..ahhhhhhhhhha..',
    '..ahhhhhhhhhha..',
    '..ahhhhhhhhhha..',
    '...ahhhhhhhha...',
    '....aaaaaaaa....',
    '................',
  ],
} as const;

/** The marks by name. */
export type PhoneMark = keyof typeof PHONE_MARKS;

/** Mark `name` as a picture, crisp at any whole size. */
export function phoneMark(name: PhoneMark): Picture {
  return { key: `phone mark ${name}`, source: { svg: pixelSvg(PHONE_MARKS[name], COLOURS) } };
}
