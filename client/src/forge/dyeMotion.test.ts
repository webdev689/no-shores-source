import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DYE_FORMULAS,
  DYE_WRAP_S,
  EMBER_DRIFT,
  EMBER_LIFE,
  EMBER_PAD,
  EMBER_RISE,
  EMBER_S,
  MOTIONS,
  MOVING_DYES,
  SHIMMER_PERIOD,
  SHIMMER_SPEED,
  STRIKE_LIT,
  STRIKE_S,
  SUN_S,
  dyeHash,
  markAlpha,
  markOf,
  padForEmbers,
  marksOf,
  motionOf,
  unmarked,
} from './dyeMotion.ts';
import { COSMETICS } from './cosmetics.ts';
import { runInNewContext } from 'node:vm';

/** A formula (`DYE_FORMULAS`) as a function, evaluated as the WGSL that embeds it evaluates it: the same text, its
 *  `round` a half to even as WGSL's is, its `hash` the shader's `dye_hash`. */
const formulaOf = (text: string): ((scope: Readonly<Record<string, number>>) => number) => {
  const calls = {
    floor: Math.floor,
    fract: (value: number) => value - Math.floor(value),
    round: (value: number) => {
      const down = Math.floor(value);
      const share = value - down;
      return share > 0.5 || (share === 0.5 && down % 2 !== 0) ? down + 1 : down;
    },
    cos: Math.cos,
    clamp: (value: number, low: number, high: number) => Math.min(Math.max(value, low), high),
    select: (unless: number, when: number, chosen: boolean) => (chosen ? when : unless),
    hash: dyeHash,
  };
  const names = 'time, window, column, lane, seed, lap, age, wide, high, light';
  const run = runInNewContext(`({ ${names} }) => ${text}`, calls) as (scope: object) => number | boolean;
  return (scope) => Number(run(scope));
};

// Each motion's timing read from the formulas the WGSL embeds (`DYE_FORMULAS`), evaluated as it evaluates them.
const TIMING = Object.fromEntries(
  Object.entries(DYE_FORMULAS).map(([name, text]) => [name, formulaOf(text)]),
) as Record<keyof typeof DYE_FORMULAS, ReturnType<typeof formulaOf>>;
/** Whether a bolt is lit at `time`, and its window. */
const strikeAt = (time: number) => {
  const window = TIMING.strikeWindow({ time });
  return { lit: STRIKE_LIT[TIMING.strikeFrame({ time, window })] ?? false, window };
};
const sunShift = (time: number) => TIMING.sunShift({ time });
const shadowDrift = (time: number) => [TIMING.shadowX({ time }), TIMING.shadowY({ time })];
/** Where the spark `lane` of a picture's `column` stands at `time`, as the WGSL's `dye_spark` places it. */
function sparkAt(column: number, lane: number, wide: number, high: number, time: number) {
  const seed = TIMING.sparkSeed({ column, lane });
  if (!TIMING.sparkOn({ seed })) return null;
  const lap = TIMING.sparkLap({ time, seed });
  const age = TIMING.sparkAge({ lap });
  if (age >= EMBER_LIFE) return null;
  const scope = { time, seed, lap, age, column, wide, high };
  const rise = TIMING.sparkRise(scope);
  const origin = TIMING.sparkOrigin(scope);
  return {
    at: [column + TIMING.sparkOut(scope), origin - rise],
    stage: TIMING.sparkStage(scope),
    from: [column, origin],
  } as const;
}

test('each of the dyes set moving moves as chosen, and no other dye moves', () => {
  assert.deepEqual(MOVING_DYES, ['stormcaller_blue', 'lamplighter_gold', 'veiled_dusk', 'drowned-embers', 'moonscale']);
  assert.deepEqual(
    MOVING_DYES.map((id) => MOTIONS[motionOf(id) - 1]),
    ['lightning', 'sun', 'shadow', 'embers', 'shimmer'],
  );
  for (const each of COSMETICS) assert.equal(motionOf(each.id) > 0, MOVING_DYES.includes(each.id), each.id);
  for (const none of [null, undefined, 'no such dye']) assert.equal(motionOf(none), 0);
});

test('every motion the content names for a dye is one the page draws', () => {
  for (const each of COSMETICS)
    if (each.moves) assert.ok((MOTIONS as readonly string[]).includes(each.moves), `${each.id} ${each.moves}`);
});

test('a mark keeps its motion and step, is drawn and is never a still texel, and clears to a whole texel', () => {
  const seen = new Set<number>();
  for (let motion = 1; motion <= MOTIONS.length; motion++)
    for (let step = 0; step < 16; step++) {
      const alpha = markAlpha(motion, step);
      assert.ok(alpha >= 128 && alpha < 255, `${motion} ${step} is drawn and not still`);
      assert.deepEqual(markOf(alpha), [motion, step]);
      seen.add(alpha);
    }
  assert.equal(seen.size, MOTIONS.length * 16);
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

test('the shadow drifts slowly but plainly: some six texels in a second and a half, whole over the wrap', () => {
  assert.deepEqual(shadowDrift(0), [0, 0]);
  assert.deepEqual(shadowDrift(1.5), [6, 3]);
  assert.deepEqual(shadowDrift(DYE_WRAP_S - 1e-6), [959, 479]);
});

test('the shimmer sweeps a texel at a time, twelve a second, coming round every 96, whole over the wrap', () => {
  const band = (time: number) => TIMING.shimmerAt({ time });
  assert.deepEqual([band(0), band(1), band(1.05), band(7.99), band(8)], [0, 12, 12, 95, 0]);
  assert.equal(band(DYE_WRAP_S - 1e-6), SHIMMER_PERIOD - 1);
  assert.equal((DYE_WRAP_S * SHIMMER_SPEED) % SHIMMER_PERIOD, 0, 'whole over the wrap');
});

test("every motion is whole over the clock's wrap: a spark in flight as the clock wraps stays where it was", () => {
  const [wide, high] = [80, 128];
  let flying = 0;
  for (let column = 0; column < wide; column++)
    for (const lane of [0, 1]) {
      const before = sparkAt(column, lane, wide, high, DYE_WRAP_S - 1 / 240);
      const after = sparkAt(column, lane, wide, high, 0);
      if (!before || !after) continue;
      flying += 1;
      assert.deepEqual(after.from, before.from, `column ${column} lane ${lane} keeps where it rose from`);
      assert.ok(Math.abs(after.at[1] - before.at[1]) <= 1);
    }
  assert.ok(flying > 20, `${flying} sparks in flight`);
  assert.equal(sunShift(0), sunShift(DYE_WRAP_S));
  assert.deepEqual(
    shadowDrift(DYE_WRAP_S).map((texels, axis) => texels % (axis ? 480 : 960)),
    [0, 0],
  );
});

test('embers rise off it: each spark climbs past the outline, drifting out from the middle, and dies', () => {
  const [wide, high] = [64 + EMBER_PAD.side * 2, 100 + EMBER_PAD.top];
  // One life of a right-hand column's spark, from the frame it appears to the frame it goes.
  const lifeOf = (column: number) => {
    const frames = Array.from({ length: Math.round(EMBER_S * 2 * 60) }, (_unused, frame) =>
      sparkAt(column, 0, wide, high, frame / 60),
    );
    const born = frames.findIndex((spark, frame) => frame > 0 && spark && !frames[frame - 1]);
    const dies = frames.findIndex((spark, frame) => frame > born && !spark);
    return frames.slice(born, dies).filter((spark) => spark !== null);
  };
  const right = Array.from({ length: 20 }, (_unused, step) => wide - 20 + step).find((column) => lifeOf(column).length);
  assert.ok(right !== undefined);
  const life = lifeOf(right);
  assert.ok(Math.abs(life.length - EMBER_S * EMBER_LIFE * 60) <= 2, `lives ${life.length} frames`);
  for (let frame = 1; frame < life.length; frame++) {
    const [before, now] = [life[frame - 1], life[frame]];
    assert.ok(before && now);
    assert.ok(now.at[1] <= before.at[1] && now.at[0] >= before.at[0] && now.stage >= before.stage, 'up, out, older');
  }
  const [first, end] = [life[0], life.at(-1)];
  assert.ok(first && end);
  // It rises past the pad's worth of clear texels above where it was born, out to the side, and dies red.
  assert.ok(first.at[1] - end.at[1] >= EMBER_RISE - 2 && end.at[0] - first.at[0] === EMBER_DRIFT && end.stage === 2);
  assert.ok(EMBER_PAD.top >= EMBER_RISE && EMBER_PAD.side >= EMBER_DRIFT, 'never cut');
  // A left-hand column's drifts left; each is born in the picture's upper three fifths.
  const left = lifeOf(Array.from({ length: 20 }, (_unused, step) => step).find((column) => lifeOf(column).length) ?? 0);
  assert.ok((left.at(-1)?.at[0] ?? 0) < (left[0]?.at[0] ?? 0));
  const figure = high - EMBER_PAD.top;
  for (const spark of [...life, ...left]) {
    const below = spark.from[1] - EMBER_PAD.top;
    assert.ok(below >= Math.floor(0.15 * figure) && below < 0.75 * figure, 'in the figure, never the pad');
  }
  // Most columns' first sparks spark, and their second.
  const sparking = Array.from({ length: 400 }, (_unused, column) =>
    Array.from({ length: 20 }, (_none, frame) => sparkAt(column, 0, wide, high, frame / 10)).some((spark) => spark),
  ).filter(Boolean).length;
  assert.ok(sparking > 330 && sparking < 390, `${sparking} of 400 columns`);
  const second = Array.from({ length: 400 }, (_unused, column) =>
    Array.from({ length: 20 }, (_none, frame) => sparkAt(column, 1, wide, high, frame / 10)).some((spark) => spark),
  ).filter(Boolean).length;
  assert.ok(second > 330 && second < 390, `${second} of 400 columns' second`);
  assert.equal(DYE_WRAP_S % EMBER_S, 0, 'whole over the wrap');
});

test('a picture an embers dye lies on is grown clear above and at its sides, its feet moved with it', () => {
  const grown = padForEmbers(Uint8Array.from([1, 2, 3, 255]), 1, 1, [0, 1]);
  assert.equal(grown.width, 1 + EMBER_PAD.side * 2);
  assert.equal(grown.height, 1 + EMBER_PAD.top);
  assert.deepEqual(grown.root, [EMBER_PAD.side, 1 + EMBER_PAD.top]);
  const place = (EMBER_PAD.top * grown.width + EMBER_PAD.side) * 4;
  assert.deepEqual([...grown.pixels.subarray(place, place + 4)], [1, 2, 3, 255]);
  assert.equal(grown.pixels.filter((value) => value > 0).length, 4);
  // A glow field's pad reads as far from the weapon, never as touching it.
  const field = padForEmbers(Uint8Array.from([0, 0, 0, 255]), 1, 1, [0, 0], [255, 0, 0, 255]);
  assert.deepEqual([...field.pixels.subarray(0, 4)], [255, 0, 0, 255]);
});
