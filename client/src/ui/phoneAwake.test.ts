// A phone's screen kept awake while it plays, let sleep after three minutes with no touch and kept again at the next.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { AWAKE_IDLE_MS, playsAsPhone } from './page.ts';

test('the screen is let go after three minutes with no touch, and kept again at the next touch', async (context: TestContext) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const page = globalThis as unknown as Record<string, unknown>;
  const was = { document: page['document'], navigator: page['navigator'], addEventListener: page['addEventListener'] };
  const doc = Object.assign(new EventTarget(), { hidden: false, fullscreenEnabled: false });
  const window = new EventTarget();
  let [locks, released] = [0, 0];
  const wakeLock = { request: async () => ((locks += 1), { release: async () => void (released += 1) }) };
  Object.defineProperty(globalThis, 'navigator', { value: { wakeLock }, configurable: true });
  Object.assign(page, { document: doc, addEventListener: window.addEventListener.bind(window) });
  const settle = async () => {
    for (let turn = 0; turn < 5; turn++) await Promise.resolve();
  };
  try {
    playsAsPhone(true);
    await settle();
    assert.equal(locks, 1);
    context.mock.timers.tick(AWAKE_IDLE_MS - 1000);
    window.dispatchEvent(new Event('pointerdown'));
    context.mock.timers.tick(AWAKE_IDLE_MS - 1);
    await settle();
    assert.equal(released, 0, 'a touch keeps it awake three minutes more');
    context.mock.timers.tick(1);
    await settle();
    assert.equal(released, 1, 'three minutes with no touch: the screen may sleep');
    window.dispatchEvent(new Event('pointerdown'));
    await settle();
    assert.equal(locks, 2, 'kept again at the next touch');
    playsAsPhone(false);
    await settle();
    assert.equal(released, 2);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: was.navigator, configurable: true });
    Object.assign(page, { document: was.document, addEventListener: was.addEventListener });
  }
});
