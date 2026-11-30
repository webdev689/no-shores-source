import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fingerprint } from '../../../../../tools/music/fingerprint.ts';
import figures from './valeLoudness.json' with { type: 'json' };

// The Drowned Vale's loudness as tools/music/measure.mjs measured it, offline in headless Chromium through the game's
// own song player: 60 s of each song in each mood's layers at its level, at the full music volume.

type Measured = { readonly rms: number; readonly peak: number; readonly over6k: number };
const songs = figures.songs as unknown as Readonly<Record<string, Readonly<Record<string, Measured>>>>;
const measured = (name: string, mood: string): Measured => {
  const found = songs[name]?.[mood];
  if (!found) throw new Error(`${name} in ${mood} not measured`);
  return found;
};
const within = (value: number, low: number, high: number, what: string) =>
  assert.ok(value >= low && value <= high, `${what}: ${value.toFixed(2)} not within ${low} to ${high}`);

test('the figures were measured on the music as it stands', () => {
  assert.equal(figures.fingerprint, fingerprint(), 'measure again: node tools/music/measure.mjs <figures.json>');
});

test("the Vale's fights are as loud as a family's, their peak layers a little over, their tension 4 to 6 dB under", () => {
  for (const name of ['waking', 'mending', 'choir', 'shores']) within(measured(name, 'combat').rms, -18, -17.5, name);
  // The Unlit Ways' score plays it a tenth quieter: stealth, with no drums.
  within(measured('ways', 'combat').rms, -19.5, -18.5, 'ways');
  for (const name of ['waking', 'mending', 'choir', 'ways', 'shores']) {
    const [tension, combat, peak] = ['tension', 'combat', 'peak'].map((mood) => measured(name, mood));
    within(peak!.rms - combat!.rms, 0, 1.5, `${name}'s peak over its fight`);
    // The Ways' fight brings in only a low pulse over its tension's drone, waterphone and heartbeat.
    within(combat!.rms - tension!.rms, name === 'ways' ? 3 : 4, 6, `${name}'s tension under its fight`);
    for (const mood of [tension, combat, peak]) assert.ok(mood!.peak <= -3, `${name} peaks ${mood!.peak} dBFS`);
  }
});

test("a boss's first phase sits at -18 to -18.5 dBFS, its later phases rising, its peaks -4 to -8", () => {
  for (const boss of ['scrivener', 'steward']) {
    const phases = ['1', '2', '3', 'Last'].map((phase) => measured(`${boss}${phase}`, 'peak'));
    within(phases[0]!.rms, -18.5, -18, `${boss}'s first phase`);
    phases.forEach((phase, i) => {
      if (i > 0) assert.ok(phase.rms > phases[i - 1]!.rms, `${boss}'s phase ${i + 1} rises over the one before`);
      within(phase.rms, -18.5, -15.5, `${boss}'s phase ${i + 1}`);
      within(phase.peak, -8, -3, `${boss}'s phase ${i + 1} peak`);
    });
  }
});

test("the Vale's calm pieces sit as Saltmere's theme does, some 3.7 dB under a fight", () => {
  for (const name of ['vale-descent', 'vale-stair', 'vale-after-bells']) {
    within(measured(name, 'calm').rms, -22.7, -20.7, name);
    assert.ok(measured(name, 'calm').peak <= -3, `${name} peaks`);
  }
});

test('nothing sounds over the partials ceiling, and each instrument is silent once its note has ended', () => {
  // The FM bank's songs measured beside them (`bank-`) keep their own noise drums' highs.
  for (const [name, moods] of Object.entries(songs).filter(([name]) => !name.startsWith('bank-')))
    for (const [mood, found] of Object.entries(moods))
      assert.ok(found.over6k < 1e-4, `${name} in ${mood}: ${found.over6k} of its energy over 6 kHz`);
  for (const [name, found] of Object.entries(figures.voices)) {
    assert.ok(found.afterEnd <= -80, `${name} sounds ${found.afterEnd} dBFS after its end`);
    // A swell of noise alone keeps a little of itself over the lowpass's knee: never a partial.
    assert.ok(found.over6k < 5e-3, `${name}: ${found.over6k} of its energy over 6 kHz`);
  }
});
