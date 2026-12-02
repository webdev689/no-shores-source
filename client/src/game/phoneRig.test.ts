// A test rig for a phone's controls: an interface that lays words and draws nothing, a tree laid frame after frame as
// the game lays it, a run as on a phone with the page's own state given back after, and the page's fingers put down,
// moved and lifted on a canvas the real input listens on. Shared by the tests of the phone's HUD, its gestures and its
// feel, so each drives the input and the interface the game runs.
import { fakeRenderer } from '../combat/nodes.test.ts';
export { fingersOn, onPhone } from '../player/fingersForTests.ts';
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

/** The middle of `box`, or off the view for none. */
export const middleOf = (box: { x: number; y: number; width: number; height: number } | null) =>
  box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: -1, y: -1 };
