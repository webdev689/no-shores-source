import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DYE_WRAP_S,
  EMBER_LIFE,
  EMBER_S,
  MOTIONS,
  MOVING_DYES,
  STRIKE_S,
  SUN_S,
  dyeHash,
  markAlpha,
  markOf,
  marksOf,
  motionOf,
  shadowDrift,
  sparkAt,
  strikeAt,
  sunShift,
  unmarked,
} from './dyeMotion.ts';

test('each of the four dyes the owner set moving moves as the owner chose, and no other dye moves', () => {
  assert.deepEqual(MOVING_DYES, ['stormcaller_blue', 'lamplighter_gold', 'veiled_dusk', 'drowned-embers']);
  assert.deepEqual(
    MOVING_DYES.map((id) => MOTIONS[motionOf(id) - 1]),
    ['lightning', 'sun', 'shadow', 'embers'],
  );
  for (const still of ['harbour_blue', 'drowned', 'grey', null, undefined]) assert.equal(motionOf(still), 0);
});

test('a mark keeps its motion and step, is drawn and is never a still texel, and clears to a whole texel', () => {
  const seen = new Set<number>();
  for (let motion = 1; motion <= 4; motion++)
    for (let step = 0; step < 16; step++) {
      const alpha = markAlpha(motion, step);
      assert.ok(alpha >= 128 && alpha < 255, `${motion} ${step} is drawn and not still`);
      assert.deepEqual(markOf(alpha), [motion, step]);
      seen.add(alpha);
    }
  assert.equal(seen.size, 64);
  for (const plain of [0, 127, 254, 255]) assert.equal(markOf(plain), null);
  const pixels = Uint8Array.from([1, 2, 3, markAlpha(2, 7), 4, 5, 6, 255, 0, 0, 0, 0]);
  assert.equal(marksOf(pixels), 2, 'the sun alone');
  assert.equal(marksOf(Uint8Array.from([0, 0, 0, markAlpha(1, 0), 0, 0, 0, markAlpha(4, 15)])), 9);
  unmarked(pixels);
  assert.equal(marksOf(pixels), 0, 'a still picture names none');
  assert.deepEqual([...pixels], [1, 2, 3, 255, 4, 5, 6, 255, 0, 0, 0, 0]);
});

test("the hash is the shader's: whole, 0 to 1, and spread", () => {
  const values = Array.from({ length: 4000 }, (_unused, index) => dyeHash(index));
  assert.ok(values.every((value) => value >= 0 && value < 1));
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(Math.abs(mean - 0.5) < 0.02, `mean ${mean}`);
  assert.equal(dyeHash(7), dyeHash(7));
});

/** The clock sampled at the 60 frames a second a page draws, over the whole wrap. */
const FRAMES = Array.from({ length: DYE_WRAP_S * 60 }, (_unused, index) => index / 60);

test('lightning flickers now and then: a bolt every few seconds, lit for a few strikes, dark most of the time', () => {
  let strikes = 0;
  let lit = 0;
  let before = false;
  for (const time of FRAMES) {
    const now = strikeAt(time).lit;
    if (now) lit += 1;
    if (now && !before) strikes += 1;
    before = now;
  }
  const windows = DYE_WRAP_S / STRIKE_S;
  // Each strike is lit, dark, then lit again: two flashes a window that strikes.
  const struck = strikes / 2;
  assert.ok(struck > windows * 0.4 && struck < windows * 0.7, `${struck} of ${windows} windows`);
  assert.ok(lit / FRAMES.length > 0.05 && lit / FRAMES.length < 0.15, `lit ${lit / FRAMES.length}`);
  // A strike's flashes last a third of a second at most, from its first lit frame to its last.
  const flashes = new Map<number, number[]>();
  for (const time of FRAMES) {
    const { lit: now, window: which } = strikeAt(time);
    if (now) flashes.set(which, [...(flashes.get(which) ?? []), time]);
  }
  for (const times of flashes.values()) assert.ok((times.at(-1) ?? 0) - (times[0] ?? 0) <= 1 / 3 + 1e-9);
});

test('the sun glows and fades slowly: a step above its gold at its height, four below at its low, whole steps', () => {
  const shifts = FRAMES.slice(0, SUN_S * 60).map(sunShift);
  assert.equal(Math.max(...shifts), 1);
  assert.equal(Math.min(...shifts), -4);
  assert.equal(sunShift(0), 1);
  assert.equal(sunShift(SUN_S / 2), -4);
  // Each step held for at least a third of a second: slow, never a flicker.
  let held = 0;
  let least = Infinity;
  shifts.forEach((shift, index) => {
    if (index > 0 && shift !== shifts[index - 1]) [least, held] = [Math.min(least, held), 0];
    held += 1;
  });
  assert.ok(least >= 20, `a step held ${least} frames`);
  assert.equal(DYE_WRAP_S % SUN_S, 0, 'whole over the wrap');
});

test('the shadow drifts slowly, a whole texel at a time, and is whole over the wrap', () => {
  assert.deepEqual(shadowDrift(0), [0, 0]);
  assert.deepEqual(shadowDrift(1.25), [2, 1]);
  assert.deepEqual(shadowDrift(DYE_WRAP_S - 1e-6), [479, 239]);
});

test('embers rise off it: each spark climbs from where it starts, drifting right, and dies before its loop ends', () => {
  const high = 100;
  const column = Array.from({ length: 64 }, (_unused, index) => index).find(
    (index) => sparkAt(index, high, 0.01) !== null,
  );
  assert.ok(column !== undefined);
  // One life, from the frame it appears to the frame it goes.
  const frames = Array.from({ length: Math.round(EMBER_S * 2 * 60) }, (_unused, index) =>
    sparkAt(column, high, index / 60),
  );
  const born = frames.findIndex((spark, index) => index > 0 && spark && !frames[index - 1]);
  const dies = frames.findIndex((spark, index) => index > born && !spark);
  const life = frames.slice(born, dies).filter((spark) => spark !== null);
  assert.ok(Math.abs(life.length - EMBER_S * EMBER_LIFE * 60) <= 2, `lives ${life.length} frames`);
  for (let index = 1; index < life.length; index++) {
    const [before, now] = [life[index - 1], life[index]];
    assert.ok(before && now);
    assert.ok(now[1] <= before[1] && now[0] >= before[0] && now[2] >= before[2], 'up, right, older');
  }
  const [first, end] = [life[0], life.at(-1)];
  assert.ok(first && end && first[1] - end[1] >= 10 && end[0] - first[0] === 2 && end[2] === 2);
  // Most columns spark, a few rest.
  const sparking = Array.from({ length: 400 }, (_unused, index) =>
    Array.from({ length: 20 }, (_none, frame) => sparkAt(index, high, frame / 10)).some((spark) => spark),
  ).filter(Boolean).length;
  assert.ok(sparking > 280 && sparking < 360, `${sparking} of 400 columns`);
  assert.equal(DYE_WRAP_S % EMBER_S, 0, 'whole over the wrap');
});
