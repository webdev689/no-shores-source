import { builtFile } from '../../../server/builtForTests.ts';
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
const ROOM_WASM = builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url));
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

/** The four phones the menu is measured on, upright and sideways. */
const SIZES = [
  [390, 844],
  [844, 390],
  [360, 640],
  [640, 360],
] as const;

/** On the phone `width` by `height`, how much of the view each page's chrome takes: the view less what shows of the
 *  page's content (the body; in Settings its panel), as a share of the view's area. */
function chromeShares(width: number, height: number): Record<string, number> {
  const was = { ...PHONE };
  Object.assign(PHONE, { on: true, width, height, upright: height >= width, inward: 1 });
  try {
    const { ui, open } = phoneMenu(width, height);
    const share = (id: string) => {
      const laid = ui.laid.find((each) => each.node.id === id);
      assert.ok(laid, `${width}x${height}: ${id} laid`);
      // What shows of it: a panel taller than its room scrolls, clipped.
      const { box, clip } = laid;
      const across = Math.min(box.x + box.width, clip.x + clip.width) - Math.max(box.x, clip.x);
      const down = Math.min(box.y + box.height, clip.y + clip.height) - Math.max(box.y, clip.y);
      return Math.round((1 - (across * down) / (width * height)) * 100) / 100;
    };
    const shares: Record<string, number> = {};
    for (const view of ['character', 'inventory', 'compendium', 'settings'] as const) {
      open(view);
      shares[view] = share(view === 'settings' ? 'settings-list' : 'gear-body');
    }
    return shares;
  } finally {
    Object.assign(PHONE, was);
  }
}

/** The chrome's share of each view as the menu was laid before its tabs became one strip, its banner the Character
 *  tab's alone, and Settings' tabs a strip with its exits at Account's foot. */
const CHROME_BEFORE: Record<string, Record<string, number>> = {
  '390x844': { character: 0.44, inventory: 0.44, compendium: 0.44, settings: 0.61 },
  '844x390': { character: 0.5, inventory: 0.5, compendium: 0.5, settings: 0.67 },
  '360x640': { character: 0.56, inventory: 0.56, compendium: 0.56, settings: 0.76 },
  '640x360': { character: 0.54, inventory: 0.54, compendium: 0.54, settings: 0.73 },
};

test("on a phone the menu's chrome leaves the content the room, upright and sideways", () => {
  for (const [width, height] of SIZES) {
    const shares = chromeShares(width, height);
    for (const [view, share] of Object.entries(shares)) {
      const before = CHROME_BEFORE[`${width}x${height}`]?.[view] ?? 0;
      // The Character tab keeps its banner; every other page takes back at least a tenth of the view.
      const most = view === 'character' ? before : before - 0.1;
      assert.ok(share <= most, `${width}x${height} ${view}: chrome ${share}, before ${before}`);
    }
  }
});

test("on a phone the menu's tabs are one row a finger scrolls, every tab one width, the chosen brought into view", () => {
  for (const [width, height] of SIZES) {
    const was = { ...PHONE };
    Object.assign(PHONE, { on: true, width, height, upright: height >= width, inward: 1 });
    try {
      const { ui, open } = phoneMenu(width, height);
      for (const view of ['settings', 'character', 'guild'] as const) {
        open(view);
        const strip = ui.boxOf('gear-tabs');
        const boxes = TABS.map((tab) => ui.boxOf(`tab-${tab}`));
        assert.ok(strip && boxes.every(Boolean), `${width}x${height}: the strip and its tabs`);
        assert.equal(new Set(boxes.map((box) => box?.y)).size, 1, `${width}x${height}: one row`);
        assert.equal(new Set(boxes.map((box) => box?.width)).size, 1, `${width}x${height}: one width`);
        const shown = ui.boxOf(`tab-${view}`);
        assert.ok(
          shown && shown.x >= strip.x && shown.x + shown.width <= strip.x + strip.width,
          `${width}x${height}: ${view} in view`,
        );
      }
    } finally {
      Object.assign(PHONE, was);
    }
  }
});

test("on a phone a keeper's window names the keeper once, its title in the window's middle, the wares the lower half", () => {
  for (const [width, height] of SIZES.filter(([across, down]) => down > across)) {
    const was = { ...PHONE };
    Object.assign(PHONE, { on: true, width, height, upright: true, inward: 1 });
    try {
      const { ui, open } = phoneMenu(width, height);
      open('weaponsmith');
      const named = wordsOf(ui.laid).filter((said) => /weaponsmith/i.test(said) && !/^weaponsmith's/i.test(said));
      assert.equal(named.length, 1, `${width}x${height}: ${JSON.stringify(named)}`);
      const title = ui.laid.find((each) => each.node.text && /weaponsmith/i.test(String(each.node.text.words)));
      const window = ui.boxOf('gear-screen');
      assert.ok(title && window);
      const middle = title.box.x + title.box.width / 2;
      assert.ok(Math.abs(middle - (window.x + window.width / 2)) <= 4, `${width}x${height}: title at ${middle}`);
      const rows = ui.boxOf('npc-rows');
      const body = ui.boxOf('gear-body');
      // The lower half of the body (on the smallest phone, as near it as the keeper's crest allows).
      const share = height >= 844 ? 0.5 : 0.56;
      assert.ok(
        rows && body && rows.y - body.y <= body.height * share,
        `${width}x${height}: the wares from ${rows?.y}`,
      );
    } finally {
      Object.assign(PHONE, was);
    }
  }
});

test("on a phone a window's pieces share one left edge, its frame 8 px in, its grids fill their width, more is faded", () => {
  for (const [width, height] of SIZES) {
    const was = { ...PHONE };
    const safe =
      height > width ? { top: 47, right: 0, bottom: 34, left: 0 } : { top: 0, right: 47, bottom: 21, left: 47 };
    Object.assign(PHONE, { on: true, width, height, upright: height >= width, inward: 1, safe });
    try {
      const { ui, open } = phoneMenu(width, height);
      open('character');
      const window = ui.boxOf('gear-screen');
      assert.ok(window, `${width}x${height}`);
      assert.deepEqual([window.x, window.y], [safe.left + 8, safe.top + 8], `${width}x${height}: the frame 8 px in`);
      const edge = (id: string) => ui.boxOf(id)?.x;
      const content = (ui.boxOf('gear-body')?.x ?? 0) + 12;
      if (height >= 480) assert.equal(edge('gear-banner'), content, `${width}x${height}: the banner's edge`);
      assert.equal(edge('tab-character'), content, `${width}x${height}: the tabs' edge`);
      open('inventory');
      const held = ui.boxOf('gear-held');
      assert.ok(held, `${width}x${height}: the page held`);
      const rows = new Map<number, { right: number; count: number }>();
      for (const each of ui.laid)
        // The inventory's tiles, 64 px a side.
        if (each.node.width === 64 && each.node.height === 64) {
          const row = rows.get(each.box.y) ?? { right: 0, count: 0 };
          rows.set(each.box.y, { right: Math.max(row.right, each.box.x + each.box.width), count: row.count + 1 });
        }
      assert.ok(rows.size >= 2, `${width}x${height}: the grids' rows found`);
      // Every full row (a grid's last may hold fewer) ends at the page's edge.
      const most = Math.max(...[...rows.values()].map((row) => row.count));
      for (const [row, { right }] of [...rows].filter(([, { count }]) => count === most))
        assert.ok(held.x + held.width - right <= 6, `${width}x${height}: a grid's row at ${row} ends ${right}`);
      // Scrolled content says there is more where it runs on below.
      const body = ui.boxOf('gear-body');
      if (body && held.y + held.height > body.y + body.height + 1)
        assert.ok(ui.boxOf('gear-body-fade-foot'), `${width}x${height}: a fade at the foot`);
      open('compendium');
      const books = ui.laid.filter((each) => each.node.id?.match(/^compendium-tab-[a-z]+$/));
      const right = Math.max(...books.map((each) => each.box.x + each.box.width));
      const tabs = ui.boxOf('compendium-tabs');
      assert.ok(
        tabs && tabs.x + tabs.width - right <= 6,
        `${width}x${height}: the books end ${right} of ${JSON.stringify(tabs)}`,
      );
      for (const book of books) {
        const name = ui.laid.find((each) => each.parent === book && each.node.text && each.box.width > 30);
        if (name) assert.ok(name.box.x - book.box.x >= 8, `${width}x${height}: ${book.node.id}'s name 8 px in`);
      }
    } finally {
      Object.assign(PHONE, was);
    }
  }
});

test("on a phone the Character page's columns take the room's width, the worn items' names whole", () => {
  for (const [width, height] of SIZES) {
    const was = { ...PHONE };
    Object.assign(PHONE, { on: true, width, height, upright: height >= width, inward: 1 });
    try {
      const { ui, open } = phoneMenu(width, height);
      open('character');
      for (let frame = 0; frame < 4; frame++) open('character');
      const cut = ui.laid.flatMap((each) => {
        const said = each.node.text?.ellipsis ? String(each.node.text.words) : null;
        const shown = each.lines.map((line) => line.map((span) => span.words).join('')).join('');
        return said !== null && shown !== said ? [`"${said}" shown "${shown}"`] : [];
      });
      assert.deepEqual(cut, [], `${width}x${height}`);
    } finally {
      Object.assign(PHONE, was);
    }
  }
});
