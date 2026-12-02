// A test rig for a phone's controls: an interface that lays words and draws nothing, a tree laid frame after frame as
// the game lays it, a run as on a phone with the page's own state given back after, and the page's fingers put down,
// moved and lifted on a canvas the real input listens on. Shared by the tests of the phone's HUD, its gestures and its
// feel, so each drives the input and the interface the game runs.
import { fakeRenderer } from '../combat/nodes.test.ts';
import { Input } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import type { Node } from '../ui/node.ts';
import { Interface } from '../ui/ui.ts';

/** An interface on a renderer that lays words and draws nothing, over a view `width` by `height`. */
export function drawnUi(): Interface {
  return new Interface(Object.assign(fakeRenderer(), { text: () => undefined }));
}

/** `build`'s tree laid `frames` times in a view `width` by `height`, as the game lays each frame by the last. */
export function laid(build: (ui: Interface) => Node, width: number, height: number, frames = 4): Interface {
  const ui = drawnUi();
  for (let frame = 0; frame < frames; frame++) {
    ui.frame({ width, height, scale: 1 }, [], 1 / 60);
    ui.draw(build(ui));
  }
  return ui;
}

/** Runs `run` as on a phone, giving the page its own back after. */
export function onPhone(run: () => void): void {
  const was = { ...PHONE };
  PHONE.on = true;
  try {
    run();
  } finally {
    Object.assign(PHONE, was);
  }
}

/** A page as the phone's fingers reach it: a canvas the input listens on, its fingers put down, moved and lifted. */
export function fingersOn(width: number, height: number, takes: (x: number, y: number) => boolean) {
  const page = globalThis as unknown as Record<string, unknown>;
  Object.assign(page, { addEventListener: () => undefined, document: { pointerLockElement: null } });
  const listening = new Map<string, (event: unknown) => void>();
  const canvas = {
    addEventListener: (kind: string, run: (event: unknown) => void) => listening.set(kind, run),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    clientWidth: width,
    clientHeight: height,
  } as unknown as HTMLCanvasElement;
  const input = new Input(canvas, () => false, { takes });
  const finger = (kind: string, id: number, x: number, y: number) =>
    listening.get(kind)?.({ pointerType: 'touch', pointerId: id, clientX: x, clientY: y });
  const done = () => {
    delete page['addEventListener'];
    delete page['document'];
  };
  return { input, finger, done };
}

/** The middle of `box`, or off the view for none. */
export const middleOf = (box: { x: number; y: number; width: number; height: number } | null) =>
  box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: -1, y: -1 };
