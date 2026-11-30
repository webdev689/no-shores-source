import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countingGpu } from '../../gpuForTests.ts';
import { drawPlates, type PlateSource, PlateView, plateSize, workerPainter } from './plateView.ts';
import type { PlateJob } from './plateWorker.ts';
import { SPECKS, speckPlaces } from './plateShader.ts';
import { OVERSCAN, reelAt, timeReel } from './reel.ts';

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
  // Plates long enough to stand alone between their bleeds, when the next is sent ahead.
  const reel = { ...REEL, plates: PLATES.map((plate) => ({ ...plate, seconds: 8 })) };
  const view = new PlateView(counting.gpu, reel, plates);
  const timed = timeReel(reel, () => 1);
  const encoder = counting.gpu.device.createCommandEncoder();
  let frames = 0;
  for (let time = 0; time <= timed.total; time += 1 / 20, frames++) {
    const moment = reelAt(timed, time);
    const sent = closed.length;
    view.draw(encoder, {} as GPUTextureView, { width: 16, height: 9 }, moment, time, false);
    // Past the first, each sent a layer at a time ahead of showing, so no frame stalls on a whole plate.
    if (frames > 0)
      assert.ok(closed.length - sent <= 1, `one layer sent a frame at most: ${closed.length - sent} at ${time} s`);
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

test("a worker's plates closed while one is drawn leave no timer to fail them later", async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const worker = Object.assign(new EventTarget(), { postMessage: () => undefined, terminate: () => undefined });
  const painter = workerPainter(() => worker as unknown as Worker);
  let failed: unknown = null;
  painter.paint({ picture: 'expanse', seed: 1, wide: 16, tall: 9 }).catch((error: unknown) => (failed = error));
  painter.close();
  context.mock.timers.tick(60_000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(failed, null, 'nothing told of a plate for a reel gone');
});

test('a plate is drawn with its overscan for views up to 1440p, and no plate passes what every device holds', () => {
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [2560, 1440],
  ] as const)
    assert.deepEqual(
      plateSize(width, height),
      [width * OVERSCAN, height * OVERSCAN],
      `${width}x${height}: never magnified`,
    );
  const [wide] = plateSize(7680, 4320);
  assert.ok(wide <= 8192, `within WebGPU's least texture limit: ${wide}`);
});

test('a phone held upright or an ultrawide view gets its plates drawn as composed, wide, and seen whole', async () => {
  const jobs: PlateJob[] = [];
  const painter = () => ({
    paint: (job: PlateJob) => (jobs.push(job), Promise.resolve(picturesOf(0, []))),
    close: () => undefined,
  });
  const upright = drawPlates(REEL, 390, 844, painter);
  await upright.ready;
  const [job] = jobs;
  assert.ok(
    job && Math.abs(job.wide / job.tall - 16 / 9) < 0.01,
    `drawn wide, never a strip: ${job?.wide}x${job?.tall}`,
  );
  const [, wideTall] = plateSize(3440 * 2, 1440);
  assert.equal(wideTall, Math.round(1440 * OVERSCAN), 'an ultrawide view is filled, its plate as tall as it');
  // On the device the plate stands whole in a band across the upright view, black round it.
  const counting = countingGpu();
  const written: Float32Array[] = [];
  const queue = counting.gpu.device.queue as unknown as { writeBuffer: (...args: unknown[]) => void };
  queue.writeBuffer = (_buffer, _offset, data) => void written.push(Float32Array.from(data as Float32Array));
  const drawn = allDrawn([]);
  const view = new PlateView(counting.gpu, REEL, drawn);
  const moment = reelAt(
    timeReel(REEL, () => 1),
    3,
  );
  view.draw(
    counting.gpu.device.createCommandEncoder(),
    {} as GPUTextureView,
    { width: 390, height: 844 },
    moment,
    3,
    false,
  );
  const box = [...(written.at(-1)?.slice(8, 12) ?? [])];
  const tall = 390 / 844 / drawn.shape;
  assert.deepEqual(
    box.map((value) => value.toFixed(3)),
    [0, (1 - tall) / 2, 1, tall].map((value) => value.toFixed(3)),
  );
  view.destroy();
});

test("a plate's specks stand in their part, each a pixel or two, rising or falling as their life runs", () => {
  const within = [0.2, 0.1, 0.6, 0.5];
  const [now, later] = [0, 0.5].map((time) => {
    const into = new Float32Array(4 * SPECKS);
    speckPlaces(within, 1, time, into, 0);
    return into;
  });
  for (let speck = 0; speck < SPECKS; speck++) {
    const [x = 0, y = 0, reach = 0, bright = 0] = now?.slice(4 * speck, 4 * speck + 4) ?? [];
    assert.ok(x >= 0.2 - 0.005 && x <= 0.6 + 0.005 && y >= 0.1 && y <= 0.5, `speck ${speck} in its part: ${x}, ${y}`);
    assert.ok(reach >= 1 && reach <= 2.6 && bright >= 0 && bright <= 1);
  }
  const risen = Array.from(
    { length: SPECKS },
    (_none, speck) => (later?.[4 * speck + 1] ?? 0) - (now?.[4 * speck + 1] ?? 0),
  );
  assert.ok(risen.filter((step) => step < 0).length > SPECKS * 0.8, 'most rise (the plate’s top is 0)');
});
