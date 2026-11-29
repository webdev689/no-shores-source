import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BINDS, type Input } from '../player/input.ts';
import type { Playing } from './gameFrame.ts';
import { listenForLook } from './lookRound.ts';
import { FakeEvent, fakeWindow } from './pageForTests.ts';

/** A player on foot whose browser refuses the lock as Chromium does after Escape: `granted` says whether it is
 *  given. */
function onFoot() {
  const { window } = fakeWindow();
  const canvas = { addEventListener: () => undefined } as unknown as HTMLCanvasElement;
  const shuts: (() => void)[] = [];
  const state = { locked: false, granted: false, asked: 0, covered: false };
  const input = {
    get locked() {
      return state.locked;
    },
    get covered() {
      return state.covered;
    },
    lock: () => {
      state.asked += 1;
      if (state.granted) state.locked = true;
    },
    onShut: (heard: () => void) => void shuts.push(heard),
  } as unknown as Input;
  const playing = {
    flow: { mode: 'foot' },
    foot: { standing: { kind: 'standing' } },
    helmMap: { looking: false },
    sea: null,
  } as unknown as Pick<Playing, 'flow' | 'foot' | 'sea' | 'helmMap'>;
  listenForLook(canvas, input, { takesPointer: false }, playing, null);
  BINDS.device = 'keys';
  const key = (name: string) => window.dispatchEvent(new FakeEvent('keydown', { key: name }));
  return { state, key, shut: () => shuts.forEach((heard) => heard()) };
}

test('a window shut gives the mouse back at once, and where the browser refuses it, at the next key but Escape', () => {
  const { state, key, shut } = onFoot();
  shut();
  assert.equal(state.asked, 1, 'asked at once');
  key('Escape');
  assert.equal(state.asked, 1, 'Escape is no press a browser takes the lock on');
  state.granted = true;
  key('w');
  assert.equal([state.asked, state.locked].join(), '2,true', 'the next key takes it');
  state.locked = false;
  key('w');
  assert.equal(state.asked, 2, 'owed once: a mouse the player freed afterwards stays free');
});

test('a lock owed is not taken under a window, and none is owed where the mouse does not look round', () => {
  const { state, key, shut } = onFoot();
  shut();
  state.covered = true;
  key('w');
  assert.equal(state.asked, 1, 'not under a window opened since');
  state.covered = false;
  key('w');
  assert.equal(state.asked, 2, 'still owed once it is shut');
  const padded = onFoot();
  BINDS.device = 'pad';
  padded.shut();
  padded.key('w');
  assert.equal(padded.state.asked, 1, 'a key sets the keys again, and the lock owed is taken then');
});
