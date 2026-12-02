// Pictures of the screens a phone shows past its HUD, on an iPhone's safe area at an iPhone's size (its notch and its
// home bar, held upright or sideways) and none at another, for tools/uiShot.mjs: Kerra asking with her replies
// listed, the story's prompt over a lesson, death's words over the phone's HUD, and the dungeon's map on the parchment
// the held map stands. The insets are laid over each as faint red bands, so a picture shows what stands clear of them.
import cast from '../../../content/story/cast.json' with { type: 'json' };
import { PHONE } from '../player/phone.ts';
import { phoneSafe } from '../player/phoneLayout.ts';
import { castOf } from '../speech/cast.ts';
import { DialogueBox } from '../speech/dialogue.ts';
import { SHEET, stageOf } from '../heldmap/heldMapLaw.ts';
import { mapBand } from '../player/phoneLayout.ts';
import type { Child, Node } from '../ui/node.ts';
import { Stack } from '../ui/stack.ts';
import type { Interface } from '../ui/ui.ts';
import { paperNode } from './dungeonMap/mapPaper.ts';
import { phoneLessonShot, phoneOver } from './phoneShots.ts';

/** An iPhone's insets, CSS px: upright its notch and home bar, sideways its notch and corners at both sides. */
const IPHONE = {
  upright: { top: 47, right: 0, bottom: 34, left: 0 },
  sideways: { top: 0, right: 47, bottom: 21, left: 47 },
} as const;

/** An iPhone's insets at an iPhone's size (390 by 844 either way up), and none at any other. */
const insetsOf = (width: number, height: number) =>
  width === 390 && height === 844
    ? IPHONE.upright
    : width === 844 && height === 390
      ? IPHONE.sideways
      : { top: 0, right: 0, bottom: 0, left: 0 };

/** `shown` on a phone the size `ui` is, its insets an iPhone's as the game's frame gives them at an iPhone's size, the
 *  insets marked. */
export function notched(ui: Interface, shown: (ui: Interface) => Child): Node {
  const { width, height } = ui.size;
  const upright = height >= width;
  Object.assign(PHONE, { on: true, width, height, upright, safe: insetsOf(width, height) });
  PHONE.inward = ui.inward;
  ui.safe = phoneSafe();
  const band = (x: number, y: number, across: number, down: number): Child =>
    across > 0 &&
    down > 0 && {
      width: across,
      height: down,
      fill: 'rgba(220,40,40,0.28)',
      through: true,
      float: { to: 'screen', x, y, z: 90 },
    };
  const { top, right, bottom, left } = ui.safe;
  return {
    width: 'grow',
    height: 'grow',
    fill: '#4a5662',
    children: [
      shown(ui),
      band(0, 0, width, top),
      band(0, height - bottom, width, bottom),
      band(0, 0, left, height),
      band(width - right, 0, right, height),
    ],
  };
}

/** Each shot's own screen, kept across its frames. */
const boxes = new WeakMap<Interface, { stack: Stack; box: DialogueBox }>();

/** Kerra asking of the Tithe's digging, her four replies listed under her words. */
export function kerraAsksShot(ui: Interface): Node {
  return notched(ui, (drawn) => {
    let kept = boxes.get(drawn);
    if (!kept) {
      const stack = new Stack();
      const box = new DialogueBox(stack, () => null);
      const replies = [
        'Digging for what?',
        "Who's in charge out there?",
        'Why come to me?',
        'What do you want me to do?',
      ];
      void box.choose(
        [{ who: 'kerra', say: 'So. The Tithe have men out on the Saltgrass Downs, digging.' }],
        castOf(cast),
        replies.map((say) => ({ say, asked: false })),
      );
      kept = { stack, box };
      boxes.set(drawn, kept);
    }
    kept.box.frame(5);
    return kept.stack.node(drawn);
  });
}

/** The story's prompt over the lesson that asks for a dodge, the phone's controls under it. */
export const storyPromptShot = (ui: Interface): Node =>
  notched(ui, (drawn) => phoneLessonShot(drawn, 'duel', 'Swipe to dodge'));

/** Fallen in a fight: death's words and Respawn over the phone's HUD. */
export const deathShot = (ui: Interface): Node =>
  notched(ui, (drawn) => phoneOver(drawn, { fight: true, dead: true, use: false }));

/** The dungeon's map as its words and marks lie on the parchment the held map stands on this screen, the parchment
 *  drawn as a plain sheet (the painting and the inked cells are the GPU's, which this picture does not draw). */
export const dungeonPaperShot = (ui: Interface): Node =>
  notched(ui, (drawn) => {
    const { width, height } = drawn.size;
    const { sprite, ink: paper } = stageOf({ width, height, band: mapBand(width, height) });
    const sheet = {
      x: sprite.x + SHEET.x0 * sprite.width,
      y: sprite.y + SHEET.y0 * sprite.height,
      width: (SHEET.x1 - SHEET.x0) * sprite.width,
      height: (SHEET.y1 - SHEET.y0) * sprite.height,
    };
    const mark = (kind: 'player' | 'stairs', x: number, y: number, name: string | null) =>
      ({ kind, x, y, turn: 0, name, faint: false }) as const;
    const shown = {
      view: { yaw: 0, pitch: Math.PI / 2, scale: 10, centre: [0, 0, 0] as const },
      ...{ storey: 1, playerStorey: 0, count: 3, every: false },
      marks: [
        mark('player', paper.width * 0.4, paper.height * 0.6, 'You'),
        mark('stairs', paper.width - 14, 60, 'Down'),
      ],
      paper,
    };
    return {
      width: 'grow',
      height: 'grow',
      children: [
        { width: sheet.width, height: sheet.height, fill: '#d9c49a', float: { to: 'screen', x: sheet.x, y: sheet.y } },
        paperNode(shown, 'The Charnel House of Isembard', 'Chests 2 of 5', 0),
      ],
    };
  });
