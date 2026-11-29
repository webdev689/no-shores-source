import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measureOf } from '../../soundMeasure.ts';
import {
  CALL_WINDOW_S,
  MADE_BED_RMS,
  MADE_BEDS,
  MADE_CALL_LOUD,
  MADE_CALLS,
  MADE_PEAK,
  type Made,
  madeSound,
} from './madeSounds.ts';

const RATE = 16000;
const made = new Map<Made, Float32Array>();
const sound = (name: Made) =>
  made.get(name) ?? made.set(name, madeSound(name, RATE, 3)).get(name) ?? new Float32Array();

const rms = (samples: Float32Array) =>
  Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
/** How often it crosses zero a second: a dark sound seldom, a bright hiss often. */
const crossings = (samples: Float32Array) => {
  let count = 0;
  for (let i = 1; i < samples.length; i++) if ((samples[i - 1] ?? 0) < 0 !== (samples[i] ?? 0) < 0) count++;
  return count / (samples.length / RATE);
};

test('each made sound is the same for the same seed and another for another', () => {
  for (const name of [...MADE_BEDS, ...MADE_CALLS]) {
    assert.deepEqual(madeSound(name, RATE, 3).slice(0, 400), sound(name).slice(0, 400), name);
    assert.notDeepEqual(madeSound(name, RATE, 4).slice(0, 4000), sound(name).slice(0, 4000), name);
  }
});

test('a made bed is levelled as a picked bed is, over its whole, and loops without a seam', () => {
  for (const name of MADE_BEDS) {
    const bed = sound(name);
    assert.ok(Math.abs(rms(bed) - MADE_BED_RMS) < 1e-3, `${name}: ${rms(bed)}`);
    assert.ok(bed.length / RATE >= 8, `${name} runs long enough not to be heard coming round`);
    const [first, last] = [bed[0] ?? 0, bed.at(-1) ?? 0];
    const step = Math.max(...Array.from({ length: 200 }, (unused, i) => Math.abs((bed[i + 1] ?? 0) - (bed[i] ?? 0))));
    assert.ok(Math.abs(first - last) <= step * 2 + 0.01, `${name}: its seam steps ${Math.abs(first - last)}`);
    assert.ok(measureOf([bed], RATE, Infinity).peak < 0.75, `${name} never near full scale`);
  }
});

test('a made call is levelled as a picked call is, over its loudest 0.4 s, its peak held under', () => {
  for (const name of MADE_CALLS) {
    const { peak, loud } = measureOf([sound(name)], RATE, CALL_WINDOW_S);
    assert.ok(peak <= MADE_PEAK + 1e-6, `${name} peaks at ${peak}`);
    assert.ok(loud <= MADE_CALL_LOUD + 1e-6 && loud > MADE_CALL_LOUD * 0.3, `${name} at ${loud}`);
  }
});

test("each made sound has its own character: the room and the hum dark, the quill and the paper bright, coins dying, an oar's stroke a second", () => {
  assert.ok(crossings(sound('hum')) < 250, `the hum is low: ${crossings(sound('hum'))}`);
  assert.ok(crossings(sound('room')) < 900, `the room is dark: ${crossings(sound('room'))}`);
  assert.ok(crossings(sound('quill')) > 3500, `the quill scratches: ${crossings(sound('quill'))}`);
  assert.ok(crossings(sound('paper')) > 2500, `the paper rustles: ${crossings(sound('paper'))}`);
  const coins = sound('coins');
  const tail = coins.slice(Math.round(coins.length * 0.85));
  assert.ok(rms(tail) < rms(coins) * 0.25, 'the coins have rung out at the end');
  assert.ok(Math.abs(sound('oars').length / RATE - 1.1) < 0.01, 'an oar stroke is a second long, as the Tithe rows');
  const call = sound('farCall');
  assert.ok(
    call.length / RATE > 1.3 && crossings(call) > 300 && crossings(call) < 2000,
    'a far voice, its pitch a voice',
  );
});
