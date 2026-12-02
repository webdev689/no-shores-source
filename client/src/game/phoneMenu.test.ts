import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { GearState } from '../network/gearMessages.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import { Stack } from '../ui/stack.ts';
import { Interface, type UiEvent } from '../ui/ui.ts';
import { fakeInterface, phoneMisfits, wordsOf } from '../ui/uiForTests.ts';
import { PHONE } from '../player/phone.ts';
import { OPEN_AT, TABS, type View } from './gearScreen.ts';
import { sampleGear } from './gearShots.ts';
import { startGearWindow } from './gearWindow.ts';
import { setItemRules } from './itemStats.ts';
import { KEEPER_KINDS } from './keepers.ts';
import { FakeEvent, fakeWindow } from './pageForTests.ts';

// An item's fight numbers are the room's rules', as the game gives them to its pages.
const ROOM_WASM = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
setItemRules(startCombatRules(new WebAssembly.Module(await readFile(ROOM_WASM))));

/** A phone upright, a small one upright, and one held sideways. */
const PHONES = [
  [390, 844],
  [360, 640],
  [844, 390],
] as const;
const VIEWS: readonly View[] = [...TABS, ...KEEPER_KINDS, 'harbourmaster', 'board'];

/** The menu on a fake page `width` by `height`, its presses a thumb's at least, as the game draws it on a phone. */
function phoneMenu(width: number, height: number, gear: GearState = { ...sampleGear(), level: 24, prestige: 84 }) {
  const { window } = fakeWindow();
  Object.assign(globalThis, {
    devicePixelRatio: 1,
    innerWidth: width,
    innerHeight: height,
    setInterval: () => 0,
    requestAnimationFrame: () => 0,
  });
  Object.assign(globalThis.document, { exitPointerLock: () => undefined, hidden: false });
  const here = () => ({ gear, ask: () => undefined, forge: null, dress: null });
  const stack = new Stack();
  stack.add(
    startGearWindow(
      () => false,
      null,
      here,
      () => null,
      () => null,
      () => false,
      here,
      {
        week: () => null,
        kept: () => null,
      },
    ),
  );
  const { ui } = fakeInterface(width, height);
  ui.thumbs = 44;
  const frame = (events: UiEvent[] = []) => {
    ui.frame({ width, height, scale: 1 }, events, 1 / 60);
    ui.draw(stack.node(ui));
  };
  const open = (view: View) => {
    window.dispatchEvent(new FakeEvent(OPEN_AT, { detail: { view } }));
    for (let each = 0; each < 4; each++) frame();
  };
  const tap = (id: string) => {
    const box = ui.boxOf(id);
    assert.ok(box, `${id} is laid`);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    frame([
      { kind: 'pointer', x, y },
      { kind: 'down', x, y, button: 0 },
      { kind: 'up', x, y, button: 0 },
    ]);
    for (let each = 0; each < 3; each++) frame();
  };
  return { ui, open, tap, misfits: () => phoneMisfits(ui.laid, width, height) };
}

for (const [width, height] of PHONES)
  test(`on a ${width} by ${height} phone every tab and station stands in the view, each press a thumb's`, () => {
    const { open, misfits } = phoneMenu(width, height);
    const found = VIEWS.flatMap((view) => {
      open(view);
      return misfits().map((misfit) => `${view}: ${misfit}`);
    });
    assert.deepEqual(found, []);
  });

test("on a phone Settings' every tab and the Compendium's every book stand in the view, each press a thumb's", () => {
  for (const [width, height] of PHONES) {
    const { ui, open, tap, misfits } = phoneMenu(width, height);
    const found: string[] = [];
    open('settings');
    PHONE.on = true;
    try {
      for (const tab of ['graphics', 'audio', 'controls', 'gameplay', 'account']) {
        tap(`settings-${tab}`);
        found.push(...misfits().map((misfit) => `settings ${tab}: ${misfit}`));
        if (tab === 'controls') assert.ok(wordsOf(ui.laid).includes('Swipe'), "Controls shows the phone's touches");
      }
    } finally {
      PHONE.on = false;
    }
    open('compendium');
    const books = ui.laid.flatMap((each) => (each.node.id?.match(/^compendium-tab-[a-z]+$/) ? [each.node.id] : []));
    assert.ok(books.length >= 8, 'the Compendium shows its books');
    for (const book of books) {
      tap(book);
      found.push(...misfits().map((misfit) => `${book}: ${misfit}`));
    }
    assert.deepEqual(found, [], `${width} by ${height}`);
  }
});

test('the PC draws its presses as sized, a thumb asked only on a phone', () => {
  assert.equal(new Interface(fakeInterface().ui.renderer).thumbs, 0);
});

test("on a phone every tab's name keeps its tab's inner margin, none reworded, a notch's insets too", () => {
  const notched = [
    [390, 844, { top: 47, right: 0, bottom: 34, left: 0 }],
    [844, 390, { top: 0, right: 47, bottom: 21, left: 47 }],
  ] as const;
  for (const [width, height, safe] of [...PHONES.map(([across, down]) => [across, down, null] as const), ...notched]) {
    const was = { ...PHONE };
    if (safe) Object.assign(PHONE, { on: true, width, height, upright: height >= width, safe });
    const { ui, open } = phoneMenu(width, height);
    open('character');
    for (const tab of TABS) {
      const box = ui.boxOf(`tab-${tab}`);
      assert.ok(box, `${width}x${height}: ${tab} laid`);
      const name = ui.laid.find(
        (each) =>
          each.node.text?.words === tab.toUpperCase() &&
          each.box.x >= box.x - 1 &&
          each.box.x < box.x + box.width &&
          each.box.y >= box.y &&
          each.box.y < box.y + box.height,
      );
      assert.ok(name, `${width}x${height}: ${tab}'s name in its tab`);
      const [left, right] = [name.box.x - box.x, box.x + box.width - (name.box.x + name.box.width)];
      assert.ok(left >= 8 && right >= 8, `${width}x${height}: ${tab} has ${left} and ${right} px either side`);
    }
    Object.assign(PHONE, was);
  }
});

test('on a phone no row of tabs stands half empty: each spans the top line as the full rows do', () => {
  for (const [width, height] of PHONES) {
    const { ui, open } = phoneMenu(width, height);
    open('character');
    const boxes = TABS.map((tab) => ui.boxOf(`tab-${tab}`)).filter((box) => box !== null);
    assert.equal(boxes.length, TABS.length, `${width}x${height}: every tab laid`);
    const rows = new Map<number, { left: number; right: number }>();
    for (const box of boxes) {
      const row = rows.get(box.y) ?? { left: Infinity, right: -Infinity };
      rows.set(box.y, { left: Math.min(row.left, box.x), right: Math.max(row.right, box.x + box.width) });
    }
    const spans = [...rows.values()];
    const [left, right] = [Math.min(...spans.map((row) => row.left)), Math.max(...spans.map((row) => row.right))];
    for (const row of spans)
      assert.ok(
        row.left === left && right - row.right <= 3,
        `${width}x${height}: ${JSON.stringify(row)} of ${left}-${right}`,
      );
  }
});

test("on a phone the menu stands inside the screen's safe area, clear of a notch, its corners and its home bar", () => {
  for (const [width, height, safe] of [
    [390, 844, { top: 47, right: 0, bottom: 34, left: 0 }],
    [844, 390, { top: 0, right: 47, bottom: 21, left: 47 }],
  ] as const) {
    const was = { ...PHONE };
    Object.assign(PHONE, { on: true, width, height, upright: height >= width, safe });
    try {
      const { ui, open } = phoneMenu(width, height);
      const outside: string[] = [];
      for (const view of VIEWS) {
        open(view);
        for (const each of ui.laid) {
          // What is drawn of it: a list's rows scrolled out of its window are clipped away.
          const clip = each.clip;
          const [x, y] = [Math.max(each.box.x, clip.x), Math.max(each.box.y, clip.y)];
          const across = Math.min(each.box.x + each.box.width, clip.x + clip.width) - x;
          const down = Math.min(each.box.y + each.box.height, clip.y + clip.height) - y;
          const shown = each.node.press || each.node.text || each.node.role;
          if (!shown || across <= 0 || down <= 0) continue;
          const out =
            x < safe.left || y < safe.top || x + across > width - safe.right || y + down > height - safe.bottom;
          if (out) outside.push(`${view}: ${each.node.id ?? wordsOf([each])[0]} at ${x},${y} ${across}x${down}`);
        }
      }
      assert.deepEqual(outside, [], `${width}x${height}`);
    } finally {
      Object.assign(PHONE, was);
    }
  }
});
