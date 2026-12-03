import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BINDS } from '../player/input.ts';
import { fakeInterface, laidOf, laidWith, nodesOf } from '../ui/uiForTests.ts';
import { sizesOf } from './gearNodes.ts';
import { emblemOf } from '../plus/emblemArt.ts';
import { bannerNode, footerNode, tabsNode } from './gearShell.ts';

test('where keys show, a tab’s name steps down a size once it and its keycap would not fit the tab together', () => {
  const { ui } = fakeInterface(1500, 1080);
  // Words as the game's face draws them, about 14 px a letter at the larger size and 7 at the smaller.
  Object.assign(ui.renderer, { measure: (words: string, size: number) => words.length * (size === 2 ? 14 : 7) });
  const sizeAt = (across: number, view: { width: number; height: number }) =>
    nodesOf(tabsNode(ui, 'journal', across, view, 1)).find((node) => node.text?.words === 'CHARACTER')?.text?.size;
  // Eight tabs of 160 px: CHARACTER alone takes 126 + 16, with its keycap and the gap 168.
  // The top line's sides (18 each) and the account's mark (60) stand beside them.
  const across = 8 * 160 + 36 + 36 + 60;
  assert.equal(sizeAt(across, { width: 1500, height: 1080 }), 1, 'with keys: name and keycap would overrun');
  assert.equal(sizeAt(across, { width: 1400, height: 1080 }), 2, 'without keys: the name alone fits');
});

test("on the pad a tab's keycap is the pad's button, never its name's words", () => {
  const { ui } = fakeInterface(1600, 1080);
  BINDS.device = 'pad';
  try {
    const words = nodesOf(tabsNode(ui, 'journal', 8 * 200 + 36 + 36 + 60, { width: 1600, height: 1080 }, 1)).flatMap(
      (node) => (typeof node.text?.words === 'string' ? [node.text.words] : []),
    );
    assert.ok(!words.some((said) => said.startsWith('pad:')), words.join(' | '));
  } finally {
    BINDS.device = 'keys';
  }
});

test("on a phone the footer's hints wrap inside the window, its presses beside them", () => {
  const hints = [
    ['Click', 'Acquire'],
    ['Hold', 'Buy'],
    ['character', 'Open Character'],
    ['Esc', 'Dismiss'],
  ] as const;
  const close = { id: 'close', width: 100, height: 20 };
  const foot = footerNode('', '#fff', hints, [close], sizesOf(412, 915, 1));
  const laid = laidOf({ width: 'grow', direction: 'column', children: [foot] }, 380, 900);
  const past = laid.filter((each) => each.box.x + each.box.width > 380);
  assert.deepEqual(
    past.map((each) => each.node.id ?? each.node.text?.words),
    [],
    'nothing past the edge',
  );
  assert.ok(laidWith(laid, 'close'), 'Close laid');
});

test("the menu's banner draws its emblem's fine drawing at twice its cells, as wide as the banner holds", () => {
  const { ui } = fakeInterface(1600, 1080);
  for (const room of [1203, 1450, 801]) {
    Object.assign(ui, {
      boxOf: (id: string) => (id === 'gear-banner' ? { x: 0, y: 0, width: room, height: 96 } : null),
    });
    const banner = nodesOf(
      bannerNode(ui, emblemOf('forged_in_the_vale'), 'Mariner', null, null, false, sizesOf(1600, 1080, 1)),
    ).find((node) => node.picture?.key.startsWith('emblem '));
    const pixel = banner?.picture?.pixel;
    assert.ok(banner && pixel, `an emblem at ${room}`);
    assert.equal(pixel.height, 48, 'the fine drawing');
    assert.deepEqual([banner.width, banner.height], [pixel.width * 2, pixel.height * 2], `whole at ${room}`);
    assert.ok(Number(banner.width) <= room && Number(banner.width) > room - 8, 'as wide as it holds');
  }
});
