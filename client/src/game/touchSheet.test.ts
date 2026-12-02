import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHONE } from '../player/phone.ts';
import type { UiEvent } from '../ui/ui.ts';
import { fakeInterface, phoneMisfits, wordsOf } from '../ui/uiForTests.ts';
import { ControlsSheet } from './controlsSheet.ts';

test("on a phone the sheet of every control shows the phone's touches, binding nothing, whole in the view", () => {
  PHONE.on = true;
  try {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
    ] as const) {
      const sheet = new ControlsSheet();
      const { ui } = fakeInterface(width, height);
      ui.thumbs = 44;
      const step = (events: UiEvent[] = []) => {
        ui.frame({ width, height, scale: 1 }, events, 1 / 60);
        ui.draw({ width: 'grow', height: 'grow', children: [sheet.node(ui, { width, height, big: false })] });
      };
      sheet.toggle();
      step();
      step();
      const shown = wordsOf(ui.laid);
      for (const gesture of ['Stick', 'Swipe', 'Hold, drag, lift', 'Two fingers']) assert.ok(shown.includes(gesture));
      assert.equal(ui.boxOf('controls:reset'), null, 'nothing to reset');
      assert.deepEqual(phoneMisfits(ui.laid, width, height), []);
    }
  } finally {
    PHONE.on = false;
  }
});

test('on the PC the sheet binds keys as before', () => {
  const sheet = new ControlsSheet();
  const { ui, step } = fakeInterface(1280, 720);
  sheet.toggle();
  step(() => ({ width: 'grow', height: 'grow', children: [sheet.node(ui, { width: 1280, height: 720, big: false })] }));
  step(() => ({ width: 'grow', height: 'grow', children: [sheet.node(ui, { width: 1280, height: 720, big: false })] }));
  assert.ok(ui.boxOf('controls:reset'));
  assert.ok(!wordsOf(ui.laid).includes('Swipe'));
});

test("the phone's sheet follows Left-handed and says when the guard rises, as the touches read it", () => {
  PHONE.on = true;
  try {
    const shown = (left: boolean): string[] => {
      PHONE.left = left;
      const sheet = new ControlsSheet();
      const { ui } = fakeInterface(390, 844);
      ui.thumbs = 44;
      const step = () => {
        ui.frame({ width: 390, height: 844, scale: 1 }, [], 1 / 60);
        ui.draw({ width: 'grow', height: 'grow', children: [sheet.node(ui, { width: 390, height: 844, big: false })] });
      };
      sheet.toggle();
      step();
      step();
      return wordsOf(ui.laid);
    };
    const right = shown(false);
    assert.ok(right.includes('Thumb low on the left: walk, and run past its rim'));
    assert.ok(right.includes('Buttons by the right thumb'));
    const left = shown(true);
    assert.ok(left.includes('Thumb low on the right: walk, and run past its rim'), 'the stick on the right');
    assert.ok(left.includes('Buttons by the left thumb'));
    const hold = left.find((line) => line.startsWith('Guard'));
    assert.equal(
      hold,
      'Guard, raised a moment after the finger lands; that moment times the parry. With a bow, draw',
      'not as the finger lands',
    );
  } finally {
    [PHONE.on, PHONE.left] = [false, false];
  }
});
