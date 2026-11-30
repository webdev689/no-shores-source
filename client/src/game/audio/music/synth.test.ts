import assert from 'node:assert/strict';
import { test } from 'node:test';
import listed from '../../../../../content/audio/freesound.json' with { type: 'json' };
import bank from '../../../../../content/audio/sounds.json' with { type: 'json' };
import { RINGING_HZ, RINGING_S } from './fmBank.ts';
import { type Song, makeSong } from './score.ts';
import { SongPlayer } from './songPlayer.ts';
import { PARTIALS_HZ, type SynthVoice, planOf, synthNote, warmNote } from './synth.ts';
import { notesOf, valeMusic, valeSongs } from './vale.ts';
import { KIT } from './valeParts.ts';
import { type Instrument, VOICES } from './voices.ts';

/** A gain's automation as the engine wrote it: each call, its value and its time. */
type Move = readonly [string, number, number];

/** An audio context that builds nothing, keeping what it was asked to build: each oscillator (its wave, if any, and
 *  whether anything bends its pitch), each source's start and stop, each gain's moves, each connection into an
 *  oscillator's frequency. */
function fakeAudio() {
  const built = {
    waves: 0,
    buffers: 0,
    oscillators: [] as { wave: boolean; start: number; stop: number; pitch: number }[],
    sources: [] as { start: number; stop: number }[],
    gains: [] as Move[][],
    bent: 0,
  };
  const param = (owner: string) => {
    const moves: Move[] = [];
    const record =
      (kind: string) =>
      (value: number, when = 0) =>
        moves.push([kind, value, when]);
    return {
      owner,
      moves,
      value: 0,
      setValueAtTime: record('set'),
      linearRampToValueAtTime: record('linear'),
      exponentialRampToValueAtTime: record('exponential'),
      setValueCurveAtTime() {},
      cancelScheduledValues() {},
    };
  };
  const node = <More extends object>(more: More) => ({
    connect: (to: { owner?: string }) => {
      if (to?.owner === 'oscillator') built.bent++;
      return to;
    },
    disconnect() {},
    ...more,
  });
  const audio = {
    currentTime: 0,
    sampleRate: 48000,
    createGain: () => {
      const gain = param('gain');
      built.gains.push(gain.moves);
      return node({ gain });
    },
    createOscillator: () => {
      const made = { wave: false, start: 0, stop: Infinity, pitch: 0 };
      built.oscillators.push(made);
      const frequency = param('oscillator');
      frequency.setValueAtTime = (value: number, when = 0) => {
        if (!made.pitch) made.pitch = value;
        return frequency.moves.push(['set', value, when]);
      };
      return node({
        frequency,
        detune: param('detune'),
        setPeriodicWave: () => (made.wave = true),
        start: (when: number) => (made.start = when),
        stop: (when: number) => (made.stop = Math.min(made.stop, when)),
        onended: null,
      });
    },
    createPeriodicWave: () => (built.waves++, {}),
    createBufferSource: () => {
      const made = { start: 0, stop: Infinity };
      built.sources.push(made);
      return node({
        buffer: null,
        loop: false,
        start: (when: number) => (made.start = when),
        stop: (when: number) => (made.stop = Math.min(made.stop, when)),
        onended: null,
      });
    },
    createBiquadFilter: () => node({ frequency: param('filter'), Q: param('q'), gain: param('gain'), type: 'lowpass' }),
    createStereoPanner: () => node({ pan: param('pan') }),
    createDynamicsCompressor: () =>
      node({ threshold: param('c'), knee: param('c'), ratio: param('c'), attack: param('c'), release: param('c') }),
    createWaveShaper: () => node({ curve: null, oversample: 'none' }),
    createBuffer: (_channels: number, length: number) => {
      built.buffers++;
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
  };
  return { audio: audio as unknown as BaseAudioContext, built };
}

test("every Vale track and drum plays an instrument of the synthesiser's own, and no recording is named", () => {
  const songs = valeSongs();
  let notes = 0;
  for (const { song, name } of notesOf(songs)) {
    assert.ok(name && name in VOICES, `${song.name}: a note on no instrument of the synthesiser's`);
    notes++;
  }
  assert.ok(notes > 40000, `the whole of the Vale's music (${notes} notes)`);
  for (const song of songs) assert.ok(!JSON.stringify(song).includes('music.'), `${song.name} names a recording`);
  assert.ok(!listed.cues.some((cue) => cue.id.startsWith('music.')), 'no music cue is wanted from Freesound');
  assert.ok(!Object.keys(bank.sounds).some((id) => id.startsWith('music.')), 'nor published');
  const used = new Set([...notesOf(songs)].map((note) => note.name));
  assert.deepEqual(
    Object.keys(VOICES).filter((name) => !used.has(name as Instrument)),
    [],
    'every instrument is played',
  );
});

test('the player builds a synthesised note on its engine, never on the FM bank', () => {
  const { audio, built } = fakeAudio();
  const song = valeMusic().fights.mending.song;
  let now = 0;
  const player = new SongPlayer(audio, audio.createGain(), { timed: false, clock: () => now });
  player.play(song, 0);
  for (now = 0; now < 8; now += 0.1) player.pump(now);
  assert.ok(built.oscillators.length > 200 && built.waves > 0, 'notes were built, on waves of their own');
  assert.equal(built.bent, 0, 'no oscillator bends another: none is an FM pair');
});

test('a fight whose notes were made ahead builds no wave or noise as it plays', () => {
  const { audio, built } = fakeAudio();
  const song = valeMusic().scrivener.phases[0] as Song;
  for (const { name, hz } of notesOf([song])) if (name) warmNote(audio, VOICES[name as Instrument], hz);
  const [waves, buffers] = [built.waves, built.buffers];
  assert.ok(waves > 0 && buffers > 0, 'made ahead');
  let now = 0;
  const player = new SongPlayer(audio, audio.createGain(), { timed: false, clock: () => now });
  player.play(song, 0);
  for (now = 0; now < 30; now += 0.1) player.pump(now);
  assert.deepEqual([built.waves, built.buffers], [waves, buffers], 'nothing more built while it plays');
});

test('a struck note let go early dies along its decay until then, and is damped from there', () => {
  const { audio, built } = fakeAudio();
  const bell = VOICES.bells;
  const held = 0.43;
  synthNote(audio, bell, { hz: 294, when: 1, held, amp: 1 }, (gain) => gain);
  const envelope = built.gains[0] ?? [];
  const plan = planOf(bell, 294, held);
  const peak = envelope[1]?.[1] ?? 0;
  const along = (held - bell.envelope.attack) / bell.envelope.decay;
  const released = envelope.find(
    (move) => Math.abs(move[2] - (1 + plan.releaseAt)) < 1e-9 && move[0] === 'exponential',
  );
  assert.ok(released, 'a move at its release');
  assert.ok(Math.abs((released?.[1] ?? 0) - peak * (0.0001 / peak) ** along) < 1e-9, 'on its decay curve there');
  assert.deepEqual(envelope.at(-1), ['exponential', 0.0001, 1 + plan.end], 'then damped to silence');
});

test("no Vale note's harmonics, partials or noise reach past the partials ceiling", () => {
  for (const { song, name, hz, held, drum } of notesOf(valeSongs())) {
    const voice: SynthVoice = VOICES[name as Instrument];
    const plan = planOf(voice, hz, held, drum);
    const reach = Math.max(1, voice.glide?.from ?? 1) * 2 ** (((voice.vibrato?.cents ?? 0) + 12) / 1200);
    const top = plan.harmonics.length * hz * reach;
    assert.ok(plan.harmonics.length === 0 || top <= PARTIALS_HZ * 1.01, `${song.name} ${name}: a harmonic at ${top}`);
    for (const partial of plan.partials)
      assert.ok(partial.hz * reach <= PARTIALS_HZ * 1.01, `${song.name} ${name}: a partial at ${partial.hz}`);
    for (const band of voice.noise ?? [])
      assert.ok((band.follow ? band.hz * hz : band.hz) <= PARTIALS_HZ, `${song.name} ${name}: noise at ${band.hz}`);
  }
});

test('no pure tone over 1.5 kHz rings past a tenth of a second, and a drum lasts no longer than its kit drum', () => {
  for (const { song, name, hz, held, drum } of notesOf(valeSongs())) {
    const voice: SynthVoice = VOICES[name as Instrument];
    const plan = planOf(voice, hz, held, drum);
    // Each pitch at its highest: its glide's top, its vibrato's and its copies' cents, a partial's warbling twin.
    const reach =
      Math.max(1, voice.glide?.from ?? 1, voice.glide?.to ?? 1) *
      2 ** (((voice.vibrato?.cents ?? 0) + (voice.copies?.cents ?? 0)) / 1200);
    for (const partial of plan.partials.filter((each) => each.hz * reach + (each.beat ?? 0) > RINGING_HZ))
      assert.ok((partial.ring ?? Infinity) <= RINGING_S, `${song.name} ${name}: ${partial.hz} Hz rings`);
    if (plan.harmonics.length === 1 && hz * reach > RINGING_HZ)
      assert.ok(plan.end <= RINGING_S, `${song.name} ${name}: a lone ${hz} Hz tone held`);
    if (drum) assert.ok(plan.end <= drum.attack + drum.decay + 1e-9, `${song.name} ${name} outlasts its drum`);
  }
});

test('a note rises from silence to its peak, holds its sustain, and is silent once its release has run', () => {
  for (const [name, voice] of Object.entries(VOICES) as [Instrument, SynthVoice][]) {
    const { audio, built } = fakeAudio();
    const struck = { hz: 220, when: 1, held: 0.8, amp: 1 };
    const sounding = synthNote(audio, voice, struck, (gain) => gain);
    const plan = planOf(voice, 220, 0.8);
    const end = struck.when + plan.end;
    assert.equal(sounding.endsAt, end, name);
    const envelope = built.gains[0] ?? [];
    assert.deepEqual(envelope[0], ['set', 0.0001, 1], `${name} starts silent`);
    assert.equal(envelope[1]?.[0], 'linear', `${name} rises`);
    assert.ok(Math.abs((envelope[1]?.[2] ?? 0) - (1 + plan.envelope.attack)) < 1e-9, `${name} peaks after its attack`);
    assert.deepEqual(envelope.at(-1), ['exponential', 0.0001, end], `${name} falls silent at its end`);
    if (plan.envelope.sustain > 0)
      assert.equal(plan.releaseAt, Math.max(0.8, plan.envelope.attack + plan.envelope.decay), `${name} holds`);
    for (const source of [...built.oscillators, ...built.sources])
      assert.ok(source.stop <= end + 0.02 + 1e-9, `${name}: a source sounds past its end`);
  }
});

test("a tone's wave holds fewer harmonics the higher its note, and a struck voice dies whether held or not", () => {
  const choir = VOICES.choir;
  const low = planOf(choir, 110, 1).harmonics.length;
  const high = planOf(choir, 880, 1).harmonics.length;
  assert.ok(low > high && high >= 5, `${low} then ${high}`);
  const bell = planOf(VOICES.bells, 294, 30);
  assert.equal(bell.end, VOICES.bells.envelope.attack + VOICES.bells.envelope.decay, 'a bell rings out, never held');
  const damped = planOf(VOICES.piano, 147, 0.2);
  assert.ok(Math.abs(damped.end - (0.2 + VOICES.piano.envelope.release)) < 1e-9, 'a piano note let go is damped');
});

/** What makes each instrument itself, as its design says (voices.ts). */
const DESIGNS: Readonly<Record<Instrument, (voice: SynthVoice) => boolean>> = {
  choir: (voice) =>
    (voice.body?.bands.length ?? 0) >= 3 && !!voice.body?.sway && !!voice.vibrato && !!voice.noise?.some((n) => n.held),
  high: (voice) => (voice.body?.bands.length ?? 0) >= 3 && (voice.body?.bands[0]?.hz ?? 0) > 700 && !!voice.vibrato,
  organ: (voice) =>
    (voice.tone?.harmonics?.length ?? 0) >= 8 && (voice.tone?.harmonics?.[2] ?? 0) > 0.2 && !voice.vibrato,
  bass: (voice) => (voice.body?.bands[0]?.hz ?? 0) < 150 && (voice.tone?.tilt ?? 0) === 1,
  ostinato: (voice) =>
    voice.envelope.decay < 0.2 && voice.envelope.sustain < 0.5 && (voice.bright?.to ?? 9) < (voice.bright?.from ?? 0),
  cello: (voice) =>
    (voice.vibrato?.cents ?? 0) >= 12 && (voice.body?.bands.length ?? 0) >= 3 && (voice.glide?.from ?? 1) < 1,
  horn: (voice) => (voice.bright?.to ?? 0) > (voice.bright?.from ?? 9) && (voice.glide?.from ?? 1) < 1,
  drone: (voice) =>
    voice.envelope.attack >= 2 && !!voice.tremolo && voice.tremolo.rate < 0.5 && (voice.copies?.count ?? 0) >= 3,
  bells: (voice) =>
    !!voice.partials?.some((part) => Math.abs(part.ratio - 1.183) < 0.01) &&
    !!voice.partials?.some((part) => part.ratio === 0.5) &&
    !!voice.partials?.some((part) => (part.beat ?? 0) > 0) &&
    voice.envelope.sustain === 0 &&
    voice.envelope.decay >= 4,
  glass: (voice) => voice.envelope.attack >= 0.5 && (voice.partials ?? []).slice(1).every((part) => part.gain <= 0.15),
  water: (voice) => !!voice.partials?.some((part) => !Number.isInteger(part.ratio)) && (voice.vibrato?.rate ?? 9) < 1,
  timpani: (voice) =>
    !!voice.partials?.some((part) => Math.abs(part.ratio - 1.5) < 0.01) && voice.envelope.sustain === 0,
  taiko: (voice) =>
    (voice.glide?.to ?? 1) < (voice.glide?.from ?? 1) && !!voice.partials?.some((part) => part.ratio === 1.59),
  frame: (voice) => (voice.glide?.to ?? 1) < (voice.glide?.from ?? 1) && !!voice.noise?.some((n) => n.follow),
  boom: (voice) => (voice.glide?.from ?? 1) / (voice.glide?.to ?? 1) >= 2 && !!voice.noise?.some((n) => n.hz < 100),
  metal: (voice) => !!voice.partials?.length && (voice.partials ?? []).every((part) => (part.ring ?? 9) <= RINGING_S),
  bowed: (voice) =>
    !voice.tone &&
    !voice.partials &&
    (voice.noise?.length ?? 0) >= 4 &&
    voice.envelope.attack === KIT.drums.bowed.attack,
  riser: (voice) =>
    !voice.tone &&
    !voice.partials &&
    (voice.bright?.to ?? 0) > (voice.bright?.from ?? 9) &&
    voice.bright?.seconds === KIT.drums.riser.attack,
  piano: (voice) =>
    voice.envelope.sustain === 0 && (voice.tone?.tilt ?? 0) >= 2 && (voice.bright?.to ?? 9) < (voice.bright?.from ?? 0),
  harp: (voice) => voice.envelope.sustain === 0 && (voice.tone?.harmonics?.[6] ?? 1) < 0.01,
  bowl: (voice) => !!voice.partials?.some((part) => Math.abs(part.ratio - 2.71) < 0.01) && voice.envelope.attack >= 1,
};

test('each instrument is made of the parts its design names', () => {
  for (const [name, holds] of Object.entries(DESIGNS) as [Instrument, (voice: SynthVoice) => boolean][])
    assert.ok(holds(VOICES[name]), name);
  assert.deepEqual(Object.keys(DESIGNS).sort(), Object.keys(VOICES).sort());
});

test("a drum on an instrument takes its kit drum's pitch and shape", () => {
  const song = makeSong({ name: 'kit', bpm: 60, bars: 1, tracks: {}, kit: { ...KIT } }, (w) => {
    w.hit('riser', 0, 0, 100);
    w.hit('taiko', 0, 2, 100);
  });
  const { audio, built } = fakeAudio();
  let now = 0;
  const player = new SongPlayer(audio, audio.createGain(), { timed: false, clock: () => now });
  player.play(song, 0, { loop: false });
  for (now = 0; now < 3; now += 0.1) player.pump(now);
  const [riser, taiko] = [KIT.drums.riser, KIT.drums.taiko];
  assert.ok(built.sources.length > 0, 'a riser is noise');
  for (const source of built.sources.filter((each) => each.start < 1))
    assert.ok(source.stop <= riser.attack + riser.decay + 0.02 + 1e-9, 'a riser lasts no longer than its drum');
  const skin = built.oscillators.find((each) => each.start >= 2);
  assert.ok(skin, 'the taiko sounds on beat 2');
  assert.equal(skin.pitch, taiko.hz * VOICES.taiko.glide.from, "it strikes at its kit drum's pitch, falling");
  assert.ok(Math.abs(skin.stop - (2 + 0.002 + taiko.decay + 0.02)) < 1e-9, "it lasts its kit drum's attack and decay");
});
