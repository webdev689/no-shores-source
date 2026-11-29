import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS } from '../../player/binds.ts';
import { BINDS, Input } from '../../player/input.ts';

test("while a piece is held its placer's keys are its own: none reaches a control of the game's", async () => {
  // The window's listeners, as many as are added, each key sent to all of them.
  const page = globalThis as unknown as Record<string, unknown>;
  const heard: [string, (event: unknown) => void][] = [];
  Object.assign(page, {
    addEventListener: (kind: string, run: (event: unknown) => void) => heard.push([kind, run]),
    removeEventListener: () => undefined,
    document: { pointerLockElement: null },
  });
  const { letGo, placerTakes, startPlacing } = await import('./decorPlacing.ts');
  BINDS.set(DEFAULTS);
  const input = new Input({ addEventListener: () => undefined } as unknown as HTMLCanvasElement, placerTakes);
  const send = (kind: string, key: string, code: string) => {
    for (const [each, run] of heard) if (each === kind) run({ key, code, shiftKey: false, preventDefault: () => {} });
  };
  const keys = [
    ['1', 'Digit1'],
    ['2', 'Digit2'],
    ['3', 'Digit3'],
    ['0', 'Digit0'],
    ['[', 'BracketLeft'],
    [']', 'BracketRight'],
    ['PageUp', 'PageUp'],
    ['PageDown', 'PageDown'],
    ['-', 'Minus'],
    ['=', 'Equal'],
    [';', 'Semicolon'],
    ["'", 'Quote'],
    ['p', 'KeyP'],
    ['/', 'Slash'],
    ['\\', 'Backslash'],
    ['Backspace', 'Backspace'],
    ['Home', 'Home'],
  ] as const;
  const reached = () => {
    const pressed: string[] = [];
    for (const [key, code] of keys) {
      send('keydown', key, code);
      const frame = input.frame();
      for (const id of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) if (frame.pressed(id)) pressed.push(id);
      send('keyup', key, code);
      input.frame();
    }
    return pressed;
  };
  const holding = { turn: 0, size: 1, lift: 0, nudge: [0, 0] as const, grid: true };
  startPlacing('home-west-1', 'chair', { holding });
  assert.deepEqual(reached(), [], 'no control of the game pressed');
  letGo();
  assert.ok(reached().includes('melee'), 'with none held, 1 is the game’s again');
  BINDS.set(DEFAULTS);
  for (const name of ['addEventListener', 'removeEventListener', 'document']) delete page[name];
});
