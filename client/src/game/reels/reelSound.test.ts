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
import { drawnAtOnce } from './reelsForTests.ts';
import { BED_TOP_HZ, ReelSound, SCAPE_LIMIT_DB, WORLD_UNDER_REEL } from './reelSound.ts';
import { MUSIC_UNDER_LINE, musicLevelAt, sectionLiftAt, soundPlan } from './reelSoundPlan.ts';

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
      connect: (next: unknown) => ((node.next = next), next),
      disconnect: () => undefined,
      start: () => undefined,
      stop: () => undefined,
      addEventListener: () => undefined,
      setPeriodicWave: () => undefined,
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
    createPeriodicWave: () => ({}),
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
      holdTouches: () => undefined,
    },
    soundOut: () => ({ audio: world.audio, out: world.out }) as never,
    musicOut: () => ({ audio: music.audio, out: music.out }) as never,
    duck: (level, seconds) => void ducks.push({ level, time: time + seconds }),
    viewSize: () => ({ width: 64, height: 36 }),
    draw: drawnAtOnce,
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
  assert.deepEqual(
    player.hearing()?.story,
    { kind: 'silence', cut: false, reel: true },
    "the game's own music rings out",
  );
  assert.equal(ducks[0]?.level, WORLD_UNDER_REEL, "the town's ambience drawn back");
  run(() => player.stage === 'black');
  run(() => player.stage === 'reel');
  const level = musicLevel(music);
  assert.ok(level, 'the score is playing on the music bus');
  assert.ok(
    music.nodes.some((each) => each.kind === 'oscillator' || each.kind === 'source'),
    'its notes are built',
  );
  const reel = reels.expanse;
  assert.ok(reel);
  const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const plan = soundPlan(reel, timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S), scene);
  // Read as written, each section's measured lift divided out.
  const readings: { time: number; value: number }[] = [];
  const start = now();
  while (player.stage === 'reel') {
    run(() => false, false, 0.05);
    const lift = sectionLiftAt(plan, player.reelTime);
    readings.push({ time: now() - start, value: (level.sent.at(-1)?.value ?? 0) / lift });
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

test('the plates’ sounds play under a ceiling, so a recording’s pop is held at the loudest call, never far over the scene', () => {
  const { player, world, run } = staged();
  void player.playReel('expanse');
  run(() => player.stage === 'reel');
  const ceilings = world.nodes.filter((each) => each.kind === 'shaper');
  assert.equal(ceilings.length, 1, 'one ceiling over all the plates');
  const curve = ceilings[0]?.node.curve as Float32Array;
  const top = 10 ** (SCAPE_LIMIT_DB / 20);
  assert.ok(Math.abs(Math.max(...curve) - top) < 1e-3, `never past ${SCAPE_LIMIT_DB} dBFS`);
  assert.equal(world.nodes.filter((each) => each.kind === 'press').length, 0, 'and no compressor raising the scene');
});

test("each plate's steady beds and its calls of noise are cut above BED_TOP_HZ, so their hiss is gone", () => {
  const { player, world, run } = staged();
  void player.playReel('expanse');
  run(() => player.stage === 'reel');
  const firstBeds = (REEL_SCAPES.expanse ?? []).filter((voice) => voice.kind === 'bed').length;
  const cuts = () => world.nodes.filter((each) => each.kind === 'filter');
  assert.ok(firstBeds > 0 && cuts().length === firstBeds, `a cut a bed of the first plate: ${cuts().length}`);
  const tops = cuts();
  for (const { node } of tops) {
    assert.equal(node.type, 'lowpass');
    assert.equal((node.frequency as { value: number }).value, BED_TOP_HZ);
    const into = world.nodes.filter((each) => each.node.next === node);
    assert.ok(into.length === 1 && into[0]?.kind === 'gain', "a bed's level goes through it");
    assert.equal(world.nodes.find((each) => each.node === node.next)?.kind, 'panner', 'on to where it stands');
  }
  // On through the burning port, where timbers crash and rubble falls as calls of noise.
  const alone = soundAlone();
  alone.sound.begin(alone.plan, 0.1);
  alone.sound.start();
  alone.frames(33);
  const builtBeds = alone.plan.plates
    .filter((plate) => plate.open < 33)
    .flatMap((plate) => REEL_SCAPES[plate.picture] ?? [])
    .filter((voice) => voice.kind === 'bed').length;
  const fireCuts = alone.world.nodes.filter((each) => each.kind === 'filter').length;
  assert.ok(fireCuts > builtBeds, `the fire's crashes cut too: ${fireCuts} cuts for ${builtBeds} beds`);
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
  const timed = timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S);
  const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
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
  return { sound, plan: soundPlan(reel, timed, scene), ducks, fetched, released, frames, world };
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
  const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const plan = soundPlan(reel, timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S), scene);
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

test("while the reel's time stands still its score and beds fall quiet, and come back in step once it moves", () => {
  const world = fakeAudio('world');
  const music = fakeAudio('music');
  const reel = reels.expanse;
  assert.ok(reel);
  const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const plan = soundPlan(reel, timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S), scene);
  const sound = new ReelSound({
    soundOut: () => ({ audio: world.audio, out: world.out }) as never,
    musicOut: () => ({ audio: music.audio, out: music.out }) as never,
    duck: () => undefined,
    play: (() => null) as never,
    prefetch: () => undefined,
    release: () => undefined,
  });
  const step = (seconds: number, audioSeconds = seconds) => {
    sound.frame(seconds);
    world.audio.currentTime += audioSeconds;
    music.audio.currentTime += audioSeconds;
  };
  sound.begin(plan, INTO_S + BLACK_IN_S);
  sound.start();
  for (let frame = 0; frame < 80; frame++) step(1 / 20);
  type Sent = { how: string; value: number; at: number }[];
  const sentOn = (node: Record<string, unknown> | undefined) => (node?.gain as { sent: Sent } | undefined)?.sent ?? [];
  const level = music.nodes.find((each) => each.kind === 'gain')?.node;
  const master = world.nodes.find((each) => each.kind === 'gain')?.node;
  const lastTarget = (node: Record<string, unknown> | undefined) =>
    sentOn(node)
      .filter((each) => each.how === 'target')
      .at(-1);
  assert.ok((lastTarget(level)?.value ?? 0) > 0, 'the score heard while the reel plays');
  // Frames that move the reel never let it fall; frames stopping (a hidden tab) leave a fall already set ahead.
  const ahead = sentOn(level).filter((each) => each.how === 'target' && each.at > music.audio.currentTime - 1 / 20);
  assert.ok(
    ahead.some((each) => each.value === 0),
    'a fall set just ahead, in case the frames stop',
  );
  // A menu over the view: the reel's frames take no time while the clocks run on.
  const gains = music.nodes.filter((each) => each.kind === 'gain').length;
  for (let frame = 0; frame < 40; frame++) step(0, 1 / 20);
  assert.equal(lastTarget(level)?.value, 0, 'the score falls quiet');
  assert.equal(lastTarget(master)?.value, 0, 'and the beds');
  assert.equal(music.nodes.filter((each) => each.kind === 'gain').length, gains, 'nothing begun while still');
  for (let frame = 0; frame < 10; frame++) step(1 / 20);
  assert.ok(music.nodes.filter((each) => each.kind === 'gain').length > gains, 'the score begun again, in step');
  assert.ok((lastTarget(master)?.value ?? 0) > 0, 'the beds back');
  // A slow device: each frame's time capped short of the clock's, a little lag every frame (0.025 s), which adds up:
  // the score is begun again once the creep comes to two seconds, never every frame nor every second.
  const slow = music.nodes.filter((each) => each.kind === 'gain').length;
  for (let frame = 0; frame < 78; frame++) step(0.1, 0.125);
  assert.equal(music.nodes.filter((each) => each.kind === 'gain').length, slow, 'a creep short of two seconds let be');
  for (let frame = 0; frame < 6; frame++) step(0.1, 0.125);
  const caught = music.nodes.filter((each) => each.kind === 'gain').length;
  assert.ok(caught > slow, 'begun again once the creep has added up past two seconds');
  for (let frame = 0; frame < 40; frame++) step(0.1, 0.125);
  assert.equal(music.nodes.filter((each) => each.kind === 'gain').length, caught, 'and not again until it does');
  const steady = caught;
  // A clock suspended (a phone's interruption): nothing begun again while it stands, once as it runs again.
  Object.assign(music.audio, { state: 'suspended' });
  for (let frame = 0; frame < 40; frame++) step(1 / 20, 0);
  assert.equal(music.nodes.filter((each) => each.kind === 'gain').length, steady, 'never while it stands');
  Object.assign(music.audio, { state: 'running' });
  step(1 / 20);
  const resumed = music.nodes.filter((each) => each.kind === 'gain').length;
  assert.ok(resumed > steady, 'begun again in step once it runs');
  for (let frame = 0; frame < 40; frame++) step(1 / 20);
  assert.equal(music.nodes.filter((each) => each.kind === 'gain').length, resumed, 'and only once');
  sound.stop();
  // Past every fall, so each song player's own clock lets it go.
  music.audio.currentTime += 1;
});

test("a slow device's frames move the reel as far as its score's clock, so the score never stops to be begun again", () => {
  const world = fakeAudio('world');
  const music = fakeAudio('music');
  const reel = reels.expanse;
  assert.ok(reel);
  const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const plan = soundPlan(reel, timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S), scene);
  const sound = new ReelSound({
    soundOut: () => ({ audio: world.audio, out: world.out }) as never,
    musicOut: () => ({ audio: music.audio, out: music.out }) as never,
    duck: () => undefined,
    play: (() => null) as never,
    prefetch: () => undefined,
    release: () => undefined,
  });
  sound.begin(plan, INTO_S + BLACK_IN_S);
  sound.start();
  // Each frame capped at 0.1 s while 0.125 s pass on the clocks (FRAME_MOST_S, a stall each frame), as the player
  // steps.
  const steps: number[] = [];
  const frame = () => {
    const step = typeof sound.step === 'function' ? sound.step(0.1) : 0.1;
    steps.push(step);
    sound.frame(step);
    world.audio.currentTime += 0.125;
    music.audio.currentTime += 0.125;
  };
  for (let nth = 0; nth < 4; nth++) frame();
  const begun = music.nodes.filter((each) => each.kind === 'gain').length;
  for (let nth = 0; nth < 400; nth++) frame();
  const gains = music.nodes.filter((each) => each.kind === 'gain').length;
  sound.stop();
  music.audio.currentTime += 1;
  assert.ok(
    steps.slice(4).every((step) => Math.abs(step - 0.125) < 1e-9),
    "the reel moved as far as the score's clock",
  );
  assert.equal(gains, begun, 'never begun again');
  music.audio.currentTime += 1;
});

test("a frame whose score's clock stood still (the page's clock steps by its callbacks) never dips the score", () => {
  const world = fakeAudio('world');
  const music = fakeAudio('music');
  const reel = reels.expanse;
  assert.ok(reel);
  const scene = { blackIn: BLACK_IN_S, rise: RISE_S, blackOut: BLACK_OUT_S };
  const plan = soundPlan(reel, timeReel(reel, typedSeconds, LAST_HOLD_S - LINE_GAP_S), scene);
  const sound = new ReelSound({
    soundOut: () => ({ audio: world.audio, out: world.out }) as never,
    musicOut: () => ({ audio: music.audio, out: music.out }) as never,
    duck: () => undefined,
    play: (() => null) as never,
    prefetch: () => undefined,
    release: () => undefined,
  });
  sound.begin(plan, INTO_S + BLACK_IN_S);
  sound.start();
  type Sent = { how: string; value: number; at: number }[];
  const level = () => music.nodes.find((each) => each.kind === 'gain')?.node;
  const targets = () =>
    ((level()?.gain as { sent: Sent } | undefined)?.sent ?? []).filter((each) => each.how === 'target');
  // A 144 Hz frame (1/144 s) while the score's clock moves only every other frame. Each frame's own level (set at
  // its moment) is read; the fall each frame also sets just ahead, in case the frames stop, is not that.
  const heard: number[] = [];
  for (let frame = 0; frame < 300; frame++) {
    const step = sound.step(1 / 144);
    sound.frame(step, true);
    const now = music.audio.currentTime;
    const own = targets()
      .filter((each) => each.at === now)
      .at(-1);
    if (frame > 100 && own) heard.push(own.value);
    const moved = frame % 2 === 1 ? 2 / 144 : 0;
    world.audio.currentTime += moved;
    music.audio.currentTime += moved;
  }
  sound.stop();
  music.audio.currentTime += 1;
  assert.ok(heard.length > 100, 'its level written as it plays');
  assert.ok(
    heard.every((value) => value > 0),
    'never sent toward silence while the reel plays',
  );
});
