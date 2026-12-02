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
      for (const gesture of ['Stick', 'Swipe', 'Hold, drag, let go', 'Two fingers']) assert.ok(shown.includes(gesture));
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
