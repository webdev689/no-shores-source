import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOGO_CELLS } from '../../cinema/logo.ts';
import { PLAYED, Screen, SCREEN_Z, TITLE } from '../../cinema/screen.ts';
import { stickHome, TOUCH } from '../../player/touch.ts';
import { promptKeep } from '../phoneNow.ts';
import { THUMB_SIDE } from '../phoneSea.ts';
import { Stack } from '../../ui/stack.ts';
import { fakeInterface, laidOf, wordsOf } from '../../ui/uiForTests.ts';

const byTouch = (touch: boolean) =>
  Object.assign(globalThis, { matchMedia: (query: string) => ({ matches: touch && query === '(pointer: coarse)' }) });

/** A screen on a stack of its own with a clock the test moves. */
function made(touch = false) {
  byTouch(touch);
  const clock = { now: 0 };
  const stack = new Stack();
  const canvas = { style: { touchAction: '' } };
  const screen = new Screen(stack, canvas as never, () => clock.now);
  const { ui } = fakeInterface();
  const laid = () => laidOf(stack.node(ui));
  return { clock, stack, canvas, screen, laid };
}

test('played by touch, the skip is a hold on the view; with keys, a hold on Space', () => {
  for (const [touch, words] of [
    [true, 'HOLD TO SKIP'],
    [false, 'HOLD SPACE TO SKIP'],
  ] as const) {
    const { screen, laid, clock } = made(touch);
    screen.showSkip(0);
    clock.now = 1;
    assert.ok(wordsOf(laid()).includes(words), words);
  }
  const { screen, laid, clock } = made(false);
  screen.showSkip(0, 'A');
  clock.now = 1;
  assert.ok(wordsOf(laid()).includes('HOLD A TO SKIP'), 'the key held for it, as the prologue names it');
  Object.assign(globalThis, { matchMedia: undefined });
});

test("while the screen holds the view, a touch on it is the story's, and the blur is the scene's to draw", () => {
  const { screen, canvas } = made();
  assert.equal(canvas.style.touchAction, '', 'the page keeps its touches until the screen asks for them');
  screen.holdTouches(true);
  assert.equal(canvas.style.touchAction, 'none', 'no drag on the view pans or reloads the page');
  screen.blur(6);
  assert.equal(screen.blurPixels, 6);
  screen.blur(0);
  assert.equal(screen.blurPixels, 0);
  screen.remove();
  assert.equal(canvas.style.touchAction, '');
});

test('two screens on one view hold its touches together, given back only once neither holds them', () => {
  const canvas = { style: { touchAction: '' } };
  const [one, other] = [0, 1].map(() => new Screen(new Stack(), canvas as never, () => 0));
  one?.holdTouches(true);
  other?.holdTouches(true);
  one?.holdTouches(true);
  other?.holdTouches(false);
  assert.equal(canvas.style.touchAction, 'none', 'still held by the first');
  one?.remove();
  assert.equal(canvas.style.touchAction, '', 'given back');
  other?.holdTouches(false);
  assert.equal(canvas.style.touchAction, '', 'a screen letting go twice gives back nothing more');
});

test('the screen stands over every layer and lets the pointer through to the view', () => {
  const { stack, screen, clock } = made();
  const { ui } = fakeInterface();
  screen.fade(1, 0);
  clock.now = 0.1;
  const layer = stack.node(ui).children?.[0];
  const node = layer ? layer.children?.[0] : null;
  assert.ok(node);
  assert.equal(node.float?.z, SCREEN_Z);
  assert.equal(node.through, true);
});

test('a fade eases over its seconds, a flash is whole first and then fades, and the title comes up slow', () => {
  const { screen, laid, clock } = made();
  const veil = () => laid().find((each) => each.node.fill === '#020305' && each.box.height === 720);
  screen.fade(1, 2);
  clock.now = 1;
  const half = veil()?.node.opacity ?? 0;
  assert.ok(half > 0.3 && half < 0.7, `${half}`);
  clock.now = 2;
  assert.equal(veil()?.node.opacity, 1);
  const white = () => laid().find((each) => each.node.fill === '#f4f1ea')?.node.opacity ?? 0;
  screen.flash(1);
  assert.equal(white(), 1, 'whole at once');
  clock.now = 3.1;
  assert.equal(white(), 0);
  screen.showTitle(true);
  clock.now = 3.2;
  const logo = laid().find((each) => each.node.picture?.key === 'logo');
  assert.ok(logo, 'the title is the logo');
  assert.equal(logo.box.width % LOGO_CELLS.width, 0, 'at a whole multiple of its cells');
  assert.ok(
    laid().some((each) => each.node.label === TITLE),
    'and says the name',
  );
});

test('the bars slide in from the edges, and the view darkens as the story asks', () => {
  const { screen, laid, clock } = made();
  screen.bars(true);
  clock.now = 5;
  const bars = laid().filter((each) => each.node.fill === '#020305');
  assert.deepEqual(
    bars.map((each) => [each.box.y, each.box.height]),
    [
      [0, 79],
      [641, 79],
    ],
  );
  screen.darken(0.6);
  const dark = laid().find((each) => each.node.id === 'cinema-dark');
  assert.equal(dark?.node.opacity, 0.6, 'the view darkened as asked');
  assert.equal(dark?.box.width, 1280, 'over the whole view');
  screen.darken(0);
  assert.equal(laid().filter((each) => each.node.id === 'cinema-dark').length, 0, 'clear, none');
});

test('the loading screen stands over the black: the logo and LOADING, told to a screen reader once as it shows', () => {
  const { screen, laid, clock } = made();
  const said: string[] = [];
  Object.assign(globalThis, { document: { ariaNotify: (words: string) => said.push(words) } });
  try {
    screen.fade(1, 0);
    screen.showLoading(true);
    screen.showLoading(true);
    clock.now = 1;
    const shown = laid();
    const black = shown.findIndex((each) => each.node.fill === '#020305' && each.node.opacity === 1);
    const logo = shown.findIndex((each) => each.node.picture?.key === 'logo');
    assert.ok(black >= 0 && logo > black, 'the logo drawn after the black, over it');
    assert.ok(wordsOf(shown).includes('LOADING'));
    assert.deepEqual(said, ['Loading'], 'said once');
    screen.showLoading(false);
    clock.now = 2;
    assert.ok(!laid().some((each) => each.node.picture?.key === 'logo'), 'gone once the scene has come');
  } finally {
    Object.assign(globalThis, { document: undefined });
  }
});

test('an insert is told to a screen reader as it shows, as nothing focuses it', () => {
  const said: string[] = [];
  const page = globalThis as unknown as Record<string, unknown>;
  page['document'] = { ariaNotify: (words: string) => said.push(words) };
  try {
    const { screen } = made();
    screen.showInsert({ key: 'chart', label: 'The captain’s chart', draw: () => undefined });
    screen.showInsert(null);
    assert.deepEqual(said, ['The captain’s chart'], 'said once, as it shows');
  } finally {
    Object.assign(globalThis, { document: undefined });
  }
});

test('an insert eases in over the view’s middle, under the white and the black, and goes as asked or cleared', () => {
  const { screen, laid, clock } = made();
  const insert = { key: 'chart', label: 'The captain’s chart', draw: () => undefined };
  const shown = () => laid().find((each) => each.node.id === 'cinema-insert');
  assert.equal(shown(), undefined, 'none until asked');
  screen.showInsert(insert);
  clock.now = 1;
  const box = shown()?.box;
  assert.ok(box, 'held over the view');
  assert.ok(Math.abs(box.x + box.width / 2 - 640) < 1 && Math.abs(box.y + box.height / 2 - 360) < 1, 'in its middle');
  assert.equal(shown()?.node.label, 'The captain’s chart', 'labelled with what it is');
  screen.flash(1);
  const ids = laid().map((each) => each.node);
  assert.ok(ids.findIndex((node) => node.id === 'cinema-insert') < ids.findIndex((node) => node.fill === '#f4f1ea'));
  screen.showInsert(null);
  clock.now = 2;
  assert.equal(shown(), undefined, 'gone once taken away');
  screen.showInsert(insert);
  screen.clear();
  clock.now = 3;
  assert.equal(shown(), undefined, 'gone with the rest when the screen is cleared');
});

test("on a phone held sideways a prompt's words keep between the stick's ring and a thumb button's width", () => {
  const was = { ...PLAYED };
  PLAYED.byPhone = true;
  try {
    // An interface size above 1 lays fewer interface px across the same CSS px: the keep holds as a share of the view.
    for (const [handed, size] of [
      [false, 1],
      [true, 1],
      [false, 1.25],
    ] as const) {
      const [css, cssHeight] = [844, 390];
      const [width, height] = [css / size, cssHeight / size];
      // As the phone's frame tells it the screen (`startPhone`), in CSS px.
      PLAYED.keep = promptKeep(css, cssHeight, handed);
      const stack = new Stack();
      const clock = { now: 0 };
      const screen = new Screen(stack, { style: { touchAction: '' } } as never, () => clock.now);
      const { ui } = fakeInterface(width, height);
      screen.showPrompt('Drag to turn them, let go to fire');
      clock.now = 2;
      const laid = laidOf(stack.node(ui), width, height);
      const words = laid.filter((each) => each.node.text);
      assert.ok(words.length > 0, 'the prompt shows');
      const ring = stickHome(css, cssHeight, handed);
      const [ringSide, thumbs] = [(handed ? ring.x - TOUCH.reach : ring.x + TOUCH.reach) / size, THUMB_SIDE / size];
      for (const { box } of words) {
        const [from, to] = [box.x, box.x + box.width];
        const clear = handed ? from >= thumbs && to <= ringSide : from >= ringSide && to <= width - thumbs;
        assert.ok(clear, `${handed ? 'left-handed' : 'right-handed'} at ${size}: ${from}..${to}`);
      }
      // Its room is the keep's own, not more: the words wrap no sooner than they must.
      const kept = laid.find((each) => Array.isArray(each.node.padding))?.node.padding as readonly number[];
      // The keep by the ring is its padding: from the left edge right-handed, from the right edge left-handed.
      const [near, edge] = handed ? [width - kept[1]!, ringSide - 8 / size] : [kept[3]!, ringSide + 8 / size];
      assert.ok(Math.abs(near - edge) <= 1, `the keep by the ring at ${size}: ${near}, not ${edge}`);
    }
  } finally {
    Object.assign(PLAYED, was);
  }
});
