import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BROWSERS_SIGN_INS, PAGE, copyText, openFile, playsAsPhone, saveFile, touchesHeld } from './page.ts';

test('a link opens in a new tab, apart from the game', () => {
  const opened: unknown[][] = [];
  const before = globalThis.window;
  Object.assign(globalThis, { window: { open: (...given: unknown[]) => opened.push(given) } });
  try {
    PAGE.open('https://example.org/');
  } finally {
    Object.assign(globalThis, { window: before });
  }
  assert.deepEqual(opened, [['https://example.org/', '_blank', 'noopener']]);
});

test('a surface held keeps every touch from the page, and takes them back once let go', () => {
  const surface = { style: { touchAction: '' } };
  touchesHeld(surface, true);
  assert.equal(surface.style.touchAction, 'none');
  touchesHeld(surface, false);
  assert.equal(surface.style.touchAction, '');
});

test('words copied go to the clipboard, and a page without one copies nothing and throws nothing', async () => {
  const copied: string[] = [];
  const clipboard = { writeText: async (words: string) => void copied.push(words) };
  Object.defineProperty(globalThis.navigator, 'clipboard', { value: clipboard, configurable: true });
  copyText('shoulder: 0.8');
  assert.deepEqual(copied, ['shoulder: 0.8']);
  Object.defineProperty(globalThis.navigator, 'clipboard', { value: undefined, configurable: true });
  assert.doesNotThrow(() => copyText('lost'));
  const refusing = { writeText: () => Promise.reject(new Error('not allowed')) };
  Object.defineProperty(globalThis.navigator, 'clipboard', { value: refusing, configurable: true });
  copyText('refused');
  await new Promise((resolve) => setTimeout(resolve, 0));
});

/** A page of one kind of element, which remembers what was made and clicked. */
function fakePage() {
  const made: Record<string, unknown>[] = [];
  const page = globalThis as unknown as Record<string, unknown>;
  const element = () => {
    const listeners = new Map<string, () => void>();
    const one: Record<string, unknown> = {
      clicked: 0,
      addEventListener: (kind: string, run: () => void) => listeners.set(kind, run),
      click: () => (one['clicked'] = Number(one['clicked']) + 1),
      fire: (kind: string) => listeners.get(kind)?.(),
    };
    made.push(one);
    return one;
  };
  page['document'] = { createElement: element };
  return {
    made,
    done: () => {
      delete page['document'];
    },
  };
}

test('a file to save is handed over as a download of its words under its name', () => {
  const { made, done } = fakePage();
  const urls: Blob[] = [];
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = (blob: Blob) => (urls.push(blob), 'blob:layout');
  URL.revokeObjectURL = () => undefined;
  saveFile('{}', 'layout.json');
  [URL.createObjectURL, URL.revokeObjectURL] = [createObjectURL, revokeObjectURL];
  done();
  assert.equal(made.length, 1);
  assert.equal(made[0]?.['download'], 'layout.json');
  assert.equal(made[0]?.['clicked'], 1);
  assert.equal(urls[0]?.type, 'application/json');
});

test('a file opened answers its words, and a chooser closed with none answers null', async () => {
  const { made, done } = fakePage();
  const opened = openFile('.json');
  const chooser = made[0] as { accept: string; files: unknown; fire: (kind: string) => void; clicked: number };
  assert.equal(chooser.accept, '.json');
  assert.equal(chooser.clicked, 1, 'the chooser opens at once');
  chooser.files = [{ text: () => Promise.resolve('{ "continents": [] }') }];
  chooser.fire('change');
  assert.equal(await opened, '{ "continents": [] }');
  const none = openFile('.json');
  (made[1] as { fire: (kind: string) => void }).fire('cancel');
  assert.equal(await none, null);
  done();
});

test("the browser's password store keeps a sign-in and gives it back, and a browser without one keeps nothing", async () => {
  const stored: unknown[] = [];
  class PasswordCredential {
    readonly type = 'password';
    readonly id: string;
    readonly password: string;
    constructor({ id, password }: { id: string; password: string }) {
      [this.id, this.password] = [id, password];
    }
  }
  const credentials = {
    store: async (credential: unknown) => void stored.push(credential),
    get: async () => stored.at(-1) ?? null,
  };
  Object.defineProperty(globalThis.navigator, 'credentials', { value: credentials, configurable: true });
  Object.assign(globalThis, { PasswordCredential });
  try {
    assert.equal(await BROWSERS_SIGN_INS.kept(), null, 'none kept yet');
    await BROWSERS_SIGN_INS.keep({ id: 'Wren', password: 'hunter22' });
    assert.deepEqual(await BROWSERS_SIGN_INS.kept(), { id: 'Wren', password: 'hunter22' });
  } finally {
    delete (globalThis as { PasswordCredential?: unknown }).PasswordCredential;
    Object.defineProperty(globalThis.navigator, 'credentials', { value: undefined, configurable: true });
  }
  await BROWSERS_SIGN_INS.keep({ id: 'Wren', password: 'hunter22' });
  assert.equal(await BROWSERS_SIGN_INS.kept(), null);
});

test('a sign-in the browser refuses as it makes it is not kept, and keeping it ends rather than failing', async () => {
  class PasswordCredential {
    constructor({ id }: { id: string }) {
      if (!id) throw new TypeError('an empty id');
    }
  }
  const credentials = { store: async () => undefined, get: async () => null };
  Object.defineProperty(globalThis.navigator, 'credentials', { value: credentials, configurable: true });
  Object.assign(globalThis, { PasswordCredential });
  try {
    await BROWSERS_SIGN_INS.keep({ id: '', password: 'hunter22' });
  } finally {
    delete (globalThis as { PasswordCredential?: unknown }).PasswordCredential;
    Object.defineProperty(globalThis.navigator, 'credentials', { value: undefined, configurable: true });
  }
});

test("a phone's page keeps the screen awake while it shows, and asks for full screen once, at a touch", async () => {
  const page = globalThis as unknown as Record<string, unknown>;
  const was = { document: page['document'], navigator: page['navigator'], addEventListener: page['addEventListener'] };
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    fullscreenEnabled: true,
    fullscreenElement: null as unknown,
    documentElement: { requestFullscreen: async () => void (fulls += 1) },
  });
  const window = new EventTarget();
  let [locks, released, fulls] = [0, 0, 0];
  const wakeLock = { request: async () => ((locks += 1), { release: async () => void (released += 1) }) };
  Object.defineProperty(globalThis, 'navigator', { value: { wakeLock }, configurable: true });
  Object.assign(page, { document: doc, addEventListener: window.addEventListener.bind(window) });
  const settle = () => new Promise((done) => setTimeout(done, 0));
  try {
    playsAsPhone(true);
    await settle();
    assert.equal(locks, 1, 'the screen kept awake');
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    await settle();
    assert.equal(released, 1, 'let go while the page is away, as the browser would');
    doc.hidden = false;
    doc.dispatchEvent(new Event('visibilitychange'));
    await settle();
    assert.equal(locks, 2, 'kept again on its return');
    const touch = Object.assign(new Event('pointerup'), { pointerType: 'touch' });
    window.dispatchEvent(touch);
    window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerType: 'touch' }));
    assert.equal(fulls, 1, 'full screen asked once');
    playsAsPhone(false);
    await settle();
    assert.equal(released, 2);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: was.navigator, configurable: true });
    Object.assign(page, { document: was.document, addEventListener: was.addEventListener });
  }
});
