import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioHost } from './audioHost.ts';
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
