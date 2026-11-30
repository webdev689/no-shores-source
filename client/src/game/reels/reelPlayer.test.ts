import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlateSource } from '../../cinema/plates/plateView.ts';
import { Screen } from '../../cinema/screen.ts';
import { countingGpu } from '../../gpuForTests.ts';
import { Stack } from '../../ui/stack.ts';
import { fakeInterface, laidOf, wordsOf } from '../../ui/uiForTests.ts';
import { drawnAtOnce } from './reelsForTests.ts';
import { FADE_S, timeReel } from '../../cinema/plates/reel.ts';
import {
  BACK_IN_S,
  BLACK_IN_S,
  BLACK_OUT_S,
  INTO_S,
  LAST_HOLD_S,
  RISE_S,
  ReelPlayer,
  SKIP_FADE_S,
  typedSeconds,
} from './reelPlayer.ts';

test("a reel's line is typed for as long as the dialogue types it, its stops held", () => {
  assert.ok(Math.abs(typedSeconds('Two.') - 4 / 28) < 0.02);
  assert.ok(typedSeconds('One. Two.') > typedSeconds('One  Two.') + 0.25, 'a stop inside the line is held');
});

const REELS = {
  fixture: {
    who: 'teller',
    plates: [{ picture: 'expanse', seed: 1, seconds: 3, from: [0.5, 0.5, 1], to: [0.5, 0.5, 1], lines: ['A line.'] }],
  },
} as const;

/** A player on a GPU that draws nothing, its screen on a stand-in surface. */
function player() {
  const stack = new Stack();
  const surface = { style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  const screen = new Screen(stack, surface, () => 0);
  const cast = { speakers: { teller: { name: 'Teller', voice: 'teller', colour: null } }, voices: {} };
  return new ReelPlayer({
    gpu: countingGpu().gpu,
    stack,
    screen,
    cast,
    reels: REELS,
    soundOut: () => null,
    viewSize: () => ({ width: 64, height: 36 }),
  });
}

test('a reel no story holds ends at once', async () => {
  await player().playReel('missing');
});

test('a reel whose plates cannot be drawn goes back to the view, and so does one taken away while they are drawn', async () => {
  // Here there is no canvas to draw on, so drawing fails as a broken plate would.
  const failing = player();
  let over = false;
  const failed = failing.playReel('fixture').then(() => (over = true));
  for (let frames = 0; !over && frames < 200; frames++) {
    await new Promise((resolve) => setImmediate(resolve));
    failing.frame(1 / 20, false);
  }
  await failed;
  assert.equal(failing.shown, false, 'back to the view through the black');
  const removed = player();
  const ended = removed.playReel('fixture');
  removed.remove();
  await ended;
  assert.equal(removed.shown, false);
});

/** A player whose plates draw at once into a view that records each draw, its screen's fades and bars kept in order
 *  with the reel's own time. */
function staged(
  draw: () => PlateSource = drawnAtOnce,
  view: () => { draw(): void; destroy(): void } = () => ({ draw: () => undefined, destroy: () => undefined }),
) {
  const stack = new Stack();
  const said: string[] = [];
  let time = 0;
  const screen = {
    fade: (opacity: number, seconds: number) => void said.push(`${time.toFixed(1)} fade ${opacity} ${seconds}`),
    bars: (shown: boolean) => void said.push(`${time.toFixed(1)} bars ${shown}`),
    showLoading: () => undefined,
    showSkip: () => undefined,
    skipClear: () => ({ width: 0, height: 0 }),
    holdTouches: () => undefined,
  };
  const cast = { speakers: { teller: { name: 'Teller', voice: 'teller', colour: null } }, voices: {} };
  const reels = new ReelPlayer({
    ...{ gpu: countingGpu().gpu, stack, screen, cast, reels: REELS, soundOut: () => null },
    viewSize: () => ({ width: 64, height: 36 }),
    draw,
    view,
  });
  const STEP_S = 1 / 20;
  /** Steps until `until` holds, at most `most` seconds; the time it took. */
  const run = (until: () => boolean, skip = false, most = 60) => {
    const from = time;
    while (!until() && time - from < most) {
      reels.frame(STEP_S, skip);
      time += STEP_S;
    }
    return time - from;
  };
  return { reels, said, run, near: (seconds: number, wanted: number) => Math.abs(seconds - wanted) <= STEP_S * 1.5 };
}

test('a reel plays as a scene: the view fades to black, black holds, the plates rise, and the view comes back after', async () => {
  const { reels, said, run, near } = staged();
  let ended = false;
  const played = reels.playReel('fixture').then(() => (ended = true));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(reels.stage, 'into');
  assert.equal(reels.after, undefined, 'nothing drawn over the view while it fades');
  assert.ok(
    near(
      run(() => reels.stage === 'black'),
      INTO_S,
    ),
    'the view to black',
  );
  assert.ok(
    near(
      run(() => reels.stage === 'reel'),
      BLACK_IN_S,
    ),
    'black held',
  );
  assert.notEqual(reels.after, undefined, 'the plates over the view');
  assert.ok(
    said.includes(`${(INTO_S + BLACK_IN_S).toFixed(1)} fade 0 ${RISE_S}`),
    `the plate rises: ${said.join('; ')}`,
  );
  const timed = timeReel(REELS.fixture, typedSeconds);
  const shown = run(() => reels.stage === 'out');
  const lastLine = timed.plates[0]?.lines[0]?.end ?? 0;
  assert.ok(near(shown - lastLine, LAST_HOLD_S + FADE_S), `held after its last line, then fallen: ${shown - lastLine}`);
  assert.ok(
    near(
      run(() => reels.stage === 'back'),
      BLACK_OUT_S,
    ),
    'black held after',
  );
  assert.equal(ended, false, 'her ask waits for the view');
  assert.ok(
    near(
      run(() => reels.stage === null),
      BACK_IN_S,
    ),
    'the view back',
  );
  await played;
  assert.ok(ended);
  assert.deepEqual(
    said.map((line) => line.split(' ').slice(1).join(' ')),
    [`fade 1 ${INTO_S}`, 'fade 1 0', `fade 0 ${RISE_S}`, 'bars true', 'fade 1 0', 'bars false', `fade 0 ${BACK_IN_S}`],
  );
});

test('a skip keeps the fades, each short, never a cut', async () => {
  const { reels, said, run, near } = staged();
  const played = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  run(() => reels.stage === 'reel');
  said.length = 0;
  const skipped = run(() => reels.stage === 'out', true);
  assert.ok(said[0]?.endsWith(`fade 1 ${SKIP_FADE_S}`), `to black over the plates: ${said.join('; ')}`);
  assert.ok(skipped > SKIP_FADE_S, 'the plates showing under the fade');
  assert.ok(
    near(
      run(() => reels.stage === null),
      SKIP_FADE_S * 2,
    ),
    'black, then the view back, short',
  );
  assert.ok(said.some((line) => line.endsWith(`fade 0 ${SKIP_FADE_S}`)));
  await played;
});

test('Space still held as the view comes back leaves it coming back, and the next reel is not skipped by it, held through', async () => {
  const { reels, said, run } = staged();
  const played = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  run(() => false, false, 0.1);
  run(() => reels.stage === null, true);
  await played;
  assert.ok(said.at(-1)?.endsWith(`fade 0 ${SKIP_FADE_S}`), `the view back last: ${said.join('; ')}`);
  const next = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  run(() => reels.stage === 'reel', true);
  assert.equal(reels.stage, 'reel', 'held on through the next reel’s way in, it skips nothing');
  run(() => false, true, 1.5);
  assert.equal(reels.stage, 'reel', 'nor its plates: the next reel needs a fresh press');
  run(() => false, false, 0.1);
  run(() => reels.stage !== 'reel', true, 2);
  assert.equal(reels.stage, 'out', 'a fresh hold skips it');
  reels.stop();
  await next;
});

test("a scene said over a reel is typed under its first plate in its lines' place, the plate held for them", async () => {
  const { reels, run, near } = staged();
  const over = ['A first line said over.', 'And a second one, longer than the plate.'];
  const played = reels.playReel('fixture', over);
  await new Promise((resolve) => setImmediate(resolve));
  run(() => reels.stage === 'reel');
  const timed = timeReel({ ...REELS.fixture, plates: [{ ...REELS.fixture.plates[0], lines: over }] }, typedSeconds);
  const shown = run(() => reels.stage === 'out');
  const lastLine = timed.plates[0]?.lines.at(-1)?.end ?? 0;
  assert.ok(lastLine > REELS.fixture.plates[0].seconds, 'longer than the plate alone');
  assert.ok(near(shown - lastLine, LAST_HOLD_S + FADE_S), `held after the last line said over it: ${shown - lastLine}`);
  run(() => reels.stage === null);
  await played;
});

test('a caption never runs under the skip hint, at any view from a phone held either way to a wide screen', async () => {
  const views = [
    [960, 540],
    [1280, 720],
    [1920, 1080],
    [844, 390],
    [667, 375],
    [390, 844],
  ] as const;
  for (const [width, height] of views) {
    const stack = new Stack();
    let now = 0;
    const screen = new Screen(stack, { style: { touchAction: '' } } as unknown as HTMLCanvasElement, () => now);
    const cast = { speakers: { teller: { name: 'Teller', voice: 'teller', colour: null } }, voices: {} };
    const reels = new ReelPlayer({
      ...{ gpu: countingGpu().gpu, stack, screen, cast, reels: REELS, soundOut: () => null },
      viewSize: () => ({ width, height }),
      draw: drawnAtOnce,
      view: () => ({ draw: () => undefined, destroy: () => undefined }),
    });
    const long = 'A fixture line long enough to take two lines of a caption at the narrowest of these views, and more.';
    const played = reels.playReel('fixture', [long]);
    await new Promise((resolve) => setImmediate(resolve));
    for (let step = 0; step < 400 && reels.stage !== 'reel'; step++) reels.frame(1 / 20, false);
    for (let step = 0; step < 100; step++) reels.frame(1 / 20, false);
    now = 2;
    const { ui } = fakeInterface(width, height);
    const laid = laidOf(stack.node(ui), width, height);
    const textOf = (each: (typeof laid)[number]) => wordsOf([each])[0] ?? '';
    const hint = laid.filter((each) => textOf(each).includes('TO SKIP'));
    const caption = laid.filter((each) => textOf(each).startsWith('A fixture line'));
    assert.ok(hint.length > 0 && caption.length > 0, `${width}×${height}: both shown`);
    for (const one of caption) {
      const inside = one.box.x >= 0 && one.box.x + one.box.width <= width && one.box.y + one.box.height <= height;
      assert.ok(
        inside,
        `${width}×${height}: the caption inside the view, its last line too: ${JSON.stringify(one.box)}`,
      );
      for (const other of hint) {
        const apart =
          one.box.x + one.box.width <= other.box.x ||
          other.box.x + other.box.width <= one.box.x ||
          one.box.y + one.box.height <= other.box.y ||
          other.box.y + other.box.height <= one.box.y;
        assert.ok(
          apart,
          `${width}×${height}: caption ${JSON.stringify(one.box)} under hint ${JSON.stringify(other.box)}`,
        );
      }
    }
    reels.stop();
    await played;
  }
});

/** Plates whose first are still being drawn until the test says, telling whether they were closed. */
function drawing() {
  let fail: (error: Error) => void = () => undefined;
  let closed = 0;
  const ready = new Promise<void>((_resolve, reject) => (fail = reject));
  const plates = (): PlateSource => ({
    ...{ shape: 16 / 9, ready, failed: false, has: () => false, take: () => null },
    close: () => void closed++,
  });
  return { plates, fail, closed: () => closed };
}

test('a reel skipped while its plates are drawn stops drawing them, and their failing after does not black the view', async () => {
  const { plates, fail, closed } = drawing();
  const { reels, said, run } = staged(plates);
  const played = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  run(() => false, false, 0.1);
  run(() => reels.stage === 'out', true);
  assert.ok(closed() > 0, 'no more plates drawn once skipped');
  const before = said.length;
  fail(new Error('a plate that could not be drawn'));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(said.slice(before), [], 'the way out left as it was');
  run(() => reels.stage === null);
  await played;
});

test('a view that cannot be made lets the plates go and takes the reel out', async () => {
  let closed = 0;
  const { reels, run } = staged(
    () => ({ ...drawnAtOnce(), close: () => void closed++ }),
    () => {
      throw new Error('no view');
    },
  );
  const played = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  assert.ok(closed > 0, 'the plates let go');
  assert.equal(reels.stage, 'out');
  run(() => reels.stage === null);
  await played;
});

test("the view's touches are the reel's only while it plays, so a call's screen made at the game's start holds none", async () => {
  const surface = { style: { touchAction: '' } };
  const screen = new Screen(new Stack(), surface as unknown as HTMLCanvasElement, () => 0);
  const cast = { speakers: { teller: { name: 'Teller', voice: 'teller', colour: null } }, voices: {} };
  const reels = new ReelPlayer({
    ...{ gpu: countingGpu().gpu, stack: new Stack(), screen, cast, reels: REELS, soundOut: () => null },
    viewSize: () => ({ width: 64, height: 36 }),
    draw: drawnAtOnce,
    view: () => ({ draw: () => undefined, destroy: () => undefined }),
  });
  assert.equal(surface.style.touchAction, '', 'none held before a reel plays');
  const played = reels.playReel('fixture');
  assert.equal(surface.style.touchAction, 'none', 'held while it plays');
  await new Promise((resolve) => setImmediate(resolve));
  for (let frame = 0; frame < 2000 && reels.shown; frame++) reels.frame(1 / 20, false);
  await played;
  assert.equal(surface.style.touchAction, '', 'given back after');
});

test('a reel coming to a plate not drawn yet waits on it, its time standing until the plate is there', async () => {
  const plate = {
    ...{ picture: 'expanse', seed: 1, seconds: 3, lines: [] },
    ...{ from: [0.5, 0.5, 1] as const, to: [0.5, 0.5, 1] as const },
  };
  const reels = { two: { who: 'teller', plates: [plate, { ...plate, seed: 2 }] } } as const;
  let second = false;
  const surface = { style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  const cast = { speakers: { teller: { name: 'Teller', voice: 'teller', colour: null } }, voices: {} };
  const player = new ReelPlayer({
    ...{ gpu: countingGpu().gpu, stack: new Stack(), screen: new Screen(new Stack(), surface, () => 0), cast, reels },
    soundOut: () => null,
    viewSize: () => ({ width: 64, height: 36 }),
    draw: () => ({ ...drawnAtOnce(), has: (index) => index === 0 || second }),
    view: () => ({ draw: () => undefined, destroy: () => undefined }),
  });
  const played = player.playReel('two');
  await new Promise((resolve) => setImmediate(resolve));
  for (let frame = 0; frame < 400; frame++) player.frame(1 / 20, false);
  const bleedFrom = timeReel(reels.two, typedSeconds).plates[1]?.open ?? 0;
  assert.equal(player.stage, 'reel', 'still showing the first plate');
  assert.ok(player.reelTime <= bleedFrom, `waiting before the second bleeds in: ${player.reelTime} of ${bleedFrom}`);
  second = true;
  for (let frame = 0; frame < 400 && player.shown; frame++) player.frame(1 / 20, false);
  assert.equal(player.shown, false, 'on to its end once the plate is drawn');
  await played;
});

test('a touch held anywhere on the view skips the reel, and the hint names the key bound to Continue', async () => {
  const touches = new EventTarget();
  const keys: string[] = [];
  const screen = {
    ...{ fade: () => undefined, bars: () => undefined, showLoading: () => undefined, holdTouches: () => undefined },
    showSkip: (share: number | null, key?: string) => void (share !== null && keys.push(key ?? '')),
    skipClear: () => ({ width: 0, height: 0 }),
  };
  const reels = new ReelPlayer({
    ...{ gpu: countingGpu().gpu, stack: new Stack(), screen, reels: REELS, soundOut: () => null },
    cast: { speakers: {}, voices: {} },
    viewSize: () => ({ width: 64, height: 36 }),
    ...{ draw: drawnAtOnce, view: () => ({ draw: () => undefined, destroy: () => undefined }), touches },
    skipKey: () => 'A',
  });
  const touch = (kind: string, pointerType = 'touch') =>
    touches.dispatchEvent(Object.assign(new Event(kind), { pointerType }));
  const played = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  reels.frame(1 / 20, false);
  touch('pointerdown', 'mouse');
  for (let frames = 0; frames < 30; frames++) reels.frame(1 / 20, false);
  assert.equal(reels.stage, 'black', 'a mouse held off the locked pointer skips nothing');
  touch('pointerdown');
  const stage = (): string | null => reels.stage;
  for (let frames = 0; frames < 40 && stage() !== 'out'; frames++) reels.frame(1 / 20, false);
  assert.equal(stage(), 'out', 'a touch held a second skips');
  touch('pointerup');
  assert.ok(keys.length > 0 && keys.every((key) => key === 'A'), `the pad's button named: ${keys.join()}`);
  reels.stop();
  await played;
});

test("the last plate's hold keeps its drift moving, never halting mid-move before its fall", async () => {
  const pans: number[] = [];
  const { reels, run } = staged(drawnAtOnce, () => ({
    draw: (...args: unknown[]) => void pans.push((args[3] as { pan: number }).pan),
    destroy: () => undefined,
  }));
  const played = reels.playReel('fixture');
  await new Promise((resolve) => setImmediate(resolve));
  run(() => reels.stage === 'reel');
  run(() => {
    reels.after?.({} as GPUCommandEncoder, {} as GPUTextureView, { width: 64, height: 36 });
    return reels.stage !== 'reel';
  });
  const still = pans.slice(1).filter((pan, nth) => pan <= (pans[nth] ?? 0) && pan < 1);
  assert.deepEqual(still, [], `the pan moves every frame until the plate's end: ${pans.length} frames`);
  run(() => reels.stage === null);
  await played;
});

test('a skip before the plates show lets the sound go no later than the reel ends, though no frame comes after', async () => {
  const { reels, run } = staged();
  const played = reels.playReel('fixture');
  const sound = (reels as unknown as { readonly sound: { readonly playing: boolean } }).sound;
  assert.equal(sound.playing, true);
  // A hold already down as a reel begins counts once let go (`HoldToSkip`'s fresh hold): a frame let go first.
  run(() => false, false, 1 / 20);
  run(() => reels.stage === null, true);
  await played;
  assert.equal(sound.playing, false, 'nothing left held for frames that may never come');
});
