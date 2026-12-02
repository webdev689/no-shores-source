import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BINDS, type Input } from '../player/input.ts';
import type { Playing } from './gameFrame.ts';
import { listenForLook } from './lookRound.ts';
import { FakeEvent, fakeWindow } from './pageForTests.ts';

/** A player on foot whose browser refuses the lock as Chromium does without a press: `granted` says whether it is
 *  given. `frame` runs a frame with the window over the game as `covered` says; `click` clicks the view, over the
 *  interface where `over` says. */
function onFoot() {
  const { window } = fakeWindow();
  const clicks: (() => void)[] = [];
  const canvas = {
    addEventListener: (kind: string, heard: () => void) => kind === 'click' && clicks.push(heard),
  } as unknown as HTMLCanvasElement;
  const framed: (() => void)[] = [];
  const state = { locked: false, granted: false, asked: 0, covered: false, over: false };
  const input = {
    owed: false,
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
    onWindow: (heard: () => void) => void framed.push(heard),
  };
  const playing = {
    flow: { mode: 'foot' },
    foot: { standing: { kind: 'standing' } },
    helmMap: { looking: false },
    sea: null,
  };
  const ui = {
    get takesPointer() {
      return state.over;
    },
  };
  const here = playing as unknown as Pick<Playing, 'flow' | 'foot' | 'sea' | 'helmMap'>;
  listenForLook(canvas, input as unknown as Input, ui, here, null);
  BINDS.device = 'keys';
  const key = (name: string) => window.dispatchEvent(new FakeEvent('keydown', { key: name }));
  const frame = (covered = false) => {
    state.covered = covered;
    framed.forEach((heard) => heard());
  };
  const click = () => clicks.forEach((heard) => heard());
  // A window up over the player, the pointer let go under it.
  frame(true);
  return { state, input, playing, key, frame, click };
}

test('a screen shut gives the mouse back at once, and where the browser refuses it, at the next key but Escape', () => {
  const { state, input, key, frame } = onFoot();
  frame();
  assert.equal([state.asked, input.owed].join(), '1,true', 'asked at once, and owed: the pointer hidden');
  frame();
  assert.equal(state.asked, 1, 'asked once as the screen shuts, not each frame');
  key('Escape');
  frame();
  assert.equal(state.asked, 1, 'Escape is no press a browser takes the lock on');
  state.granted = true;
  key('w');
  frame();
  assert.equal([state.asked, state.locked, input.owed].join(), '2,true,false', 'the next key takes it');
  state.locked = false;
  key('w');
  frame();
  assert.equal([state.asked, input.owed].join(), '2,false', 'a mouse the player freed afterwards stays free');
});

test('every screen gives it back: the held map lowered, a respawn, a window shut, an arrival', () => {
  const { state, playing, frame } = onFoot();
  state.granted = true;
  frame();
  const freed = (screen: () => void, shut: () => void, what: string) => {
    state.locked = false;
    screen();
    frame(state.covered);
    const asked = state.asked;
    shut();
    frame(state.covered);
    assert.equal([state.asked - asked, state.locked].join(), '1,true', what);
  };
  freed(
    () => (playing.helmMap.looking = true),
    () => (playing.helmMap.looking = false),
    'the held map lowered',
  );
  freed(
    () => (playing.foot.standing.kind = 'dead'),
    () => (playing.foot.standing.kind = 'standing'),
    'risen after a fall',
  );
  freed(
    () => (state.covered = true),
    () => (state.covered = false),
    'a window shut',
  );
  freed(
    () => (playing.flow.mode = 'loading'),
    () => (playing.flow.mode = 'foot'),
    'arrived from the veil',
  );
});

test('none owed under a window or where the mouse does not look round; a pad is owed but asked at a key', () => {
  const { state, input, playing, key, frame } = onFoot();
  frame(true);
  key('w');
  frame(true);
  assert.equal([state.asked, input.owed].join(), '0,false', 'under a window');
  playing.flow.mode = 'sea';
  frame();
  assert.equal([state.asked, input.owed].join(), '0,false', "at the helm, where the pointer is the console's");
  playing.flow.mode = 'foot';
  frame(true);
  BINDS.device = 'pad';
  frame();
  assert.equal([state.asked, input.owed].join(), '0,true', 'a pad: owed, not asked');
  key('w');
  frame();
  assert.equal(state.asked, 1, 'a key sets the keys again, and the lock owed is taken then');
  BINDS.device = 'keys';
});

test('a key that opens a window while the lock is owed takes none over it', () => {
  const { state, input, key, frame } = onFoot();
  frame();
  assert.equal([state.asked, input.owed].join(), '1,true');
  state.granted = true;
  key('i');
  frame(true);
  assert.equal([state.asked, state.locked, input.owed].join(), '1,false,false', 'the menu keeps the pointer');
  frame();
  assert.equal([state.asked, state.locked].join(), '2,true', 'and gives it back as it shuts');
});

test('a click takes a lock owed wherever the hidden pointer is, and with the pointer free leaves the interface its own', () => {
  const { state, input, frame, click } = onFoot();
  frame();
  state.over = true;
  click();
  frame();
  assert.equal(state.asked, 2, 'over the interface, the lock owed is taken');
  state.granted = true;
  click();
  frame();
  assert.equal([state.asked, input.owed].join(), '3,false');
  [state.locked, state.over] = [false, false];
  click();
  assert.equal(state.asked, 4, 'free, a click off the interface looks round');
  state.locked = false;
  const asked = state.asked;
  state.over = true;
  click();
  assert.equal(state.asked, asked, 'free, a click on the interface is its own');
});
