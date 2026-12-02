import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINGER } from './fingers.ts';
import type { Node } from './node.ts';
import type { UiEvent } from './uiEvent.ts';
import { fakeInterface as anyInterface } from './uiForTests.ts';

/** An interface as a phone lays it: its presses a thumb's (`thumbs`), here 1 px so nothing grows. */
function fakeInterface(width: number, height: number) {
  const made = anyInterface(width, height);
  made.ui.thumbs = 1;
  return made;
}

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

test("a tablet's finger and a pen press as a mouse does: no long press right-clicks, and a lift keeps no pointer", () => {
  const { ui, step } = anyInterface(1024, 768);
  step(screen);
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 4 }]);
  step(screen, [], FINGER.rightClick * 2);
  assert.ok(!ui.rightClicked('button'), 'no right-click');
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 4 }]);
  assert.ok(ui.clicked('button'), 'its lift clicks');
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true }]);
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0 }]);
  step(screen, [{ kind: 'leave' }]);
  assert.ok(!ui.hovered('button'), "a pen's lift and leave keep no pointer");
  const { ui: phone, step: tap } = fakeInterface(390, 844);
  tap(screen);
  tap(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true }]);
  tap(screen, [{ kind: 'up', x: 60, y: 10, button: 0 }]);
  tap(screen, [{ kind: 'leave' }]);
  assert.ok(!phone.hovered('button'), "a pen on a phone too: only a finger's lift keeps the pointer");
});

/** Ten text fields of 20 px in a list 60 px tall, as the Guild's details stand. */
const form = (): Node => ({
  id: 'list',
  direction: 'column',
  scroll: true,
  height: 60,
  children: Array.from({ length: 10 }, (_unused, index): Node => ({
    id: `field${index}`,
    field: { placeholder: 'Name' },
    width: 200,
    height: 20,
  })),
});

test('a finger that scrolls from a text field opens no keys, though it lifts over that field; a tap opens them', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(form);
  step(form, [{ kind: 'down', x: 10, y: 50, button: 0, touch: true, finger: 1 }]);
  step(form, [{ kind: 'pointer', x: 10, y: 50 - FINGER.slop - 20, finger: 1 }]);
  step(form, [{ kind: 'up', x: 10, y: 50 - FINGER.slop - 20, button: 0, finger: 1 }]);
  step(form);
  assert.notEqual(ui.typing?.onScreen, true, 'a scroll opens no keys');
  const { ui: tapped, step: tap } = fakeInterface(390, 844);
  tap(form);
  tap(form, [{ kind: 'down', x: 10, y: 10, button: 0, touch: true, finger: 2 }]);
  tap(form, [{ kind: 'up', x: 10, y: 10, button: 0, finger: 2 }]);
  tap(form);
  assert.equal(tapped.typing?.onScreen, true, 'a tap opens them');
});

test("a finger that stops a flick's carry presses nothing", () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 10, y: 55, button: 0, touch: true, finger: 1 }]);
  step(screen, [{ kind: 'pointer', x: 10, y: 15, finger: 1 }]);
  step(screen, [{ kind: 'up', x: 10, y: 15, button: 0, finger: 1 }]);
  step(screen, [{ kind: 'down', x: 10, y: 30, button: 0, touch: true, finger: 2 }]);
  const under = ['row0', 'row1', 'row2', 'row3', 'row4', 'row5', 'row6'].find((id) => ui.pressing(id));
  step(screen, [{ kind: 'up', x: 10, y: 30, button: 0, finger: 2 }]);
  assert.ok(!under || !ui.clicked(under), `the carry stopped, ${under} is not pressed`);
  assert.ok(!['row0', 'row1', 'row2', 'row3', 'row4', 'row5'].some((id) => ui.clicked(id)), 'nothing pressed');
});

test('a finger slid sideways with a little drift up or down does not scroll, so a slider under it slides', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 10, y: 30, button: 0, touch: true, finger: 1 }]);
  step(screen, [{ kind: 'pointer', x: 50, y: 30 + FINGER.slop + 1, finger: 1 }]);
  assert.ok(ui.pressing('row1'), 'still pressed, not scrolled');
  step(screen, [{ kind: 'pointer', x: 50, y: 30 - 60, finger: 1 }]);
  assert.ok(!ui.pressing('row1'), 'a move mostly up scrolls');
});

test('a finger that scrolled leaves no pointer, so no card follows it; a tap keeps its card', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 10, y: 50, button: 0, touch: true, finger: 7 }]);
  step(screen, [{ kind: 'pointer', x: 10, y: 50 - FINGER.slop - 20, finger: 7 }]);
  assert.ok(!['row0', 'row1', 'row2', 'row3', 'row4'].some((id) => ui.hovered(id)), 'no card while it scrolls');
  step(screen, [{ kind: 'up', x: 10, y: 50 - FINGER.slop - 20, button: 0, finger: 7 }]);
  step(screen, [{ kind: 'leave' }]);
  assert.ok(!['row0', 'row1', 'row2', 'row3', 'row4'].some((id) => ui.hovered(id)), 'nor after the lift');
});

test("on a phone a mouse's move after a touch makes the pointer the mouse's, whose leave clears it", () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 1 }]);
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 1 }]);
  step(screen, [{ kind: 'pointer', x: 60, y: 12 }]);
  assert.ok(ui.hovered('button'));
  step(screen, [{ kind: 'leave' }]);
  assert.ok(!ui.hovered('button'), "the mouse's leave clears its hover");
});

test('a finger that stops a carry on a field opens no keys; one landing on the world meanwhile is heard', () => {
  const { ui, step } = fakeInterface(390, 844);
  const flick = () => {
    step(form, [{ kind: 'down', x: 10, y: 55, button: 0, touch: true, finger: 1 }]);
    step(form, [{ kind: 'pointer', x: 10, y: 15, finger: 1 }]);
    step(form, [{ kind: 'up', x: 10, y: 15, button: 0, finger: 1 }]);
  };
  step(form);
  flick();
  step(form, [{ kind: 'down', x: 300, y: 700, button: 0, touch: true, finger: 3 }]);
  assert.ok(ui.pressedAway('list'), 'a finger on the world is heard going down');
  step(form, [{ kind: 'up', x: 300, y: 700, button: 0, finger: 3 }]);
  // One field taller than its list, so the stop lands on the field the flick focused.
  const tall = (): Node => ({
    id: 'list',
    scroll: true,
    height: 60,
    children: [{ id: 'notes', field: {}, width: 200, height: 400 }],
  });
  const { ui: notes, step: write } = fakeInterface(390, 844);
  write(tall);
  write(tall, [{ kind: 'down', x: 10, y: 55, button: 0, touch: true, finger: 1 }]);
  write(tall, [{ kind: 'pointer', x: 10, y: 15, finger: 1 }]);
  write(tall, [{ kind: 'up', x: 10, y: 15, button: 0, finger: 1 }]);
  write(tall, [{ kind: 'down', x: 10, y: 30, button: 0, touch: true, finger: 2 }]);
  write(tall, [{ kind: 'up', x: 10, y: 30, button: 0, finger: 2 }]);
  write(tall);
  assert.ok(notes.focused('notes'));
  assert.notEqual(notes.typing?.onScreen, true, 'the stop opens no keys');
});

test('a finger the phone followed, lifted once the page is no phone, leaves the interface hearing the next', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 1 }]);
  ui.thumbs = 0;
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 1 }]);
  ui.thumbs = 1;
  step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 2 }]);
  step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 2 }]);
  assert.ok(ui.clicked('button'), 'the next tap presses');
});

test("a tablet's finger or a pen on a field opens the keys as it goes down, as before", () => {
  const { ui, step } = anyInterface(1024, 768);
  step(form);
  step(form, [{ kind: 'down', x: 10, y: 10, button: 0, touch: true }]);
  step(form, [{ kind: 'pointer', x: 300, y: 10 }]);
  step(form, [{ kind: 'up', x: 300, y: 10, button: 0 }]);
  step(form);
  assert.equal(ui.typing?.onScreen, true);
});

test('a finger that stops a carry and is held still right-clicks nothing', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(screen);
  step(screen, [{ kind: 'down', x: 10, y: 55, button: 0, touch: true, finger: 1 }]);
  step(screen, [{ kind: 'pointer', x: 10, y: 15, finger: 1 }]);
  step(screen, [{ kind: 'up', x: 10, y: 15, button: 0, finger: 1 }]);
  step(screen, [{ kind: 'down', x: 10, y: 30, button: 0, touch: true, finger: 2 }]);
  step(screen, [], FINGER.rightClick * 2);
  const rows = Array.from({ length: 10 }, (_unused, index) => `row${index}`);
  assert.ok(!rows.some((id) => ui.rightClicked(id)), 'no right-click');
});

test('a tap that opens a window leaves no hover on what the window lays under the lifted finger', () => {
  const { ui, step } = fakeInterface(390, 844);
  // The window opened by the tap lays its own button where the tapped one stood.
  const opened = (): Node => ({ children: [{ id: 'tab', press: true, width: 100, height: 100 }] });
  for (const leaves of [true, false]) {
    step(screen);
    step(screen, [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 1 }]);
    step(screen, [{ kind: 'up', x: 60, y: 10, button: 0, finger: 1 }, ...(leaves ? [{ kind: 'leave' } as const] : [])]);
    assert.ok(ui.clicked('button') && ui.hovered('button'), 'the tapped button keeps its card');
    step(opened);
    step(opened);
    assert.ok(!ui.hovered('tab'), `no card on what the window laid there (leave heard: ${leaves})`);
    assert.equal(ui.pointerAt, null, 'and no pointer for a card to follow');
    step(screen);
    assert.ok(!ui.hovered('button'), 'nor once the tapped button is back under it');
  }
});

test('a finger on the world leaves no hover on what is laid under it after', () => {
  const { ui, step } = fakeInterface(390, 844);
  const opened = (): Node => ({ children: [{ id: 'tab', press: true, width: 100, height: 100 }] });
  step(() => ({ children: [] }));
  // Not over anything the interface lays: the world's, its lift never followed.
  step(() => ({ children: [] }), [{ kind: 'down', x: 60, y: 10, button: 0, touch: true, finger: 4 }]);
  step(opened);
  step(opened);
  assert.ok(!ui.hovered('tab'), 'no card on the window laid under the thumb');
});

/** Ten tabs of 60 px in a row 150 px wide that scrolls across, over a list that scrolls up and down. */
const strip = (): Node => ({
  direction: 'column',
  children: [
    {
      id: 'tabs',
      scroll: 'across',
      width: 150,
      children: Array.from({ length: 10 }, (_unused, index): Node => ({
        id: `tab${index}`,
        press: true,
        width: 60,
        height: 40,
      })),
    },
    ...[screen()],
  ],
});

test('a finger dragged across a row that scrolls across scrolls it and presses nothing; up a list, the list', () => {
  const { ui, step } = fakeInterface(390, 844);
  step(strip);
  assert.equal(ui.boxOf('tab0')?.x, 0);
  step(strip, [{ kind: 'down', x: 100, y: 20, button: 0, touch: true, finger: 3 }]);
  step(strip, [{ kind: 'pointer', x: 100 - FINGER.slop - 50, y: 22, finger: 3 }]);
  step(strip, [{ kind: 'up', x: 100 - FINGER.slop - 50, y: 22, button: 0, finger: 3 }]);
  assert.ok(!ui.clicked('tab1'), 'the tab under the finger is not pressed');
  step(strip);
  const moved = -(ui.boxOf('tab0')?.x ?? 0);
  assert.ok(moved >= 50, `the row went left with the finger: ${moved}`);
  assert.equal(ui.boxOf('row0')?.y, 40, 'the list under it stays');
  // Dragged on past its end, it stops with its last tab at its right edge.
  for (let each = 0; each < 3; each++) {
    step(strip, [{ kind: 'down', x: 140, y: 20, button: 0, touch: true, finger: 4 + each }]);
    step(strip, [{ kind: 'pointer', x: 0, y: 20, finger: 4 + each }]);
    step(strip, [{ kind: 'up', x: 0, y: 20, button: 0, finger: 4 + each }]);
  }
  for (let each = 0; each < 60; each++) step(strip);
  const last = ui.boxOf('tab9');
  assert.equal(last && last.x + last.width, 150);
});

test("a press's slop is a finger's, CSS pixels, at any interface ratio: a 9 px drift presses, a 14 px one scrolls", () => {
  for (const ratio of [0.75, 0.875, 1, 1.25, 2]) {
    const { ui } = fakeInterface(390, 844);
    const frame = (events: UiEvent[] = []) => {
      ui.frame({ width: 390 * ratio, height: 844 * ratio, scale: 1, ratio }, events, 1 / 60);
      ui.draw(screen());
    };
    frame();
    // The page's events are CSS pixels; the button stands at 50..100 across, 0..50 down, interface pixels.
    const [x, y] = [75 / ratio, 25 / ratio];
    for (const [drift, pressed] of [
      [9, true],
      [14, false],
    ] as const) {
      frame([{ kind: 'down', x, y, button: 0, touch: true, finger: 1 }]);
      frame([{ kind: 'pointer', x, y: y + drift, finger: 1 }]);
      frame([{ kind: 'up', x, y: y + drift, button: 0, finger: 1 }]);
      assert.equal(ui.clicked('button'), pressed, `ratio ${ratio}, a ${drift} CSS px drift`);
      frame();
    }
  }
});
