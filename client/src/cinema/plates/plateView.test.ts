import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countingGpu } from '../../gpuForTests.ts';
import { drawPlates, type PlateSource, PlateView } from './plateView.ts';
import type { PlateJob } from './plateWorker.ts';
import { reelAt, timeReel } from './reel.ts';

const PLATES = ['expanse', 'coast', 'burned', 'changed'].map((picture, index) => ({
  picture,
  seed: index,
  seconds: 5,
  from: [0.5, 0.5, 1] as const,
  to: [0.5, 0.5, 1.1] as const,
  lines: [],
}));
const REEL = { who: 'teller', plates: PLATES };

/** Three stand-in pictures for plate `index`, each telling `closed` when it is let go. */
const picturesOf = (index: number, closed: number[]) =>
  [0, 1, 2].map(() => ({ width: 8, height: 4, close: () => void closed.push(index) }) as unknown as ImageBitmap);

const settled = () => new Promise((resolve) => setImmediate(resolve));

/** A painter that paints at once, keeping which plates it was asked for and whether it was closed. */
function painting() {
  const asked: number[] = [];
  const closed: number[] = [];
  let stopped = false;
  const painter = () => ({
    paint: (job: PlateJob) => {
      const index = PLATES.findIndex((plate) => plate.picture === job.picture);
      asked.push(index);
      return Promise.resolve(picturesOf(index, closed));
    },
    close: () => void (stopped = true),
  });
  return { asked, closed, painter, stopped: () => stopped };
}

test('plates are drawn only a little ahead of being shown, and each picture is let go once', async () => {
  const { asked, closed, painter, stopped } = painting();
  const plates = drawPlates(REEL, 16, 9, painter);
  await plates.ready;
  await settled();
  assert.deepEqual(asked, [0, 1], 'the first two drawn while the black stands, no more');
  assert.equal(plates.take(0)?.length, 3);
  await settled();
  assert.deepEqual(asked, [0, 1, 2], 'the next drawn as the first is taken');
  assert.equal(plates.take(0), null, 'a plate is handed over once');
  // The reel come to plate 3 before plates 1 and 2 went to the device: plate 1 is past, plate 2 kept as the one 3
  // bleeds out of, and plate 3 asked for.
  assert.equal(plates.has(3), false, 'not drawn yet');
  await settled();
  assert.equal(plates.has(3), true);
  assert.deepEqual(asked, [0, 1, 2, 3], 'the drawing keeps up with the reel');
  assert.deepEqual(closed, [1, 1, 1], 'a plate passed and never taken let go');
  plates.close();
  assert.equal(stopped(), true, 'the painter stopped');
  assert.deepEqual(closed.sort(), [1, 1, 1, 2, 2, 2, 3, 3, 3], 'what was drawn and never taken let go');
  assert.equal(plates.take(3), null);
  await settled();
  assert.deepEqual(asked, [0, 1, 2, 3], 'nothing drawn once closed');
});

test('closed while a plate is drawn, the plates stop: that one is let go as it comes and no other is begun', async () => {
  let finish: (pictures: ImageBitmap[]) => void = () => undefined;
  const asked: string[] = [];
  const closed: number[] = [];
  const plates = drawPlates(REEL, 16, 9, () => ({
    paint: (job) => (asked.push(job.picture), new Promise((resolve) => (finish = resolve))),
    close: () => undefined,
  }));
  plates.close();
  finish(picturesOf(0, closed));
  await settled();
  assert.deepEqual(asked, ['expanse']);
  assert.equal(closed.length, 3, 'its pictures let go unshown');
});

test('a plate that cannot be drawn fails the plates: their readiness, and later their `failed`', async () => {
  const plates = drawPlates(REEL, 16, 9, () => ({
    paint: () => Promise.reject(new Error('no')),
    close: () => undefined,
  }));
  await assert.rejects(plates.ready);
  assert.equal(plates.failed, true);
});

/** Every plate drawn already, handed over once each. */
function allDrawn(closed: number[]): PlateSource & { taken: Set<number> } {
  const taken = new Set<number>();
  return {
    shape: 2,
    ready: Promise.resolve(),
    failed: false,
    has: () => true,
    taken,
    take: (index) => {
      if (taken.has(index) || index >= PLATES.length) return null;
      taken.add(index);
      return picturesOf(index, closed);
    },
    close: () => undefined,
  };
}

test('each plate is sent to the device once, before it shows, and its bind group is made once a pair of plates', () => {
  const counting = countingGpu();
  let groups = 0;
  const device = counting.gpu.device as unknown as { createBindGroup: () => object };
  device.createBindGroup = () => (groups++, {});
  const closed: number[] = [];
  const plates = allDrawn(closed);
  const view = new PlateView(counting.gpu, REEL, plates);
  const timed = timeReel(REEL, () => 1);
  const encoder = counting.gpu.device.createCommandEncoder();
  let frames = 0;
  for (let time = 0; time <= timed.total; time += 0.25, frames++) {
    const moment = reelAt(timed, time);
    view.draw(encoder, {} as GPUTextureView, { width: 16, height: 9 }, moment, time, false);
    assert.ok(plates.taken.has(moment.plate), `plate ${moment.plate} is on the device at ${time} s`);
    if (moment.next !== null) assert.ok(plates.taken.has(moment.next), `the plate bleeding in is too`);
  }
  assert.deepEqual([...new Set(closed)], [0, 1, 2, 3], 'every plate sent, in order');
  assert.equal(closed.length, 12, 'each layer of each plate let go once sent');
  assert.ok(counting.live() <= 6 + 1, 'two plates of three layers on the device at most, and the uniforms');
  assert.ok(groups <= 2 * PLATES.length, `bind groups made as plates are sent, not each frame: ${groups} in ${frames}`);
  view.destroy();
  assert.equal(counting.live(), 0, 'all let go');
});
