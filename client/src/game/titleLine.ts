// A worn title as Destiny 2 shows one under a name: the title's name in capitals, spaced wide, in its seal's accent.
// None worn shows nothing.
import { titleInk, titleOf } from '../plus/titles.ts';
import type { Node, Text } from '../ui/node.ts';
import { words } from './gearNodes.ts';

/** The title worn, by its number (the gear's) or id (the accounts' and the plates'), as a line `size` big; none for
 *  none, or for one the catalogue no longer holds. */
export function titleLine(which: number | string | null | undefined, size = 1, more: Partial<Text> = {}): Node | null {
  const title = titleOf(which);
  return title ? words(title.title.toUpperCase(), size, titleInk(title), { tracking: 2, ...more }) : null;
}

/** The title worn as Destiny 2 holds one under a name or a figure: a band of its seal's ground, edged in its accent,
 *  its name in pale capitals spaced wide; none for none. */
export function titleBand(which: number | string | null | undefined, size = 1): Node | null {
  const title = titleOf(which);
  if (!title) return null;
  return {
    width: 'fit',
    padding: [3, 12],
    fill: title.art.ground[0] ?? '#000000',
    outline: { width: 1, colour: titleInk(title) },
    children: [words(title.title.toUpperCase(), size, '#f2efe6', { tracking: 3, edge: 'shadow' })],
  };
}
