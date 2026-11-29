import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countingGpu } from '../../gpuForTests.ts';
import { PlateView } from './plateView.ts';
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

test('each plate is sent to the device once, before it shows, and the one shown is never let go', () => {
  const counting = countingGpu();
  const sent: number[] = [];
  const drawn = PLATES.map((_plate, index) => ({
    layers: [0, 1, 2].map(
      () => ({ width: 8, height: 4, close: () => void sent.push(index) }) as unknown as ImageBitmap,
    ),
    shape: 2,
  }));
  const view = new PlateView(counting.gpu, REEL, drawn);
  const timed = timeReel(REEL, () => 1);
  const encoder = counting.gpu.device.createCommandEncoder();
  for (let time = 0; time <= timed.total; time += 0.25) {
    const moment = reelAt(timed, time);
    view.draw(encoder, {} as GPUTextureView, { width: 16, height: 9 }, moment, time, false);
    // A plate's pictures are let go only once it is on the device, which the one shown always is.
    assert.equal(drawn[moment.plate]?.layers, null, `plate ${moment.plate} is on the device at ${time} s`);
    if (moment.next !== null) assert.equal(drawn[moment.next]?.layers, null, `the plate bleeding in is too`);
  }
  assert.deepEqual([...new Set(sent)], [0, 1, 2, 3], 'every plate sent, in order');
  assert.equal(sent.length, 12, 'each layer of each plate once');
  assert.ok(counting.live() <= 6 + 1, 'two plates of three layers on the device at most, and the uniforms');
  view.destroy();
  assert.equal(counting.live(), 0, 'all let go');
});
