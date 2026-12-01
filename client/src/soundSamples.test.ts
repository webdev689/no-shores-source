import assert from 'node:assert/strict';
import { test } from 'node:test';
import bank from '../../content/audio/sounds.json' with { type: 'json' };
import { levelOf, matchedLevel, measureOf, measuredOf, measuredOfSlowly, rushOf } from './soundMeasure.ts';
import { keysOf, soundCredits, variantOf } from './soundSamples.ts';

test("every recorded sound is kept under its hash; Freesound's carry their whole credit, DFO's say where they came from", () => {
  const sounds = Object.entries(bank.sounds);
  assert.ok(sounds.length > 0);
  for (const [id, sound] of sounds) {
    const keys = keysOf(sound);
    assert.ok(keys.length > 0, `${id} has a file`);
    for (const key of keys) assert.match(key, /^sounds\/[0-9a-f]{64}\.(mp3|wav)$/, `${id}'s file is named by its hash`);
    // A cue of several Freesound picks credits each of its files, in their order.
    const credits = 'freesound' in sound ? [sound] : 'credits' in sound ? sound.credits : null;
    if (!credits) {
      const own = sound as { readonly licence: string; readonly from?: string; readonly name: string };
      assert.ok(['Ours', 'CC0'].includes(own.licence) && own.from && own.name, `${id} says what it is and whence`);
      continue;
    }
    assert.equal(credits.length, keys.length, `${id} credits each of its files`);
    assert.ok('changes' in sound && sound.changes, `${id} says what was changed`);
    for (const credit of credits) {
      assert.ok(['CC0', 'CC-BY'].includes(credit.licence), `${id} is under a licence the owner allows`);
      assert.match(credit.licenceUrl, /^https:\/\/creativecommons\.org\/(publicdomain\/zero|licenses\/by)\/\d\.\d\/$/);
      assert.match(credit.page, /^https:\/\/freesound\.org\/people\/[^/]+\/sounds\/\d+\/$/, `${id} links its source`);
      assert.ok(credit.name && credit.author, `${id} names each recording and its author`);
    }
  }
  const recorded = sounds.flatMap(([, sound]) =>
    'freesound' in sound ? [sound] : 'credits' in sound ? sound.credits : [],
  );
  assert.equal(soundCredits().length, recorded.length, 'Settings credits every Freesound recording');
});

test('a cue with several files never plays the same one twice running, and reaches every one', () => {
  for (let last = 0; last < 6; last++) {
    const next = new Set(Array.from({ length: 50 }, (unused, step) => variantOf(6, last, step / 50)));
    assert.ok(!next.has(last), `never ${last} after ${last}`);
    assert.equal(next.size, 5, 'every other one');
  }
  assert.equal(variantOf(1, 0, 0.9), 0, 'a single file plays itself');
});

test('a held tone is levelled by its loudness, a click by its peak', () => {
  const rate = 44100;
  const tone = Float32Array.from({ length: rate / 2 }, (unused, index) =>
    Math.sin((index / rate) * 2 * Math.PI * 1000),
  );
  const click = new Float32Array(rate / 2);
  click[100] = 1;
  // The tone's loudest 20 ms is its whole: turned down to -24 dBFS, well under the click's peak level.
  assert.ok(Math.abs(levelOf([tone], rate) - 0.063 / Math.SQRT1_2) < 0.002);
  assert.equal(levelOf([click], rate), 0.3);
});

test("a sound's loudness is its loudest stretch, or the whole of it; a recording standing in takes it, under its peak", () => {
  const rate = 1000;
  const burst = Float32Array.from({ length: 4000 }, (unused, index) => (index >= 1000 && index < 1400 ? 0.5 : 0.05));
  const loudest = measureOf([burst], rate, 0.4);
  assert.ok(Math.abs(loudest.loud - 0.5) < 1e-9, 'its loudest 0.4 s is the burst');
  assert.equal(loudest.peak, 0.5);
  const whole = measureOf([burst], rate, Infinity);
  assert.ok(Math.abs(whole.loud - Math.sqrt((400 * 0.25 + 3600 * 0.0025) / 4000)) < 1e-9, 'over all of it');
  // As loud as the synthesiser's sound, unless the recording's peaks would then pass the most it may reach: that
  // sound's own peak where nothing else is said, the mix's ceiling where it is, or nothing at all.
  assert.ok(Math.abs(matchedLevel({ peak: 0.2, loud: 0.05 }, { peak: 1, loud: 0.1 }) - 2) < 1e-9);
  assert.ok(Math.abs(matchedLevel({ peak: 0.5, loud: 0.05 }, { peak: 1, loud: 0.1 }) - 2) < 1e-9);
  assert.ok(Math.abs(matchedLevel({ peak: 0.8, loud: 0.05 }, { peak: 1, loud: 0.1 }) - 1.25) < 1e-9);
  assert.ok(Math.abs(matchedLevel({ peak: 0.8, loud: 0.05 }, { peak: 1, loud: 0.1 }, 2) - 2) < 1e-9);
  assert.ok(Math.abs(matchedLevel({ peak: 0.9, loud: 0.01 }, { peak: 1, loud: 0.1 }, Infinity) - 10) < 1e-9);
  assert.equal(matchedLevel({ peak: 0, loud: 0 }, { peak: 0, loud: 0 }), 0, 'silence stands in for silence');
});

test("a whoosh's rush is where its loudest 20 ms come", () => {
  const rate = 44100;
  // Quiet hiss, then a burst 90 ms in, as a heavy swing's recording rises to its rush.
  const whoosh = Float32Array.from({ length: rate / 3 }, (unused, index) => {
    const seconds = index / rate;
    return (Math.abs(seconds - 0.09) < 0.01 ? 0.8 : 0.02) * Math.sin(index);
  });
  assert.ok(Math.abs(rushOf([whoosh], rate) - 0.09) < 0.002, `rush at ${rushOf([whoosh], rate)}`);
});

test('a recording cut late, its sound a tenth of a second in, is played from its sound; a quiet hiss before is kept', () => {
  const rate = 44100;
  // Silence for 108 ms, then a blow, as the crit's recording is cut.
  const late = Float32Array.from({ length: rate / 2 }, (unused, index) =>
    index / rate < 0.108 ? 0 : 0.6 * Math.sin(index),
  );
  const measured = measuredOf([late], rate);
  assert.ok(Math.abs((measured.onset ?? 0) - 0.103) < 0.002, `played from ${measured.onset}`);
  // A swing's hiss rising to its rush is its sound, never skipped.
  const whoosh = Float32Array.from({ length: rate / 3 }, (unused, index) => {
    const seconds = index / rate;
    return (Math.abs(seconds - 0.09) < 0.01 ? 0.8 : 0.02) * Math.sin(index);
  });
  assert.equal(measuredOf([whoosh], rate).onset, 0);
  // A short gap before a sound is no cut: played from the start.
  const tight = Float32Array.from({ length: rate / 2 }, (unused, index) => (index / rate < 0.01 ? 0 : Math.sin(index)));
  assert.equal(measuredOf([tight], rate).onset, 0);
});

test('the page measures a recording a window and a channel at a time, letting its thread go between, to the same measure', async () => {
  const rate = 8000;
  let seed = 3;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const channel = () =>
    Float32Array.from({ length: rate * 6 }, (unused, index) => noise() * (index % 9000 < 700 ? 0.9 : 0.1));
  const channels = [channel(), channel()];
  let yielded = 0;
  const slowly = await measuredOfSlowly(channels, rate, async () => void yielded++);
  assert.deepEqual(slowly, measuredOf(channels, rate));
  assert.ok(yielded >= channels.length * 2, `its thread let go ${yielded} times`);
});
