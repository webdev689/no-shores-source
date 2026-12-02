import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BINDS, type Input } from '../player/input.ts';
import type { Playing } from './gameFrame.ts';
import { listenForLook } from './lookRound.ts';
import { FakeEvent, fakeWindow } from './pageForTests.ts';

/** A player on foot whose browser refuses the lock as Chromium does without a press: `granted` says whether it is
 *  given. `frame` runs a frame with the window over the game as `covered` says; `click` clicks the view, over the
 *  interface where `over` says, and `rightClick` presses its right button, which a browser clicks nothing with. */
function onFoot() {
  const { window } = fakeWindow();
  const heard = new Map<string, (() => void)[]>();
  const canvas = {
    addEventListener: (kind: string, listener: () => void) => heard.set(kind, [...(heard.get(kind) ?? []), listener]),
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
    sea: null as { aboard: { walking: boolean }; boarding: { onDeck: boolean } } | null,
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
  const fire = (kind: string) => heard.get(kind)?.forEach((listener) => listener());
  const click = () => (fire('mousedown'), fire('click'));
  const rightClick = () => fire('mousedown');
  // A window up over the player, the pointer let go under it.
  frame(true);
  return { state, input, playing, key, frame, click, rightClick };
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
  [playing.flow.mode, playing.sea] = ['sea', { aboard: { walking: false }, boarding: { onDeck: false } }];
  frame();
  assert.equal([state.asked, input.owed].join(), '0,false', "at the helm, where the pointer is the console's");
  [playing.flow.mode, playing.sea] = ['foot', null];
  frame(true);
  BINDS.device = 'pad';
  frame();
  assert.equal([state.asked, input.owed].join(), '0,true', 'a pad: owed, not asked');
  key('w');
  frame();
  assert.equal(state.asked, 1, 'the next key asks for the lock owed');
  BINDS.device = 'keys';
});

test('any button of the mouse takes a lock owed, the right too, which clicks nothing', () => {
  const { state, frame, rightClick } = onFoot();
  frame();
  state.granted = true;
  rightClick();
  frame();
  assert.equal([state.asked, state.locked].join(), '2,true');
});

test('a lock owed is let go as the view stops looking round, so a grant still on its way does not land at the helm', () => {
  const { state, input, playing, frame } = onFoot();
  [playing.flow.mode, playing.sea] = ['sea', { aboard: { walking: true }, boarding: { onDeck: false } }];
  let letGo = 0;
  document.exitPointerLock = () => void (letGo += 1);
  frame();
  assert.equal([state.asked, input.owed].join(), '1,true', 'walking the deck, asked and owed');
  if (playing.sea) playing.sea.aboard.walking = false;
  frame();
  assert.equal([input.owed, letGo].join(), 'false,1', 'at the helm, the request withdrawn');
  frame();
  assert.equal(letGo, 1, 'once');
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
