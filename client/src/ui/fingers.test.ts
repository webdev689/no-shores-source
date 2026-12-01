import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINGER } from './fingers.ts';
import type { Node } from './node.ts';
import { fakeInterface } from './uiForTests.ts';

/** Ten rows of 20 px in a list 60 px tall, and a button beside it. */
const screen = (): Node => ({
  direction: 'row',
  children: [
    {
      id: 'list',
      direction: 'column',
      scroll: true,
      height: 60,
      children: Array.from({ length: 10 }, (_unused, index): Node => ({
        id: `row${index}`,
        press: true,
        width: 50,
        height: 20,
      })),
    },
    { id: 'button', press: true, width: 50, height: 50 },
  ],
});

test('a finger dragged up a list scrolls it, presses nothing, and a flick carries on', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 10, y: 50, button: 0, touch: true, finger: 7 }]);
  step(screen, [{ kind: 'pointer', x: 10, y: 50 - FINGER.slop - 20, finger: 7 }]);
  step(screen, [{ kind: 'up', x: 10, y: 50 - FINGER.slop - 20, button: 0, finger: 7 }]);
  assert.ok(!ui.clicked('row2'), 'the row under the finger is not pressed');
  step(screen, [{ kind: 'pointer', x: 10, y: 5 }]);
  assert.ok(ui.hovered('row1') || ui.hovered('row2'), 'the list scrolled up some 30 px and on');
  const { ui: tapped, step: tap } = fakeInterface(390, 844);
  tap(screen);
  tap(screen, [{ kind: 'down', x: 10, y: 30, button: 0, touch: true, finger: 1 }]);
  tap(screen, [{ kind: 'up', x: 12, y: 33, button: 0, finger: 1 }]);
  assert.ok(tapped.clicked('row1'), 'a finger that hardly moves presses');
  tap(screen, [{ kind: 'leave' }]);
  assert.ok(tapped.hovered('row1'), 'a lifted finger keeps what it tapped hovered, so its card shows');
});

test("a button held is not let go by another finger's moves, and the world's fingers are not followed", () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  // A thumb on the world first, then a finger on the button: the button's finger is followed.
  step(screen, [{ kind: 'down', x: 300, y: 700, button: 0, touch: true, finger: 1 }]);
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 2 }]);
  assert.ok(ui.pressing('button'));
  step(screen, [{ kind: 'pointer', x: 300, y: 600, finger: 1 }]);
  step(screen, [{ kind: 'up', x: 300, y: 600, button: 0, finger: 1 }]);
  assert.ok(ui.pressing('button'), "the thumb's moves and lift leave the button held");
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 2 }]);
  assert.ok(ui.clicked('button'));
});

test('a finger held past a long press does not scroll, so what it holds can be dragged', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 10, y: 30, button: 0, touch: true, finger: 3 }]);
  step(screen, [], FINGER.longPress + 0.1);
  step(screen, [{ kind: 'pointer', x: 10, y: 5, finger: 3 }]);
  assert.ok(ui.pressing('row1'), 'still held');
  assert.deepEqual(ui.drag('row1'), { x: 10, y: 5 });
});

test('a finger held still long enough right-clicks what it holds, and its lift then presses nothing', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 4 }]);
  step(screen, [], FINGER.rightClick / 2);
  assert.ok(!ui.rightClicked('button'), 'not yet');
  step(screen, [], FINGER.rightClick);
  assert.ok(ui.rightClicked('button'));
  step(screen, []);
  assert.ok(!ui.rightClicked('button'), 'once');
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 4 }]);
  assert.ok(!ui.clicked('button'), 'the lift is no click');
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0 }]);
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0 }]);
  assert.ok(ui.clicked('button'), "the mouse's next click is its own");
});
