// The keys the game draws for typing by touch or by the pad, where no keyboard is at hand ("The Interface Uses No
// HTML, Now or Later"): they open over the view when a field is taken by a touch or the pad, type into it as a
// keyboard's keys would, and go once the field loses the focus, a keyboard's key is pressed, B is, or Done is.
import { erased, type FieldState, typed } from './field.ts';
import { ARROWS } from './focus.ts';
import type { Child, Node } from './node.ts';
import type { Box } from './quads.ts';

/** The id every key is laid under, its name after it. */
export const SCREEN_KEY = 'screen-key:';

/** The keys, row by row; a letter is a capital while Shift is on. */
const ROWS: readonly (readonly string[])[] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '-'],
  ['shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '.', 'back'],
  ['@', '_', '!', '?', 'space', '#', '&', 'done'],
];

/** The keys' window's padding and the room between keys, CSS pixels; a key's height, a phone's a thumb's least. */
const PADDING = 8;
const GAP = 4;
const KEY_TALL = 34;
/** The least a named key (Shift, Back) stands across beside its row's letters, CSS px: its word's room. */
const NAMED_LEAST = 40;

/** How tall the keys' window stands where a press is `thumbs` CSS px at the least (none off a phone): what a band over
 *  it keeps clear (the phone's chat). */
export const screenKeysTall = (thumbs: number): number =>
  ROWS.length * Math.max(KEY_TALL, thumbs) + (ROWS.length - 1) * GAP + 2 * PADDING;

/** No insets: off a phone. */
const NO_SAFE = { top: 0, right: 0, bottom: 0, left: 0 } as const;

/** What a key that is not a character says, on it and to a screen reader. */
const NAMES: Readonly<Record<string, string>> = { shift: 'Shift', back: 'Back', space: 'Space', done: 'Done' };

/** The keys open: the field they type into, whether Shift is on, and where the pad's cross stands on them. */
export interface ScreenKeys {
  readonly field: string;
  readonly shift: boolean;
  readonly row: number;
  readonly column: number;
}

/** The keys opened for `field`, the pad's cross on the first letter. */
export const keysFor = (field: string): ScreenKeys => ({ field, shift: false, row: 1, column: 0 });

/** The name of the key the pad's cross stands on. */
export const keyAt = (keys: ScreenKeys): string => ROWS[keys.row]?.[keys.column] ?? 'done';

/** What a key's press says to a screen reader. */
export const keyLabel = (key: string, shift: boolean): string => NAMES[key] ?? (shift ? key.toUpperCase() : key);

/** The pad's cross moved a key across or a row down, held at the edges; a row's last key stands under a longer
 *  row's end. */
export function movedOn(keys: ScreenKeys, across: number, down: number): ScreenKeys {
  const row = Math.max(0, Math.min(ROWS.length - 1, keys.row + down));
  const width = ROWS[row]?.length ?? 1;
  const column = Math.max(0, Math.min(width - 1, keys.column + across));
  return { ...keys, row, column };
}

/** What pressing `key` does: the field's words after it, the keys after it (null once they go), and whether it
 *  was Enter's. */
export function pressed(
  keys: ScreenKeys,
  key: string,
  state: FieldState,
  most: number,
): { readonly state: FieldState; readonly keys: ScreenKeys | null; readonly submit: boolean } {
  if (key === 'shift') return { state, keys: { ...keys, shift: !keys.shift }, submit: false };
  if (key === 'back') return { state: erased(state, -1), keys, submit: false };
  if (key === 'done') return { state, keys: null, submit: true };
  const character = key === 'space' ? ' ' : keys.shift ? key.toUpperCase() : key;
  // Shift is for one letter, as a phone's is.
  return { state: typed(state, character, most), keys: { ...keys, shift: false }, submit: false };
}

/** The keys laid over the view `view` (CSS pixels) inside its safe area (`safe`, a phone's insets): at its foot, or
 *  its head where they would cover the field `over`, so the field stays in sight; the key the pad's cross stands on lit
 *  while the pad drives them. On a phone (`thumbs`, a press's least) each key a thumb's height, its row fitting the
 *  safe area's width, the keys narrower where they must be. */
export function screenKeysNode(
  keys: ScreenKeys,
  view: Box,
  over: Box | null,
  padDriven: boolean,
  safe: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number } = NO_SAFE,
  thumbs = 0,
): Node {
  const tall = screenKeysTall(thumbs);
  // A phone's stay at the foot unless they would cover the field; a computer's go up for a field low on the view.
  const low =
    over !== null &&
    (thumbs > 0
      ? over.y + over.height > view.height - safe.bottom - tall - 8
      : over.y + over.height / 2 > view.height / 2);
  const width = Math.min(view.width - safe.left - safe.right - 16, 560);
  // A letter takes a tenth of a row, as the rows' letters stand in even columns; Space grows into what its row leaves,
  // and Shift and Back share what theirs does.
  const columns = Math.max(...ROWS.map((row) => row.length));
  const inner = width - 2 * PADDING - (columns - 1) * GAP;
  // And narrower still where Shift and Back would have no room for their words beside eight letters.
  const letter = Math.max(1, Math.min(Math.floor(inner / columns), Math.floor((inner - 2 * NAMED_LEAST) / 8)));
  const keyNode = (key: string, rowIndex: number, column: number): Child => {
    const named = NAMES[key];
    const lit = padDriven && rowIndex === keys.row && column === keys.column;
    return {
      id: `${SCREEN_KEY}${key}`,
      press: true,
      focusable: false,
      label: keyLabel(key, keys.shift),
      role: key === 'done' ? 'primary' : 'button',
      state: lit ? 'hover' : key === 'shift' && keys.shift ? 'active' : undefined,
      width: key === 'done' ? Math.min(64, 2 * letter) : named ? 'grow' : letter,
      height: Math.max(KEY_TALL, thumbs),
      // Narrower than a thumb where ten must share a phone's row; never shorter; a named key's word cut rather than
      // its row run past the view.
      narrow: true,
      ...(named && { clip: true, minWidth: Math.min(NAMED_LEAST, letter * 2) }),
      alignX: 'center',
      alignY: 'center',
      children: [
        {
          text: { words: named ?? (keys.shift ? key.toUpperCase() : key), size: named ? 1 : 2, wrap: false },
          through: true,
        },
      ],
    };
  };
  return {
    id: 'screen-keys',
    role: 'window',
    direction: 'column',
    gap: GAP,
    padding: PADDING,
    width,
    float: { to: 'safe', anchor: [0.5, low ? 0 : 1], at: [0.5, low ? 0 : 1], y: low ? 8 : -8, z: 90 },
    children: ROWS.map((row, rowIndex) => ({
      width: 'grow',
      gap: GAP,
      children: row.map((key, column) => keyNode(key, rowIndex, column)),
    })),
  };
}

/** The keys the game draws after the pad's `button` other than A: B puts them away, the cross walks them, `speak`
 *  saying the key it reaches. */
export function keysAfterPad(keys: ScreenKeys, button: string, speak: (words: string) => void): ScreenKeys | null {
  if (button === 'back') return null;
  const [across, down] = ARROWS[`arrow${button}`] ?? [0, 0];
  const moved = movedOn(keys, across, down);
  speak(keyLabel(keyAt(moved), moved.shift));
  return moved;
}
