import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FramePace, SAVER_FPS } from './framePace.ts';

/** How many of `count` frames a screen of `rate` Hz offers, `jitter` ms off its beat either way by turns, are drawn. */
function drawn(rate: number, count: number, most: number | null, jitter = 0): number {
  const pace = new FramePace();
  let shown = 0;
  for (let frame = 0; frame < count; frame++) {
    const now = 1000 + (frame * 1000) / rate + (frame % 2 === 0 ? jitter : -jitter);
    if (pace.take(now, most)) shown++;
  }
  return shown;
}

test('the battery saver draws every second frame of a 60 Hz screen, every fourth of 120 Hz, every third of 90 Hz', () => {
  assert.equal(SAVER_FPS, 30);
  assert.equal(drawn(60, 600, SAVER_FPS), 300, '30 a second at 60 Hz');
  assert.equal(drawn(120, 1200, SAVER_FPS), 300, '30 a second at 120 Hz');
  assert.equal(drawn(90, 900, SAVER_FPS), 300, '30 a second at 90 Hz');
  assert.equal(drawn(60, 600, SAVER_FPS, 1.5), 300, "a browser's frames a little off their beat keep 30 a second");
  assert.equal(drawn(30, 300, SAVER_FPS), 300, 'a screen at 30 Hz loses none');
});

test('without the saver every frame the browser offers is drawn', () => {
  assert.equal(drawn(60, 600, null), 600);
  assert.equal(drawn(120, 1200, null), 1200);
});

test('a frame offered late after a pause is drawn at once, never waiting another beat', () => {
  const pace = new FramePace();
  assert.ok(pace.take(1000, SAVER_FPS));
  assert.ok(!pace.take(1016, SAVER_FPS));
  assert.ok(pace.take(1500, SAVER_FPS), 'after the page rested');
  assert.ok(!pace.take(1516, SAVER_FPS));
  assert.ok(pace.take(1533, SAVER_FPS));
});

test("each drawn frame says how many of the browser's frames it spans, so Auto's resolution hears a frame's own time", () => {
  const saving = new FramePace();
  for (const now of [1000, 1016.7, 1033.3, 1050, 1066.7]) saving.take(now, SAVER_FPS);
  assert.equal(saving.beats, 2, 'two of a 60 Hz screen under the saver');
  const every = new FramePace();
  for (const now of [1000, 1016.7, 1033.3]) every.take(now, null);
  assert.equal(every.beats, 1);
});
