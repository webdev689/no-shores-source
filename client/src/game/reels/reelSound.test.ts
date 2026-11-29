import assert from 'node:assert/strict';
import { test } from 'node:test';
import story from '../../../../content/story/underDowns.json' with { type: 'json' };
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { LINE_GAP_S, reelsOf, timeReel } from '../../cinema/plates/reel.ts';
import { countingGpu } from '../../gpuForTests.ts';
import type { playSample } from '../../soundSamples.ts';
import { Stack } from '../../ui/stack.ts';
import {
  BLACK_IN_S,
  BLACK_OUT_S,
  INTO_S,
  LAST_HOLD_S,
  RISE_S,
  ReelPlayer,
  SKIP_FADE_S,
  typedSeconds,
} from './reelPlayer.ts';
import { REEL_SCAPES } from './reelScapes.ts';
import { ReelSound, WORLD_UNDER_REEL } from './reelSound.ts';
import { MUSIC_UNDER_LINE, musicLevelAt, soundPlan } from './reelSoundPlan.ts';

/** A stand-in audio context that makes any node asked of it, each remembering what was set on it and every value
 *  its parameters were sent, with the clock the test moves. */
function fakeAudio(label: string) {
  const nodes: { readonly kind: string; readonly node: Record<string, unknown> }[] = [];
  const param = () => {
    const sent: { readonly how: string; readonly value: number; readonly at: number }[] = [];
    const record =
      (how: string) =>
      (value: number | Float32Array, when = 0) =>
        void sent.push({ how, value: typeof value === 'number' ? value : (value.at(-1) ?? 0), at: when });
    return {
      value: 0,
      sent,
      setValueAtTime: record('set'),
      linearRampToValueAtTime: record('ramp'),
      exponentialRampToValueAtTime: record('ramp'),
      setTargetAtTime: record('target'),
      setValueCurveAtTime: record('curve'),
      cancelScheduledValues: () => undefined,
    };
  };
  const PARAMS = ['gain', 'frequency', 'detune', 'Q', 'pan', 'offset', 'playbackRate', 'threshold', 'knee', 'ratio'];
  const make = (kind: string) => {
    const node: Record<string, unknown> = {
      connect: (next: unknown) => next,
      disconnect: () => undefined,
      start: () => undefined,
      stop: () => undefined,
      addEventListener: () => undefined,
    };
    for (const name of PARAMS) node[name] = param();
    for (const name of ['attack', 'release']) node[name] = param();
    nodes.push({ kind, node });
    return node;
  };
  const audio = {
    label,
    currentTime: 0,
    sampleRate: 8000,
    destination: make('destination'),
    createGain: () => make('gain'),
    createOscillator: () => make('oscillator'),
    createBufferSource: () => make('source'),
    createBiquadFilter: () => make('filter'),
    createStereoPanner: () => make('panner'),
    createDynamicsCompressor: () => make('press'),
    createWaveShaper: () => make('shaper'),
    createConstantSource: () => make('constant'),
    createBuffer: (_channels: number, length: number, rate: number) => ({
      duration: length / rate,
      length,
      copyToChannel: () => undefined,
      getChannelData: () => new Float32Array(length),
    }),
  };
  return { audio, nodes, out: make('out') };
}

const reels = reelsOf(story, PICTURE_KEYS);

/** The real introduction played through the real player, its plates drawn at once, the world's and the music's
 *  sound on stand-ins: every recording asked for, every duck, and the clocks moved with the frames. */
function staged() {
  const world = fakeAudio('world');
  const music = fakeAudio('music');
  const asked: { readonly cue: string; readonly time: number }[] = [];
  const ducks: { readonly level: number; readonly time: number }[] = [];
  let time = 0;
  const play = ((...args: unknown[]) => {
    asked.push({ cue: args[2] as string, time });
    const source = world.audio.createBufferSource();
    return Object.assign(source, { buffer: { duration: 20 } });
  }) as unknown as typeof playSample;
  const cast = { speakers: { kerra: { name: 'Kerra', voice: 'kerra', colour: null } }, voices: {} };
  const player = new ReelPlayer({
    ...{ gpu: countingGpu().gpu, stack: new Stack(), cast, reels },
    screen: {
      ...{ fade: () => undefined, bars: () => undefined, showLoading: () => undefined, showSkip: () => undefined },
      skipClear: () => ({ width: 0, height: 0 }),
    },
    soundOut: () => ({ audio: world.audio, out: world.out }) as never,
    musicOut: () => ({ audio: music.audio, out: music.out }) as never,
    duck: (level, seconds) => void ducks.push({ level, time: time + seconds }),
    viewSize: () => ({ width: 64, height: 36 }),
    draw: () => Promise.resolve([]),
    view: () => ({ draw: () => undefined, destroy: () => undefined }),
    play,
  });
  const STEP_S = 1 / 20;
  const run = (until: () => boolean, skip = false, most = 200) => {
    const from = time;
    while (!until() && time - from < most) {
      player.frame(STEP_S, skip);
      time += STEP_S;
      world.audio.currentTime = time;
      music.audio.currentTime = time;
    }
  };
  return { player, world, music, asked, ducks, run, now: () => time };
}

/** The music's own level: the first gain the reel made on the music's bus, the one its levels are written to. */
const musicLevel = (music: ReturnType<typeof fakeAudio>) =>
  music.nodes.find((each) => each.kind === 'gain')?.node.gain as { sent: { how: string; value: number }[] };

test("the introduction plays its own score under its plates, under Kerra's lines and between them, into the black", async () => {
  const { player, world, music, asked, ducks, run, now } = staged();
  const played = player.playReel('expanse');
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(player.hearing()?.story, { kind: 'silence', cut: false }, "the game's own music rings out");
  assert.equal(ducks[0]?.level, WORLD_UNDER_REEL, "the town's ambience drawn back");
  run(() => player.stage === 'black');
  run(() => player.stage === 'reel');
  const level = musicLevel(music);
  assert.ok(level, 'the score is playing on the music bus');
  assert.ok(
    music.nodes.some((each) => each.kind === 'oscillator' || each.kind === 'source'),
    'its notes are built',
  );
  const readings: { time: number; value: number }[] = [];
  const start = now();
  while (player.stage === 'reel') {
    run(() => false, false, 0.05);
    readings.push({ time: now() - start, value: level.sent.at(-1)?.value ?? 0 });
  }
  const lines = (reels.expanse?.plates ?? []).flatMap((plate) => plate.lines);
  assert.ok(
    readings.filter((reading) => Math.abs(reading.value - MUSIC_UNDER_LINE) < 0.02).length > lines.length * 10,
    'under each line',
  );
  assert.ok(
    readings.some((reading) => reading.value > 0.95),
    'whole between them',
  );
  run(() => player.stage === null);
  await played;
  assert.ok((level.sent.at(-1)?.value ?? 1) < 0.01, 'resolved into the black');
  assert.equal(ducks.at(-1)?.level, 1, "the town's ambience back");
  // Each plate's own recordings (those no other plate's beds share) were asked for in the plates' order, as each came.
  const plates = reels.expanse?.plates ?? [];
  const bedsOf = (picture: string) =>
    (REEL_SCAPES[picture] ?? []).flatMap((voice) =>
      'cue' in voice.sound && voice.kind === 'bed' ? [voice.sound.cue] : [],
    );
  const firsts = plates.map((plate) => {
    const others = new Set(plates.filter((other) => other !== plate).flatMap((other) => bedsOf(other.picture)));
    const cues = bedsOf(plate.picture).filter((cue) => !others.has(cue));
    return cues.length ? Math.min(...asked.filter((each) => cues.includes(each.cue)).map((each) => each.time)) : null;
  });
  const heard = firsts.filter((first): first is number => first !== null);
  assert.ok(
    heard.length >= 5 && heard.every((first, nth) => nth === 0 || first >= (heard[nth - 1] ?? 0)),
    `${firsts.join(', ')}`,
  );
  const pans = world.nodes
    .filter((each) => each.kind === 'panner')
    .map((each) => (each.node.pan as { value: number }).value);
  assert.ok(pans.some((pan) => pan < -0.3) && pans.some((pan) => pan > 0.3), 'placed left and right');
});

test('a skip ends the score and the sounds with a short fall, never a cut', async () => {
  const { player, world, music, run, now } = staged();
  const played = player.playReel('expanse');
  await new Promise((resolve) => setImmediate(resolve));
  run(() => player.stage === 'reel');
  run(() => false, false, 20);
  const skippedAt = now();
  run(() => player.stage === 'out', true);
  const level = musicLevel(music);
  const fall = level.sent.filter((sent) => sent.how === 'ramp');
  assert.ok(fall.length > 0 && fall.at(-1)?.value === 0, 'the music ramps down');
  const lasts = (fall.at(-1) as { at?: number } | undefined)?.at ?? 0;
  // Space is held a second before it skips; then the fall takes 1.2 s, over the fade to black and the black.
  assert.ok(lasts - skippedAt > 2 && lasts - skippedAt < 2.4, `held, then over about a second: ${lasts - skippedAt}`);
  const master = world.nodes.find((each) => each.kind === 'gain')?.node.gain as {
    sent: { how: string; value: number }[];
  };
  assert.equal(master.sent.filter((sent) => sent.how === 'ramp').at(-1)?.value, 0, 'the sounds too');
  run(() => player.stage === null);
  await played;
});

/** The introduction's sound alone on stand-ins, its plan as the player makes it, every fetch and release counted. */
function soundAlone() {
  const world = fakeAudio('world');
  const ducks: number[] = [];
  const fetched: string[][] = [];
  const released: string[][] = [];
  const reel = reels.expanse;
  assert.ok(reel);
  const timed = timeReel(reel, typedSeconds);
  const scene = { hold: LAST_HOLD_S - LINE_GAP_S, blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const sound = new ReelSound({
    soundOut: () => ({ audio: world.audio, out: world.out }) as never,
    musicOut: () => null,
    duck: (level) => void ducks.push(level),
    play: (() => null) as never,
    prefetch: (_audio, ids) => void fetched.push([...ids]),
    release: (ids) => void released.push([...ids]),
  });
  const frames = (seconds: number) => {
    for (let time = 0; time < seconds; time += 1 / 20) sound.frame(1 / 20);
  };
  return { sound, plan: soundPlan(reel, timed, scene), ducks, fetched, released, frames };
}

test('a skip in the black, before the plates show, still falls silent and lets everything go', () => {
  const { sound, plan, fetched, released, frames } = soundAlone();
  sound.begin(plan, INTO_S + BLACK_IN_S);
  frames(1.6);
  sound.end(3 * SKIP_FADE_S, 2 * SKIP_FADE_S);
  frames(2);
  assert.equal(sound.playing, false, 'let go');
  assert.equal(fetched.length, 1);
  assert.deepEqual(released, fetched, 'every recording fetched is let go');
});

test("the town's ambience stays drawn back under the reel, though the music director writes the same duck", () => {
  const { sound, plan, ducks, frames } = soundAlone();
  sound.begin(plan, INTO_S + BLACK_IN_S);
  // The director, hearing the reel's silence, lets its own duck go.
  ducks.push(1);
  frames(0.6);
  assert.equal(ducks.at(-1), WORLD_UNDER_REEL, 'drawn back again within half a second');
  sound.end(BLACK_OUT_S);
  frames(1);
  assert.equal(ducks.at(-1), 1, 'and back once the plates have gone');
  sound.stop();
});

test('a score whose music bus wakes only after the first plate shows still begins under the plates', () => {
  const music = fakeAudio('music');
  let awake = false;
  const reel = reels.expanse;
  assert.ok(reel);
  const scene = { hold: LAST_HOLD_S - LINE_GAP_S, blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const plan = soundPlan(reel, timeReel(reel, typedSeconds), scene);
  const sound = new ReelSound({
    soundOut: () => null,
    musicOut: () => (awake ? ({ audio: music.audio, out: music.out } as never) : null),
    duck: () => undefined,
    play: (() => null) as never,
    prefetch: () => undefined,
    release: () => undefined,
  });
  sound.begin(plan, INTO_S + BLACK_IN_S);
  sound.start();
  for (let time = 0; time < 3; time += 1 / 20) sound.frame(1 / 20);
  assert.equal(musicLevel(music), undefined, 'nothing on a bus that is asleep');
  music.audio.currentTime = 40;
  awake = true;
  for (let time = 0; time < 1; time += 1 / 20) {
    sound.frame(1 / 20);
    music.audio.currentTime += 1 / 20;
  }
  const level = musicLevel(music);
  assert.ok(level, 'the score begins once the bus wakes');
  assert.ok(
    music.nodes.some((each) => each.kind === 'oscillator' || each.kind === 'source'),
    'its notes are built',
  );
  sound.stop();
  // Past the stop's fall, so the song player's own clock lets it go.
  music.audio.currentTime += 1;
  const levels = level.sent.filter((sent) => sent.how === 'target').map((sent) => sent.value);
  assert.ok(Math.abs((levels.at(-1) ?? 0) - musicLevelAt(plan, 4)) < 0.01, 'at its level for the plates at 4 s');
});
