import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeRenderer } from '../combat/nodes.test.ts';
import { Input } from '../player/input.ts';
import { PHONE } from '../player/phone.ts';
import { stickHome } from '../player/touch.ts';
import { CanvasEvents } from '../ui/canvasEvents.ts';
import type { Node } from '../ui/node.ts';
import type { UiEvent } from '../ui/uiEvent.ts';
import { Interface } from '../ui/ui.ts';

/** A phone's page as the game's input hears it: its window's and its document's listeners kept, the page hidden and
 *  shown again as a phone put away and taken out does, and a canvas with fingers put down, moved and lifted. */
function phonePage(width = 390, height = 844) {
  const page = globalThis as unknown as Record<string, unknown>;
  const listening = new Map<string, ((event: unknown) => void)[]>();
  const listen = (kind: string, run: (event: unknown) => void) =>
    listening.set(kind, [...(listening.get(kind) ?? []), run]);
  const document = { pointerLockElement: null, hidden: false, addEventListener: listen };
  Object.assign(page, { addEventListener: listen, document });
  const canvas = {
    tabIndex: 0,
    addEventListener: listen,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    style: { cursor: '' },
    clientWidth: width,
    clientHeight: height,
  } as unknown as HTMLCanvasElement;
  const heard = (kind: string, event: unknown = {}) => {
    for (const run of listening.get(kind) ?? []) run(event);
  };
  const finger = (kind: string, id: number, x: number, y: number) =>
    heard(kind, { pointerType: 'touch', pointerId: id, clientX: x, clientY: y, button: 0, preventDefault() {} });
  const away = (hidden: boolean) => {
    document.hidden = hidden;
    heard('visibilitychange');
  };
  const done = () => {
    delete page['addEventListener'];
    delete page['document'];
  };
  return { canvas, finger, away, heard, done };
}

test('a phone put away mid-walk with a key down lets go of the stick and the key, and walks again once back', () => {
  const was = { ...PHONE };
  PHONE.on = true;
  const page = phonePage();
  try {
    const input = new Input(page.canvas);
    const home = stickHome(390, 844);
    page.finger('pointerdown', 1, home.x, home.y);
    page.finger('pointermove', 1, home.x, home.y - 50);
    page.heard('keydown', { key: 'w', code: 'KeyW' });
    assert.ok(input.frame().held('forward'), 'walking');
    page.away(true);
    const back = input.frame();
    assert.ok(!back.held('forward') && back.released('forward'), 'let go as the page hid, no lift heard');
    page.away(false);
    assert.ok(!input.frame().held('forward'), 'nothing held once back');
    page.finger('pointerdown', 2, home.x, home.y);
    page.finger('pointermove', 2, home.x, home.y - 50);
    assert.ok(input.frame().held('forward'), 'a new thumb walks');
  } finally {
    page.done();
    Object.assign(PHONE, was);
  }
});

test('a window held by a finger as the phone is put away is let go, and the next finger presses it', () => {
  const page = phonePage();
  try {
    const events = new CanvasEvents(page.canvas);
    const ui = new Interface(fakeRenderer());
    const shown: Node = { children: [{ id: 'close', press: true, width: 100, height: 50 }] };
    const step = (more: UiEvent[] = []) => {
      ui.frame({ width: 390, height: 844, scale: 1 }, [...events.take(), ...more], 1 / 60);
      ui.draw(shown);
    };
    step();
    page.finger('pointerdown', 1, 20, 20);
    step();
    assert.equal(ui.pressing('close'), true);
    page.away(true);
    step();
    assert.equal(ui.pressing('close'), false, 'the press let go, clicking nothing');
    assert.equal(ui.clicked('close'), false);
    page.away(false);
    page.finger('pointerdown', 2, 20, 20);
    step();
    page.finger('pointerup', 2, 20, 20);
    step();
    assert.equal(ui.clicked('close'), true, 'the next finger is heard');
  } finally {
    page.done();
  }
});
