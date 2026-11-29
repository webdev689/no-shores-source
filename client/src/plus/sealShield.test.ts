import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  GLINT_EVERY_S,
  GLINT_FRAMES,
  SHIELD,
  bandEndPixels,
  glintFrame,
  onShield,
  shieldPixels,
} from './sealShield.ts';
import { TITLES } from './titles.ts';

const cellOf = (pixels: Uint8ClampedArray, x: number, y: number): readonly number[] =>
  Array.from(pixels.slice((y * SHIELD.width + x) * 4, (y * SHIELD.width + x) * 4 + 4));

test('a seal is a shield: flat across its top, straight sides, a pointed foot', () => {
  const across = (y: number) => Array.from({ length: SHIELD.width }, (unused, x) => onShield(x, y)).filter(Boolean);
  assert.equal(across(1).length, SHIELD.width, 'the top whole');
  assert.equal(across(12).length, SHIELD.width, 'the sides straight');
  assert.ok(across(SHIELD.height - 1).length <= 4, 'the foot a point');
  assert.ok(across(SHIELD.height - 6).length < SHIELD.width / 2, 'curving in');
});

test('an earned seal stands in gold on its ground, one not earned in gunmetal on grey', () => {
  const deep = TITLES[0];
  assert.ok(deep);
  const gold = shieldPixels(deep.art.ground, deep.art.icon, true);
  const grey = shieldPixels(deep.art.ground, deep.art.icon, false);
  // The rim's body, two cells in from the top, halfway along.
  const [red, green, blue] = cellOf(gold, SHIELD.width / 2, 1);
  assert.ok(
    (red ?? 0) > (blue ?? 0) + 60 && (green ?? 0) > (blue ?? 0),
    `gold rim: ${cellOf(gold, SHIELD.width / 2, 1)}`,
  );
  const [greyRed, greyGreen, greyBlue] = cellOf(grey, SHIELD.width / 2, 1);
  assert.ok(
    Math.max(greyRed ?? 0, greyGreen ?? 0, greyBlue ?? 0) - Math.min(greyRed ?? 0, greyGreen ?? 0, greyBlue ?? 0) < 24,
    'gunmetal, no hue',
  );
  assert.deepEqual(cellOf(gold, 0, 0)[3], 0, 'a cut corner shows through');
});

test('the glint crosses an earned seal now and then, and never under reduced motion', () => {
  assert.equal(glintFrame(0.01, true), 0);
  const frames = Array.from({ length: GLINT_EVERY_S * 32 }, (unused, step) => glintFrame(step / 32, false));
  assert.ok(frames.some((frame) => frame > 0) && frames.filter((frame) => frame > 0).length < frames.length / 4);
  assert.ok(Math.max(...frames) <= GLINT_FRAMES);
  const deep = TITLES[0];
  assert.ok(deep);
  assert.notDeepEqual(
    shieldPixels(deep.art.ground, deep.art.icon, true, 4),
    shieldPixels(deep.art.ground, deep.art.icon, true),
  );
});

test("the band's ends thin out in three dithered steps, fullest beside its words", () => {
  const [width, height] = [12, 8];
  const pixels = bandEndPixels([10, 20, 30], [200, 200, 200], width, height, true);
  const share = (from: number, to: number) => {
    let kept = 0;
    for (let y = 1; y < height - 1; y++)
      for (let x = from; x < to; x++) kept += pixels[(y * width + x) * 4 + 3] ? 1 : 0;
    return kept / ((to - from) * (height - 2));
  };
  const [near, middle, far] = [share(0, 4), share(4, 8), share(8, 12)];
  assert.ok(near > middle && middle > far && far > 0, `${near} ${middle} ${far}`);
});
