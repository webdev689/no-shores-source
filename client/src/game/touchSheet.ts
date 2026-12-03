// What the sheet of every control and Settings' Controls show on a phone in place of keys to bind: the phone's touch
// controls in their groups, each a gesture beside what it does, as the sheet's rows stand. A phone binds nothing.
import { PHONE } from '../player/phone.ts';
import type { Node } from '../ui/node.ts';
import { INK, words } from './gearNodes.ts';

/** A group of the phone's controls: its name, and each gesture with what it does. */
interface TouchGroup {
  readonly name: string;
  readonly rows: readonly (readonly [string, string])[];
}

/** The phone's controls in their groups, laid for the left hand where `left` (the stick on the right). */
export function touchGroups(left: boolean): readonly TouchGroup[] {
  const [stick, buttons] = left ? ['right', 'left'] : ['left', 'right'];
  return [
    {
      name: 'On foot',
      rows: [
        ['Stick', `Thumb low on the ${stick}: walk, and run past its rim`],
        ['Tap', 'Swing; with a bow or gun drawn, fire at the foe it aims at'],
        ['Tap a person, door or thing', 'Use it'],
        ['Hold', 'Guard, raised a moment after the finger lands; that moment times the parry. With a bow, draw'],
        ['Swipe', 'Dodge that way'],
        [`Buttons by the ${buttons} thumb`, 'Cast the Tenets and the Anima, and drink'],
        ['Tap while someone speaks', 'Move the line on'],
      ],
    },
    {
      name: 'At sea',
      rows: [
        ['Stick', 'At the helm: steer and sail'],
        ['Tap the sea', 'Sail there'],
        ['Hold, drag, lift', 'In a sea fight: bring the guns to bear, aim, fire'],
      ],
    },
    {
      name: 'Windows and maps',
      rows: [
        ['Tap', 'Press'],
        ['Drag', 'Scroll a list or move a map; a flick carries on'],
        ['Two fingers', 'Pinch a map closer or farther'],
        ['Hold a while', 'An item’s details'],
      ],
    },
  ];
}

/** The phone's controls in as many columns as `room` pixels holds at `width` each, the words at `size`, laid for the
 *  hand the player chose. */
export function touchColumns(size: number, room: number, width = 360): Node[] {
  const groups = touchGroups(PHONE.left);
  const column = Math.min(width * size, room);
  const count = Math.max(1, Math.min(groups.length, Math.floor((room + 24 * size) / (column + 24 * size))));
  const columns: TouchGroup[][] = Array.from({ length: count }, () => []);
  groups.forEach((group, index) => columns[index % count]?.push(group));
  return columns.map((groups) => ({
    direction: 'column',
    width: column,
    gap: 18 * size,
    children: groups.map((group) => ({
      direction: 'column',
      width: 'grow',
      gap: 8 * size,
      children: [
        words(group.name.toUpperCase(), size, INK.brass, { tracking: 3 }),
        { width: 'grow', height: 1, fill: 'rgba(163,152,128,0.26)' },
        ...group.rows.map(([gesture, does]): Node => ({
          width: 'grow',
          gap: 12 * size,
          children: [
            {
              width: Math.round(column * 0.38),
              children: [{ width: 'grow', text: { words: gesture, size, colour: INK.word } }],
            },
            { width: 'grow', text: { words: does, size, colour: INK.faint } },
          ],
        })),
      ],
    })),
  }));
}
