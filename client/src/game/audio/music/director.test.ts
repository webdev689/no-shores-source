import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Scores, MusicDirector, overlookScores, songOf, stingOf } from './director.ts';
import { ARRIVAL_HUSH_S, type HeardFoe, type Hearing } from './directorLaw.ts';
import type { BandHeard } from './band.ts';
import { fmVoice, noteToHz } from './fmBank.ts';
import { type Song, makeSong, midiNote } from './score.ts';
import { hushed, sung } from '../../prologue/music.ts';

const scores = overlookScores();
/** The scores with the green family's fight and Saltmere's theme unwritten. */
const unwritten: Scores = { ...scores, families: { ...scores.families, green: null }, social: [] };

/** An audio context that builds nothing, keeping when each source was asked to start. */
function fakeAudio() {
  const starts: number[] = [];
  /** Sources stopped at once, with no time: a note cut where it stands. */
  const cut = { count: 0 };
  /** Each oscillator made, its frequency, and when it was started. */
  const oscillators: { frequency: { value: number }; at: number }[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  });
  const node = (more: object) => ({ connect: (to: unknown) => to, disconnect() {}, ...more });
  const source = (more: object) =>
    node({
      start: (when: number) => starts.push(when),
      stop: (when?: number) => void (when === undefined && cut.count++),
      onended: null,
      ...more,
    });
  const audio = {
    currentTime: 0,
    sampleRate: 44100,
    createGain: () => node({ gain: param() }),
    createOscillator: () => {
      const made = { frequency: param(), at: Number.NaN };
      oscillators.push(made);
      const start = (when: number) => void (starts.push(when), (made.at = when));
      return source({ frequency: made.frequency, detune: param(), start });
    },
    createBufferSource: () => source({ buffer: null, loop: false }),
    createBiquadFilter: () => node({ frequency: param(), Q: param(), gain: param(), type: 'lowpass' }),
    createStereoPanner: () => node({ pan: param() }),
    createDynamicsCompressor: () =>
      node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createWaveShaper: () => node({ curve: null, oversample: 'none' }),
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    createPeriodicWave: () => ({}),
  };
  return { audio: audio as unknown as BaseAudioContext, starts, oscillators, cut };
}

/** A director over a fake output, run frame by frame on its own clock; what it lowered the ambience to, each time. */
function directed(made: () => Scores = () => scores, random: () => number = Math.random) {
  const { audio, starts, oscillators, cut } = fakeAudio();
  const ducks: number[] = [];
  let now = 0;
  const out = audio.createGain();
  const director = new MusicDirector({
    output: () => ({ audio, out }),
    duck: (level) => ducks.push(level),
    timed: false,
    clock: () => now,
    scores: made,
    random,
  });
  const frames = (hearing: Hearing, seconds: number, band: BandHeard | null = null) => {
    for (let spent = 0; spent < seconds; spent += 0.1) {
      now += 0.1;
      director.frame(hearing, 0.1, band);
      director.pump(now);
    }
  };
  /** Whether a note of `pitch` on the piano has sounded since the count `from` of oscillators made. */
  const sounded = (pitch: string, from = 0) =>
    oscillators.slice(from).some((each) => each.frequency.value === noteToHz(midiNote(pitch)) * fmVoice(0).car);
  /** When each note of `pitch` on the piano was started. */
  const struck = (pitch: string) =>
    oscillators
      .filter((each) => each.frequency.value === noteToHz(midiNote(pitch)) * fmVoice(0).car)
      .map((each) => each.at);
  return {
    frames,
    starts,
    ducks,
    clock: () => now,
    sounded,
    struck,
    made: () => oscillators.length,
    cut: () => cut.count,
  };
}

const island: Hearing = {
  place: { kind: 'island', climate: 'highland', node: 'patrol' },
  dead: false,
  health: 1,
  struck: false,
  kills: 0,
  foes: [],
  sea: null,
  sky: null,
};
const brute = (more: Partial<HeardFoe>): HeardFoe => ({
  id: 1,
  name: 'Brute',
  rank: 1,
  alert: 2,
  distance: 10,
  health: 1,
  engaged: false,
  ...more,
});

test("a cue's song: a family's fight, Saltmere's theme, a boss score's last phase for its last stand", () => {
  assert.equal(songOf(scores, { kind: 'family', family: 'green' })?.name, 'green-fight');
  assert.equal(songOf(scores, { kind: 'family', family: 'dry' })?.name, 'dry-fight');
  assert.equal(songOf(scores, { kind: 'family', family: 'wet' })?.name, 'wet-fight');
  assert.equal(songOf(scores, { kind: 'family', family: 'cold' })?.name, 'cold-fight');
  assert.equal(songOf(scores, { kind: 'social', piece: 0 })?.name, 'saltmere');
  assert.equal(songOf(unwritten, { kind: 'family', family: 'green' }), null, 'a score not written is silence');
  assert.equal(songOf(unwritten, { kind: 'social', piece: 0 }), null);
  assert.equal(songOf(scores, { kind: 'none' }), null);
  assert.equal(songOf(scores, { kind: 'sea', song: 'storm' })?.name, 'sea-storm');
  assert.equal(songOf(scores, { kind: 'boss', boss: 'reckoning', part: 2 })?.name, 'reckoning-2');
  assert.equal(songOf(scores, { kind: 'boss', boss: 'reckoning', part: 'last' })?.name, 'reckoning-last');
  assert.equal(songOf(scores, { kind: 'boss', boss: 'wrath', part: 'last' })?.name, 'wrath-3');
});

test("a family's cue plays its first tune or its second, each a song of its own", () => {
  const green = scores.families.green;
  assert.ok(green?.second && green.second !== green.song);
  assert.equal(songOf(scores, { kind: 'family', family: 'green', tune: 0 }), green.song);
  assert.equal(songOf(scores, { kind: 'family', family: 'green', tune: 1 }), green.second);
  assert.equal(songOf(scores, { kind: 'family', family: 'green' }), green.song, 'no tune named: the first');
});

test("a sting's song: a boss's wake, fall and the player's end where its score has one, else silence", () => {
  assert.equal(stingOf(scores, { kind: 'wake', boss: 'boarding' })?.name, 'boarding-wake');
  assert.equal(stingOf(scores, { kind: 'wake', boss: 'reckoning' }), null);
  assert.equal(stingOf(scores, { kind: 'fallen', boss: 'wrath' })?.name, 'wrath-fallen');
  assert.equal(stingOf(scores, { kind: 'fallen', boss: 'boarding' })?.name, 'boarding-hymn');
  const boarding = { kind: 'boss', boss: 'boarding', part: 2 } as const;
  assert.equal(stingOf(scores, { kind: 'defeat', cue: boarding })?.name, 'boarding-end');
  assert.equal(stingOf(scores, { kind: 'victory', cue: boarding }), null);
  const dry = { kind: 'family', family: 'dry' } as const;
  assert.equal(stingOf(scores, { kind: 'defeat', cue: dry })?.name, 'dry-defeat');
  assert.equal(stingOf(scores, { kind: 'victory', cue: dry })?.name, 'dry-victory');
  assert.equal(stingOf(scores, { kind: 'cadence', cue: dry })?.name, 'dry-cadence');
  const turns = [0, 1, 2, 3].map((nth) => stingOf(scores, { kind: 'victory', cue: dry }, nth)?.name);
  assert.deepEqual(
    turns,
    ['dry-victory', 'dry-victory-2', 'dry-victory', 'dry-victory-2'],
    'its two victories in turn',
  );
  assert.equal(stingOf(scores, { kind: 'cadence', cue: dry }, 1)?.name, 'dry-cadence-2');
  assert.equal(stingOf(scores, { kind: 'defeat', cue: dry }, 1)?.name, 'dry-defeat', 'one defeat');
  const [song, cadence] = scores.bosses.wrath.phases;
  const written = { ...scores, families: { ...scores.families, dry: song && cadence ? { song, cadence } : null } };
  assert.equal(stingOf(written, { kind: 'cadence', cue: dry }), cadence);
  assert.equal(stingOf(written, { kind: 'victory', cue: dry }), null);
});

test('with no fight score for the family, a fight on an island is silent and the ambience left whole', () => {
  const { frames, starts, ducks } = directed(() => unwritten);
  frames({ ...island, foes: [brute({ engaged: true })], struck: true }, 3);
  assert.equal(starts.length, 0);
  assert.deepEqual(ducks, []);
});

test('a family score leads into the fight: its tension quietly, its fight on the bar line, the ambience lowered', () => {
  const { frames, starts, ducks, clock } = directed();
  frames(island, ARRIVAL_HUSH_S + 1);
  assert.equal(starts.length, 0, 'roaming is silent');
  frames({ ...island, foes: [brute({})] }, 2);
  assert.ok(starts.length > 0, 'the tension plays');
  assert.deepEqual(ducks, [0.85]);
  const before = starts.length;
  frames({ ...island, foes: [brute({ engaged: true })], struck: true }, 4);
  assert.ok(starts.length > before);
  assert.deepEqual(ducks, [0.85, 0.6]);
  frames(island, 16);
  assert.deepEqual(ducks, [0.85, 0.6, 1], 'resolved, its cadence played: the ambience let back');
  const quiet = starts.length;
  frames(island, 6);
  assert.ok(starts.filter((when) => when > clock() - 3).length === 0 && starts.length === quiet, 'and silence after');
});

test("each family's two cadences and two victories come in their own turns, whatever else ends between", () => {
  /** A bar of piano on one pitch: a fight's song, or an ending told apart by its pitch. */
  const piano = (name: string, pitch: string): Song =>
    makeSong(
      {
        name,
        bpm: 120,
        bars: 1,
        tracks: { keys: { program: 0, volume: 100, pan: 64, role: 'bed' } },
        kit: { volume: 100, role: 'combat', keys: {} },
      },
      (w) => w.note('keys', 0, 0, 2, pitch, 90),
    );
  const family = (name: string, octave: number) => ({
    song: piano(`${name}-fight`, `C${octave + 2}`),
    cadence: piano(`${name}-cadence`, `E${octave}`),
    secondCadence: piano(`${name}-cadence-2`, `G${octave}`),
    victory: piano(`${name}-victory`, `A${octave}`),
    secondVictory: piano(`${name}-victory-2`, `B${octave}`),
  });
  const made: Scores = {
    ...scores,
    families: { ...scores.families, green: family('green', 1), dry: family('dry', 2) },
  };
  const { frames, sounded, made: count } = directed(() => made);
  const desert: Hearing = { ...island, place: { kind: 'island', climate: 'desert', node: 'patrol' } };
  /** A fight in `place`, won with a kill or only parted; which of the endings told apart by pitch sounded after it. */
  const ending = (place: Hearing, won: boolean) => {
    const from = count();
    frames({ ...place, foes: [brute({ engaged: true })], struck: true, kills: won ? 1 : 0 }, 4);
    frames(place, 16);
    return ['E', 'G', 'A', 'B']
      .flatMap((name) => [1, 2].map((octave) => `${name}${octave}`))
      .filter((pitch) => sounded(pitch, from));
  };
  // Each ending's turn is its family's and its kind's: a cadence never moves a victory's turn, nor dry's green's.
  assert.deepEqual(ending(island, false), ['E1'], "green's first cadence");
  assert.deepEqual(ending(island, true), ['A1'], "green's first victory, after a cadence");
  assert.deepEqual(ending(desert, false), ['E2'], "dry's own first cadence");
  assert.deepEqual(ending(island, false), ['G1'], "green's second cadence, a dry fight between");
  assert.deepEqual(ending(desert, true), ['A2'], "dry's own first victory");
  assert.deepEqual(ending(island, true), ['B1'], "green's second victory");
});

test("a fight begun while the last one's song still fades out lets that song go on the new one's bar line", () => {
  /** A bar of piano on one pitch, in its own tempo: each of a family's two fight tunes. */
  const piano = (name: string, bpm: number, pitch: string): Song =>
    makeSong(
      {
        name,
        bpm,
        bars: 1,
        tracks: { keys: { program: 0, volume: 100, pan: 64, role: 'bed' } },
        kit: { volume: 100, role: 'combat', keys: {} },
      },
      (w) => w.note('keys', 0, 0, 2, pitch, 90),
    );
  const green = { song: piano('first', 120, 'C3'), second: piano('second', 90, 'G5') };
  const { frames, struck } = directed(() => ({ ...scores, families: { ...scores.families, green } }));
  const fight: Hearing = { ...island, foes: [brute({ engaged: true })], struck: true };
  frames(island, ARRIVAL_HUSH_S + 1);
  // The first tune's fight, then its danger alone, then nothing: its tension fades out over its two bars...
  frames(fight, 4);
  frames({ ...island, foes: [brute({})] }, 10);
  frames(island, 4.6);
  // ...and the next fight, in the other tune and tempo, begins while it fades.
  frames(fight, 8);
  const second = Math.min(...struck('G5'));
  assert.ok(Number.isFinite(second), "the next fight plays the family's other tune");
  // The first tune's beat is half a second: past one beat after the second comes in, none of it sounds.
  const late = struck('C3').filter((when) => when > second + 0.5 + 0.06);
  assert.deepEqual(late, [], 'the two tunes, each in its own tempo, never sound over each other');
});

test("a piece of the social space's plays a while after arriving there, the ambience a little under it", () => {
  const { frames, starts, ducks } = directed();
  frames(island, 1);
  frames({ ...island, place: { kind: 'social', climate: 'temperate-coast' } }, 2);
  assert.equal(starts.length, 0, 'not at once');
  frames({ ...island, place: { kind: 'social', climate: 'temperate-coast' } }, 30);
  assert.ok(starts.length > 0);
  assert.deepEqual(ducks, [0.8]);
});

test("a boss plays its own score from its wake, lowering the ambience most, and its fall's sting after", () => {
  const { frames, starts, ducks } = directed();
  const thule = brute({ id: 7, name: 'Captain Brannoc Thule', rank: 5, engaged: true });
  frames({ ...island, foes: [thule] }, 3);
  assert.ok(starts.length > 0);
  assert.deepEqual(ducks, [0.4]);
  const before = starts.length;
  frames({ ...island, foes: [{ ...thule, health: 0 }] }, 0.5);
  frames(island, 4);
  assert.ok(starts.length > before, 'the hymn plays as he falls');
});

test("a boss's fall coming while his wake still sounds lets the wake fade, never cut where it stands", () => {
  const { frames, cut } = directed();
  const thule = brute({ id: 7, name: 'Captain Brannoc Thule', rank: 5, engaged: true });
  frames({ ...island, foes: [thule] }, 1);
  const before = cut();
  // Felled a second into his wake: the fall's sting is asked for while the wake rings.
  frames({ ...island, foes: [{ ...thule, health: 0 }] }, 0.1);
  assert.equal(cut() - before, 0, 'no note of the wake cut at once');
});

test('a fight opens on a take other than the one the last fight opened on', () => {
  let state = 1;
  const die = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const { frames, starts, clock } = directed(() => scores, die);
  const fight: Hearing = { ...island, foes: [brute({ engaged: true })], struck: true };
  /** What the fight strikes in its first two seconds, in hundredths from its first note. */
  const opening = () => {
    const begun = clock();
    frames(fight, 4);
    const struck = starts.filter((when) => when > begun);
    const first = Math.min(...struck);
    return [...new Set(struck.map((when) => Math.round((when - first) * 100)))]
      .filter((offset) => offset < 200)
      .sort((one, other) => one - other);
  };
  const first = opening();
  frames(island, 30);
  assert.notDeepEqual(opening(), first);
});

test('with nowhere to play (no sound woken, or the music silenced) the director plays nothing and fails nothing', () => {
  const director = new MusicDirector({ output: () => null, duck: () => assert.fail('nothing to lower'), timed: false });
  director.frame({ ...island, struck: true }, 0.1);
  director.pump(1);
});

test("a boss's wake holds the song it leads into, though that song played before it (the wreck's waves, then Thule)", () => {
  const lead = { lead: { program: 0, volume: 100, pan: 64, role: 'bed' } } as const;
  const kit = { volume: 100, role: 'combat', keys: {} } as const;
  const beats = makeSong({ name: 'beats', bpm: 120, bars: 2, tracks: lead, kit }, (w) => {
    for (let beat = 0; beat < 8; beat++) w.note('lead', Math.floor(beat / 4), beat % 4, 0.5, 'A4', 90);
  });
  const wake = makeSong({ name: 'wake', bpm: 120, bars: 2, tracks: lead, kit }, () => undefined);
  const made = (): Scores => ({
    ...scores,
    bosses: { ...scores.bosses, boarding: { phases: [beats, beats, beats], wake } },
  });
  const { frames, starts, clock } = directed(made);
  const wreck: Hearing = {
    ...island,
    place: { kind: 'sea' },
    story: { kind: 'fight', score: 'boarding', least: 'tension' },
  };
  frames({ ...wreck, foes: [brute({ engaged: true })] }, 3);
  const woke = clock();
  frames({ ...wreck, foes: [brute({ id: 7, name: 'Captain Brannoc Thule', rank: 5, engaged: true })] }, 7);
  // The wake begins on the next bar line, within 2 s, and lasts two bars (4 s); the song it cut fades over a beat.
  assert.deepEqual(
    starts.filter((when) => when > woke + 2.7 && when < woke + 4),
    [],
    'nothing under the wake',
  );
  assert.ok(
    starts.some((when) => when >= woke + 4),
    'the first phase once the wake has played',
  );
});

test('a fight that cuts a sting short brings in the song waiting behind it as the sting ends, not where it would have', () => {
  const { frames, starts, clock } = directed();
  // In the desert, whose family's score has a defeat of its own.
  const desert: Hearing = { ...island, place: { kind: 'island', climate: 'desert', node: 'patrol' } };
  const near = brute({ distance: 10 });
  frames({ ...desert, foes: [brute({ engaged: true })] }, 4);
  // Felled: the family's defeat sounds; risen with a foe alert near, the tension waits behind it.
  frames({ ...desert, dead: true, health: 0, foes: [near] }, 1);
  frames({ ...desert, foes: [near] }, 2);
  const engaged = clock();
  frames({ ...desert, foes: [brute({ engaged: true })] }, 8);
  // The sting (9 s, its bars 1.4 s) fades out by its next bar after the cut: past that, any note is the song's.
  const after = starts.filter((when) => when > engaged + 3 && when < engaged + 5.5);
  assert.ok(after.length > 0, "the fight's song plays once the cut sting has faded, never seconds of silence");
});

test('the plaza band plays where it is heard in the social space, and nowhere else', () => {
  const social: Hearing = { ...island, place: { kind: 'social', climate: 'temperate-coast' } };
  const band = (metres: number): BandHeard => ({
    musicians: (['lute', 'flute', 'recorder', 'tambourine'] as const).map((instrument, nth) => ({
      instrument,
      place: [metres, nth],
    })),
    listener: [0, 0],
  });
  const struck = (hearing: Hearing, heard: BandHeard | null) => {
    const run = directed();
    run.frames(hearing, 4, heard);
    return run.starts.length;
  };
  const alone = struck(social, null);
  assert.ok(struck(social, band(3)) > alone + 20, 'its notes heard close by');
  assert.equal(struck(social, band(40)), alone, 'none far off');
  assert.equal(struck(island, band(3)), struck(island, null), 'and none off the social space');
});

test('silenced mid-fight, its songs stop at once and schedule nothing more while the silence lasts', () => {
  const { audio, starts } = fakeAudio();
  let [now, silenced] = [0, false];
  const out = audio.createGain();
  const director = new MusicDirector({
    output: () => (silenced ? null : { audio, out }),
    duck: () => undefined,
    timed: false,
    clock: () => now,
  });
  const frames = (hearing: Hearing, seconds: number) => {
    for (let spent = 0; spent < seconds; spent += 1 / 60) {
      now += 1 / 60;
      director.frame(hearing, 1 / 60);
      director.pump(now);
    }
  };
  const fight = { ...island, foes: [brute({ engaged: true })], struck: true };
  frames(fight, 4);
  assert.ok(starts.length > 0, 'the fight plays');
  silenced = true;
  frames(fight, 1);
  const stopped = starts.length;
  frames(fight, 4);
  assert.equal(starts.length, stopped, 'though hushed every frame');
});

test("the Drowned Vale's scores are built only once they are first asked for, the same ones after", () => {
  const scores = overlookScores();
  for (const name of ['breach', 'vale'] as const)
    assert.ok(Object.getOwnPropertyDescriptor(scores, name)?.get, `${name} is built when asked for`);
  assert.ok(Object.getOwnPropertyDescriptor(scores.bosses, 'steward')?.get);
  assert.equal(overlookScores().breach, scores.breach, 'built once');
});

test("a reel's silence lets a boss's fall sting fade with the song, and leaves the ambience as it stood", () => {
  const { frames, starts, ducks, clock } = directed();
  const thule = brute({ id: 7, name: 'Captain Brannoc Thule', rank: 5, engaged: true });
  frames({ ...island, foes: [thule] }, 3);
  frames({ ...island, foes: [{ ...thule, health: 0 }] }, 0.5);
  frames(island, 2);
  const sting = starts.length;
  // His fall said, the orders' reel begins and asks the music to ring out.
  const hushedAt = clock();
  const ducked = ducks.length;
  frames(hushed(false, true), 16);
  assert.ok(sting > 0);
  assert.deepEqual(
    starts.slice(sting).filter((when) => when > hushedAt + 4),
    [],
    'no note of the sting under the reel',
  );
  assert.deepEqual(ducks.slice(ducked), [], 'the ambience left where it stood, for the reel to draw back');
  // The story's own silence between its beats lets the world's sounds back up, as ever.
  frames({ ...island, foes: [thule] }, 3);
  frames(hushed(), 4);
  assert.equal(ducks.at(-1), 1, "the prologue's silence lets the ambience back");
});

test('after a reel, which draws the ambience back itself, the story’s theme lowers it again as Kerra’s talk goes on', () => {
  const { frames, ducks } = directed();
  frames(sung('theme', 'tension'), 3);
  assert.deepEqual(ducks, [0.8], 'a little under her theme');
  // Her reel plays its own score, and gives the world's ambience back whole as the view comes back (`reelSound.ts`).
  frames(hushed(false, true), 6);
  assert.deepEqual(ducks, [0.8], 'left where it stood under the reel');
  frames(sung('theme', 'tension'), 3);
  assert.deepEqual(ducks, [0.8, 0.8], 'lowered again under her theme, not left whole');
});
