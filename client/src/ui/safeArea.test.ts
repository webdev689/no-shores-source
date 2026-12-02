import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { NO_INSETS, safeInsets } from './safeArea.ts';

/** `run` on a page whose root the browser resolved to `padding`, each side's pixels as a browser writes a resolved
 *  padding ("47px"). */
function onPage(padding: Record<string, string> | null, run: () => void): void {
  const kept = { document: globalThis.document, getComputedStyle: globalThis.getComputedStyle };
  const root = {};
  Object.assign(globalThis, {
    document: padding ? { documentElement: root } : {},
    getComputedStyle: (element: unknown) => {
      assert.equal(element, root, "the root's style is the one read");
      return { getPropertyValue: (name: string) => padding?.[name] ?? '' };
    },
  });
  try {
    run();
  } finally {
    Object.assign(globalThis, kept);
  }
}

test("the safe area's insets are read from the page's root's padding, in the pixels the browser laid", () => {
  const notched = { 'padding-top': '47px', 'padding-right': '0px', 'padding-bottom': '34px', 'padding-left': '0px' };
  onPage(notched, () => assert.deepEqual(safeInsets(), { top: 47, right: 0, bottom: 34, left: 0 }));
  const sideways = {
    'padding-top': '0px',
    'padding-right': '47px',
    'padding-bottom': '20.5px',
    'padding-left': '47px',
  };
  onPage(sideways, () => assert.deepEqual(safeInsets(), { top: 0, right: 47, bottom: 20.5, left: 47 }));
  onPage(null, () => assert.deepEqual(safeInsets(), NO_INSETS, 'a page without a root has none'));
  onPage({ 'padding-top': 'env(safe-area-inset-top)' }, () => assert.deepEqual(safeInsets(), NO_INSETS, 'nor unread'));
});

test("the page's root is padded by the browser's insets, its body fixed over the whole screen", async () => {
  const page = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  // Every rule naming the selector last before its brace, together.
  const rule = (selector: string) =>
    [...page.matchAll(new RegExp(`\\n\\s*${selector} \\{([^}]*)\\}`, 'g'))].map((each) => each[1]).join('');
  const padding = rule('html')
    .match(/padding:([^;]*);/)?.[1]
    ?.replace(/\s+/g, ' ')
    .trim();
  assert.equal(
    padding,
    'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)',
  );
  assert.ok(rule('html').includes('box-sizing: border-box'), 'the root no larger than the screen');
  for (const said of ['position: fixed', 'inset: 0']) assert.ok(rule('body').includes(said), `the body: ${said}`);
  assert.match(page, /viewport-fit=cover/);
});
