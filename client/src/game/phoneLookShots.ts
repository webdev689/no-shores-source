// Pictures of a phone's presses in each of their four states (at rest, pressed, held, unable), the round buttons, the
// sea's and the windows' rectangular presses with Board's primary at rest beside them, and the stick's and a lesson's
// rings, over a bright ground (snow) and a mid-tone one (grass), for `tools/uiShot.mjs` with "thumbs": 44. The game
// never imports it.
import { TONES } from '../plus/tones.ts';
import type { Child, Node } from '../ui/node.ts';
import type { State } from '../ui/paint.ts';
import type { Interface } from '../ui/ui.ts';
import { type DiscLook, ringPicture, taughtPicture } from './phoneDiscs.ts';
import { round } from './phoneControls.ts';
import { GestureMarks } from './phoneGestures.ts';
import { NO_TOUCH } from '../player/touch.ts';

const word = (words: string): Node => ({
  text: { words, size: 1, colour: TONES.ink, edge: 'halo', edgeColour: '#000', wrap: false },
});

/** A round button in `look`, wearing its words, its state named under it. */
function roundIn(look: DiscLook, words: string): Node {
  const side = 52;
  const button = round(`round-${look}`, { x: 0, y: 0 }, side, word(words), words, look);
  return {
    direction: 'column',
    alignX: 'center',
    gap: 4,
    children: [{ ...button, float: undefined }, word(look)],
  };
}

/** A rectangular press in `state`, as the sea's buttons and the windows' presses are laid on a phone. */
function pressIn(role: 'button' | 'primary', state: State | undefined, words: string, caption: string): Node {
  return {
    direction: 'column',
    alignX: 'center',
    gap: 4,
    children: [
      {
        id: `press-${caption}`,
        press: true,
        role,
        state,
        disabled: state === 'disabled',
        padding: [8, 10],
        minHeight: 44,
        width: 76,
        alignX: 'center',
        alignY: 'center',
        children: [{ text: { words, size: 1, edge: 'shadow', edgeColour: '#000', wrap: false } }],
      },
      word(caption),
    ],
  };
}

/** One ground's band: the round buttons' four looks, the presses' four states and Board at rest, and the rings. */
function band(ground: string, name: string): Node {
  const rings: Child[] = [
    { width: 96, height: 96, picture: ringPicture(96) },
    { width: 72, height: 72, picture: taughtPicture(72) },
  ];
  return {
    width: 'grow',
    height: 'grow',
    fill: ground,
    direction: 'column',
    alignX: 'center',
    alignY: 'center',
    gap: 10,
    padding: 8,
    children: [
      word(name),
      {
        gap: 10,
        wrap: true,
        alignX: 'center',
        children: (['rest', 'pressed', 'held', 'unable'] as const).map((look) => roundIn(look, 'Menu')),
      },
      {
        gap: 6,
        wrap: true,
        alignX: 'center',
        children: [
          pressIn('button', undefined, 'Brace', 'rest'),
          pressIn('button', 'active', 'Shot', 'pressed'),
          pressIn('button', 'held', 'Brace', 'held'),
          pressIn('button', 'disabled', 'Burst', 'unable'),
          pressIn('primary', undefined, 'Board', 'Board'),
        ],
      },
      { gap: 16, alignY: 'center', children: rings },
    ],
  };
}

/** Both grounds, one above the other upright and side by side sideways. */
export function pressLooks(ui: Interface): Node {
  const { width, height } = ui.size;
  return {
    width: 'grow',
    height: 'grow',
    direction: height >= width ? 'column' : 'row',
    children: [band('#eef2f5', 'snow'), band('#5a7638', 'grass')],
  };
}

/** The gesture finger's three marks as each is made, a tap's, a hold's and a swipe's, over sand and over grass. */
export function gestureMarks(ui: Interface): Node {
  const { width, height } = ui.size;
  const nodes: Child[] = [];
  for (const [row, ground] of [0, 1].map((each) => [each, each === 0 ? '#d8c391' : '#5a7638'] as const)) {
    nodes.push({ width, height: height / 2, fill: ground, float: { to: 'screen', x: 0, y: (row * height) / 2 } });
    const middle = (row + 0.5) * (height / 2);
    const tap = new GestureMarks();
    tap.frame({ ...NO_TOUCH, tap: { x: width * 0.2, y: middle } }, 'foot', 0);
    tap.frame(NO_TOUCH, 'foot', 0.05);
    const hold = new GestureMarks();
    hold.frame({ ...NO_TOUCH, holding: true, from: { x: width * 0.5, y: middle } }, 'foot', 0);
    hold.frame({ ...NO_TOUCH, holding: true, from: { x: width * 0.5, y: middle } }, 'foot', 0.06);
    const swipe = new GestureMarks();
    swipe.frame({ ...NO_TOUCH, swipe: { x: 1, y: 0.3 }, from: { x: width * 0.72, y: middle } }, 'foot', 0);
    nodes.push(...tap.nodes(ui.inward), ...hold.nodes(ui.inward), ...swipe.nodes(ui.inward));
  }
  return { width: 'grow', height: 'grow', children: nodes };
}
