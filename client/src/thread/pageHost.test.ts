import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioHost } from './audioHost.ts';
import { sendPhoneFrom } from '../ui/page.ts';
import { PageHost, wakesSound } from './pageHost.ts';

/** A page whose browser refuses its site data: reading either storage throws, as Chrome's "Don't allow sites to save
 *  data" makes it. */
function refusedPage(): void {
  const refused = () => {
    throw new Error('SecurityError: access is denied for this document');
  };
  for (const area of ['localStorage', 'sessionStorage'])
    Object.defineProperty(globalThis, area, { get: refused, configurable: true });
  Object.assign(globalThis, {
    location: { href: 'https://noshores.online/play/' },
    matchMedia: () => ({ matches: false }),
    document: { hidden: false, body: { textContent: '', style: { cssText: '' } } },
  });
}

/** The page host's own `start` and `asked` run over what they read of the host, with no page round them. */
const host = {
  desktop: null,
  view: () => ({ width: 960, height: 540, left: 0, top: 0, ratio: 1 }),
};
const asked = (message: unknown) =>
  (PageHost.prototype as unknown as { asked(message: unknown): void }).asked.call(host, message);

test('a page refused its site data still starts the game, with nothing kept', () => {
  refusedPage();
  const start = PageHost.prototype.start.call(host as unknown as PageHost, {} as OffscreenCanvas);
  assert.equal(start.kind, 'start');
  assert.deepEqual([start.local, start.session], [[], []]);
});

test('a page refused its site data lets a change to keep go, and the game goes on', () => {
  refusedPage();
  assert.doesNotThrow(() => asked({ kind: 'store', area: 'local', key: 'volume', value: '0.5' }));
  assert.doesNotThrow(() => asked({ kind: 'store', area: 'session', key: null, value: null }));
});

test('once the game has stopped its sound is shut and the page sends its thread nothing more', async () => {
  refusedPage();
  let shut = 0;
  const audio = new AudioHost(
    () => undefined,
    () =>
      ({
        state: 'running',
        currentTime: 0,
        sampleRate: 48_000,
        listener: {},
        destination: {},
        close: async () => void shut++,
        addEventListener: () => undefined,
      }) as unknown as AudioContext,
  );
  audio.wake();
  const frames: (() => void)[] = [];
  Object.assign(globalThis, { requestAnimationFrame: (frame: () => void) => frames.push(frame) });
  const posted: unknown[] = [];
  const stopping = {
    ...host,
    audio,
    ticking: true,
    frames: 0,
    events: { take: () => [], pointer: null },
    worker: { terminate: () => undefined, postMessage: (message: unknown) => posted.push(message) },
    post(message: unknown) {
      posted.push(message);
    },
    sendPads: () => undefined,
    flush: () => undefined,
  };
  const page = PageHost.prototype as unknown as { frame(): void; stop(why: string): void };
  page.frame.call(stopping);
  page.stop.call(stopping, 'The game stopped.');
  frames.shift()?.();
  await Promise.resolve();
  assert.equal(shut, 1, 'what was playing is cut off');
  assert.deepEqual(posted, [], 'no tick reaches a thread that is gone');
  assert.equal(frames.length, 0, 'and the page asks for no more frames');
  audio.wake();
  assert.equal(shut, 1, 'a press after it wakes no sound again');
  assert.equal(audio.closed, true);
});

test("a phone's sound starts as a finger lifts, and wakes again as the page comes back", async () => {
  const made = { state: 'suspended', resumed: 0 };
  const audio = new AudioHost(
    () => undefined,
    () =>
      ({
        get state() {
          return made.state;
        },
        currentTime: 0,
        sampleRate: 48_000,
        listener: {},
        destination: {},
        resume: async () => void ((made.state = 'running'), made.resumed++),
        addEventListener: () => undefined,
      }) as unknown as AudioContext,
  );
  assert.ok(wakesSound({ type: 'pointerup', pointerType: 'touch' }), "a finger's lift is the browser's gesture");
  assert.ok(
    !wakesSound({ type: 'pointerup', pointerType: 'mouse' }),
    "a mouse's lift wakes nothing more on a computer",
  );
  audio.wake();
  assert.equal(made.resumed, 1);
  made.state = 'interrupted';
  audio.back();
  await Promise.resolve();
  assert.equal(made.state, 'running', 'back from the pocket, the sound wakes without a press');
});

/** The page's own globals a phone's tests stand in for, given back after. */
function standIns(made: Record<string, unknown>): () => void {
  const before = new Map(Object.keys(made).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  for (const [name, value] of Object.entries(made))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  return () => {
    for (const [name, descriptor] of before)
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete (globalThis as Record<string, unknown>)[name];
  };
}

test("on a phone Back closes what is open through the game and never leaves the page; a computer's is the browser's", () => {
  const window = new EventTarget();
  const pushed: unknown[] = [];
  const restore = standIns({
    addEventListener: window.addEventListener.bind(window),
    history: { pushState: (state: unknown) => pushed.push(state) },
    document: Object.assign(new EventTarget(), { hidden: false }),
  });
  try {
    const posted: unknown[] = [];
    const page = Object.assign(Object.create(PageHost.prototype) as object, {
      ...host,
      phone: false,
      touched: true,
      backEntry: 'none',
      backHeard: false,
      post: (message: unknown) => posted.push(message),
    });
    const ask = (message: unknown) =>
      (PageHost.prototype as unknown as { asked(message: unknown): void }).asked.call(page, message);
    window.dispatchEvent(new Event('popstate'));
    assert.deepEqual([pushed.length, posted], [0, []], 'a computer keeps no entry and hears no Back');
    ask({ kind: 'phone', on: true });
    ask({ kind: 'phone', on: true });
    assert.equal(pushed.length, 1, 'one entry of its own, kept once');
    window.dispatchEvent(new Event('popstate'));
    assert.equal(pushed.length, 2, 'Back took it, and it is put back');
    assert.deepEqual(posted, [{ kind: 'back' }], 'and the game is told');
    const keep = () => (PageHost.prototype as unknown as { keepBack(): void }).keepBack.call(page);
    keep();
    assert.equal(pushed.length, 3, 'put back by Back alone, it is pushed again at the next touch');
    keep();
    assert.equal(pushed.length, 3, 'and only once');
    ask({ kind: 'phone', on: false });
    window.dispatchEvent(new Event('popstate'));
    assert.deepEqual(posted, [{ kind: 'back' }], "no longer a phone, Back is the browser's again");
    ask({ kind: 'phone', on: true });
    assert.equal(pushed.length, 4, 'a phone again, its entry is pushed again');
  } finally {
    restore();
  }
});

test("a phone's page put away rests its sound, and wakes it as it comes back", async () => {
  const made = { state: 'running', suspended: 0, resumed: 0 };
  const audio = new AudioHost(
    () => undefined,
    () =>
      ({
        get state() {
          return made.state;
        },
        currentTime: 0,
        sampleRate: 48_000,
        listener: {},
        destination: {},
        suspend: async () => void ((made.state = 'suspended'), made.suspended++),
        resume: async () => void ((made.state = 'running'), made.resumed++),
        addEventListener: () => undefined,
      }) as unknown as AudioContext,
  );
  audio.wake();
  const doc = { hidden: true };
  const restore = standIns({ document: doc });
  try {
    for (const phone of [false, true]) {
      const page = { phone, touched: true, audio, post: () => undefined };
      const shown = (PageHost.prototype as unknown as { shown(): void }).shown;
      doc.hidden = true;
      shown.call(page);
      await Promise.resolve();
      assert.equal(made.suspended, phone ? 1 : 0, phone ? 'a phone rests it' : "a computer's plays on as before");
      doc.hidden = false;
      shown.call(page);
      await Promise.resolve();
      assert.equal(made.state, 'running');
    }
  } finally {
    restore();
  }
});

test('a phone whose graphics device is lost starts again by itself once a minute at most, else a tap starts it', () => {
  const kept = new Map<string, string>();
  const window = new EventTarget();
  let reloads = 0;
  let now = 1_000_000;
  const body = { textContent: '', style: { cssText: '' } };
  const restore = standIns({
    sessionStorage: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
    },
    location: { reload: () => void (reloads += 1) },
    document: { hidden: false, body },
    addEventListener: window.addEventListener.bind(window),
  });
  const realNow = Date.now;
  Date.now = () => now;
  try {
    const told: boolean[] = [];
    sendPhoneFrom((playing) => told.push(playing));
    const stop = (phone: boolean, lost: boolean) => {
      const page = { phone, ended: false, audio: { close: () => undefined }, worker: { terminate: () => undefined } };
      PageHost.prototype.stop.call(page as unknown as PageHost, 'The graphics device was lost (gone).', lost);
    };
    stop(true, true);
    assert.deepEqual([reloads, told], [1, [false]], 'started again at once, the screen let sleep');
    now += 30_000;
    stop(true, true);
    assert.equal(reloads, 1, 'not again within a minute');
    assert.equal(body.textContent, 'The graphics device was lost. Tap to start again.');
    window.dispatchEvent(new Event('pointerup'));
    assert.equal(reloads, 2, 'a tap starts it');
    now += 61_000;
    stop(true, true);
    assert.equal(reloads, 3, 'a minute on, by itself again');
    stop(false, true);
    assert.equal(body.textContent, 'The graphics device was lost (gone).', "a computer's words as before");
    // Lost while put away, it starts again as the page shows.
    now += 61_000;
    const doc = (globalThis as unknown as { document: { hidden: boolean } }).document;
    doc.hidden = true;
    const away = {
      phone: true,
      ended: false,
      touched: false,
      audio: { close: () => undefined },
      worker: { terminate: () => undefined },
      post: () => undefined,
    };
    PageHost.prototype.stop.call(away as unknown as PageHost, 'lost', true);
    assert.equal(reloads, 3, 'not while hidden');
    doc.hidden = false;
    (PageHost.prototype as unknown as { shown(): void }).shown.call(away);
    assert.equal(reloads, 4, 'but as it shows again');
  } finally {
    Date.now = realNow;
    sendPhoneFrom(null as never);
    restore();
  }
});
