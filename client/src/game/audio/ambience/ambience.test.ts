import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import vale from '../../../../../content/dungeon/breach-drowned-vale.json' with { type: 'json' };
import { audioPoint } from '../../../listener.ts';
import { SKY_NOW } from '../../../sky/skyDriver.ts';
import type { BreachPlan } from '../../breachPlan.ts';
import type { Landmass } from '../../landmass.ts';
import type { NodeInfo } from '../../worldData.ts';
import { Ambience } from './ambience.ts';
import { BREACH_HEARD } from './breachHeard.ts';
import { seeded } from './dsp.ts';
import { CROSSFADE_S } from './law.ts';
import { roomOf } from './graph.ts';
import { type Heard, MOST_THUNDERS, ScapePlayer, bedPlayOf } from './player.ts';

/** An audio parameter that keeps the last value it was set toward. */
const param = () => {
  const kept = { value: 0 };
  const set = (value: number) => {
    kept.value = value;
    return kept;
  };
  return Object.assign(kept, {
    setValueAtTime: set,
    setTargetAtTime: set,
    linearRampToValueAtTime: set,
    exponentialRampToValueAtTime: set,
    cancelScheduledValues: () => kept,
  });
};

/** A node of any kind: it connects, plays and stops, and has every parameter the ambience sets. It keeps what it was
 *  joined to, and whether it is joined still. */
const node = (made: { count: number; nodes: unknown[] }) => {
  made.count++;
  const fake = {
    joined: [] as unknown[],
    live: true,
    gain: param(),
    frequency: param(),
    playbackRate: param(),
    positionX: param(),
    positionY: param(),
    positionZ: param(),
    connect: (next: unknown) => (fake.joined.push(next), next),
    disconnect: () => {
      fake.live = false;
    },
    start: () => undefined,
    stop: () => undefined,
    addEventListener: () => undefined,
  };
  made.nodes.push(fake);
  return fake;
};
type FakeNode = ReturnType<typeof node>;

/** A context of fake nodes, its time moved by hand. */
function fakeAudio() {
  const made = { count: 0, nodes: [] as FakeNode[] };
  const audio = {
    currentTime: 0,
    sampleRate: 8000,
    listener: {
      positionX: param(),
      positionY: param(),
      positionZ: param(),
      forwardX: param(),
      forwardY: param(),
      forwardZ: param(),
      upX: param(),
      upY: param(),
      upZ: param(),
    },
    createGain: () => node(made),
    createBiquadFilter: () => node(made),
    createPanner: () => node(made),
    createChannelMerger: () => node(made),
    createConvolver: () => node(made),
    createBufferSource: () => node(made),
    createBuffer: (channels: number, length: number, sampleRate: number) => ({
      length,
      sampleRate,
      numberOfChannels: channels,
      copyToChannel: () => undefined,
    }),
  };
  return { audio: audio as unknown as BaseAudioContext, made, out: node(made) as unknown as AudioNode };
}

/** How many places sound: the nodes still joined to the ambience's own output, the node it joins to the page's. */
function placesSounding({ made, out }: ReturnType<typeof fakeAudio>): number {
  const outputs = made.nodes.filter((each) => each.joined.includes(out));
  return made.nodes.filter((each) => each.live && outputs.some((output) => each.joined.includes(output))).length;
}

const world = { continents: [{ id: 'continent-3', climate: 'woodland' }] };
const land = {
  heightAt: (x: number, y: number) => (y > 3000 ? -5 : 5),
  outline: [
    [-9000, -9000],
    [9000, -9000],
    [9000, 3000],
    [-9000, 3000],
  ],
  view: { rivers: [] },
  plan: null,
} as unknown as Landmass;
const patrol = { kind: 'patrol', continent: 'continent-3' } as NodeInfo;
const ear = { eye: [0, 0, 6.7] as const, yaw: 0 };

test('a place fades in over the crossfade, the next crossfades over it, and the last is let go once silent', () => {
  const fake = fakeAudio();
  let live = true;
  const ambience = new Ambience(world, () => (live ? fake : null), { random: seeded(9) });
  const step = (seconds: number, hear: () => void) => {
    for (let time = 0; time < seconds; time += 0.1) {
      hear();
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(1, () => ambience.onFoot(patrol, land, ear));
  assert.equal(placesSounding(fake), 1);
  step(CROSSFADE_S + 30, () => ambience.onFoot(patrol, land, ear));
  const voyage = { sailing: true, pace: 60, deck: true };
  step(CROSSFADE_S / 2, () => ambience.atSea(land, [0, 4000], ear, voyage, 0.1));
  assert.equal(placesSounding(fake), 2, 'the woods fade while the sea comes in');
  step(CROSSFADE_S + 0.5, () => ambience.atSea(land, [0, 4000], ear, voyage, 0.1));
  assert.equal(placesSounding(fake), 1, 'the woods let go once silent');
  step(CROSSFADE_S + 0.5, () => undefined);
  assert.equal(placesSounding(fake), 0, 'nothing heard behind a veil');
  step(1, () => ambience.onFoot(patrol, land, ear));
  live = false;
  step(0.2, () => ambience.onFoot(patrol, land, ear));
  assert.equal(placesSounding(fake), 0, 'silenced, it stops at once');
});

test('beds whose recordings have not come make no new nodes while they wait', (context) => {
  const fake = fakeAudio();
  // A page's own context, where recordings play, as Node has none.
  class PageAudio {}
  const kept = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  Object.defineProperty(globalThis, 'AudioContext', { value: PageAudio, configurable: true });
  context.after(() =>
    kept ? Object.defineProperty(globalThis, 'AudioContext', kept) : Reflect.deleteProperty(globalThis, 'AudioContext'),
  );
  Object.setPrototypeOf(fake.audio, PageAudio.prototype);
  // The beds alone: a call's recording not come is asked for again only every few seconds, and let go at once.
  context.mock.method(ScapePlayer.prototype as unknown as { voiceTurn: () => void }, 'voiceTurn', () => undefined);
  const ambience = new Ambience(world, () => fake, { random: seeded(5) });
  const step = (seconds: number) => {
    for (let time = 0; time < seconds; time += 0.1) {
      ambience.onFoot(patrol, land, ear);
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(CROSSFADE_S + 2);
  const waiting = fake.made.count;
  step(20);
  assert.equal(fake.made.count, waiting, 'twenty seconds with no recording made nothing more');
});

test('each strike thunders once, as its sound arrives; a strike past hearing never does', (context) => {
  const thundered = mock.method(ScapePlayer.prototype, 'thunder', () => undefined);
  context.after(() => {
    thundered.mock.restore();
    SKY_NOW.current = { ...SKY_NOW.current, strikes: [], worldS: 0 };
  });
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(3) });
  const strikes = [
    { x: 3430, y: 0, atS: 1000, toGround: true, power: 1 },
    { x: 30_000, y: 0, atS: 1000, toGround: true, power: 1 },
  ];
  for (let worldS = 1000; worldS < 1030; worldS += 0.1) {
    SKY_NOW.current = { ...SKY_NOW.current, strikes, worldS };
    ambience.onFoot(patrol, land, ear);
    ambience.frame(0.1);
    if (worldS < 1009.7) assert.equal(thundered.mock.callCount(), 0, `nothing heard yet at ${worldS}`);
  }
  assert.equal(thundered.mock.callCount(), 1);
  const [thunder] = thundered.mock.calls[0]?.arguments ?? [];
  assert.equal(thunder?.sound, 'thunder.roll');
});

test("the player's own steps are heard on its deck as they walk it, a step a stride, none in the air", (context) => {
  const stepped = mock.method(ScapePlayer.prototype, 'footstep', () => undefined);
  context.after(() => stepped.mock.restore());
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(4) });
  const walk = (from: number, metres: number, mode: string) => {
    for (let walked = 0; walked <= metres; walked += 0.5) {
      const voyage = { sailing: true, pace: 60, deck: true, feet: { x: from + walked, y: 2, mode } };
      ambience.atSea(land, [0, 4000], ear, voyage, 0.1);
      ambience.frame(0.1);
    }
  };
  walk(0, 10, 'ground');
  assert.equal(stepped.mock.callCount(), 4, 'ten metres are four strides');
  walk(10, 10, 'air');
  assert.equal(stepped.mock.callCount(), 4, 'none while in the air');
  walk(500, 0, 'ground');
  assert.equal(stepped.mock.callCount(), 4, 'set down elsewhere, not walked');
});

test('in a dungeon none of the open air is heard: the island fades out and no strike thunders underground', (context) => {
  const thundered = mock.method(ScapePlayer.prototype, 'thunder', () => undefined);
  context.after(() => {
    thundered.mock.restore();
    SKY_NOW.current = { ...SKY_NOW.current, strikes: [], worldS: 0 };
  });
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(6) });
  const step = (seconds: number, underground: boolean) => {
    for (let time = 0; time < seconds; time += 0.1) {
      ambience.onFoot(patrol, land, ear, [], underground);
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(1, false);
  assert.equal(placesSounding(fake), 1, 'the island heard on its land');
  SKY_NOW.current = {
    ...SKY_NOW.current,
    strikes: [{ x: 30, y: 0, atS: 1000, toGround: true, power: 1 }],
    worldS: 1000,
  };
  step(CROSSFADE_S + 30, true);
  assert.equal(placesSounding(fake), 0, 'nothing of the island underground');
  assert.equal(thundered.mock.callCount(), 0, 'a strike overhead is not heard');
});

test('a strike still on its way thunders though the strikes heard before it are let go', (context) => {
  const thundered = mock.method(ScapePlayer.prototype, 'thunder', () => undefined);
  context.after(() => {
    thundered.mock.restore();
    SKY_NOW.current = { ...SKY_NOW.current, strikes: [], worldS: 0 };
  });
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(5) });
  const far = Array.from({ length: 100 }, (unused, nth) => ({ x: 30_000, y: nth, atS: 0, toGround: true, power: 1 }));
  const coming = { x: 10_000, y: 0, atS: 1, toGround: false, power: 1 };
  for (let worldS = 1; worldS < 40; worldS += 0.1) {
    SKY_NOW.current = { ...SKY_NOW.current, strikes: worldS < 1.5 ? [...far, coming] : [coming], worldS };
    ambience.onFoot(patrol, land, ear);
    ambience.frame(0.1);
  }
  assert.equal(thundered.mock.callCount(), 1);
});

test("a storm's thunder never takes the calls' room, and its rolls are held to a few at once", (context) => {
  // Each thunder's recording sounds, and stays sounding through the test.
  const played = mock.method(
    ScapePlayer.prototype as unknown as { recorded: (...args: unknown[]) => boolean },
    'recorded',
    (...args: unknown[]) => {
      (args[6] as { count: number }).count++;
      return true;
    },
  );
  context.after(() => played.mock.restore());
  const fake = fakeAudio();
  const calls = { count: 0 };
  const player = new ScapePlayer(fake.audio, fake.out, 'sea', seeded(4), calls);
  const heard = { ear: [0, 0, 2], origin: [0, 0, 0] } as unknown as Parameters<ScapePlayer['thunder']>[1];
  const thunder = (sound: 'thunder.roll' | 'thunder.crack') => {
    const before = played.mock.callCount();
    player.thunder({ sound, arrivesS: 0, gain: 0.3, corner: 2000, pitch: 1, toward: [1, 0] }, heard, 0);
    return played.mock.callCount() > before;
  };
  const rolled = Array.from({ length: 20 }, () => thunder('thunder.roll'));
  assert.equal(rolled.filter(Boolean).length, MOST_THUNDERS, 'a few rolls at once, the rest let pass');
  assert.equal(calls.count, 0, 'the calls keep all their room');
  assert.ok(thunder('thunder.crack'), 'a near crack comes through all the same');
});

/** The ambiences each frame hears, by the players stepped, and what the last frame heard of a Breach's gate. */
function heardKeys(context: { after: (done: () => void) => void }) {
  const keys: string[][] = [[]];
  const last: { heard: Heard | null } = { heard: null };
  const stepped = mock.method(ScapePlayer.prototype, 'frame', function (this: ScapePlayer, ...args: unknown[]) {
    keys.at(-1)?.push(this.key);
    last.heard = args[1] as Heard;
  });
  context.after(() => stepped.mock.restore());
  return { keys, last };
}

test("in a dungeon its style's ambience is heard, driven by where the listener stands; with none, silence", (context) => {
  const { keys, last } = heardKeys(context);
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(5) });
  const ear = { eye: [10, 10, -16] as const, yaw: 0 };
  const step = (seconds: number, dungeon: { style: string; deep: number; dread: number; lit: number } | null) => {
    for (let time = 0; time < seconds; time += 0.1) {
      keys.push([]);
      ambience.onFoot(patrol, land, ear, [], true, dungeon);
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(CROSSFADE_S + 1, { style: 'mines', deep: 0.6, dread: 1, lit: 0 });
  assert.deepEqual(keys.at(-1), ['dungeon.mines']);
  const drives = last.heard?.drives;
  assert.deepEqual([drives?.deep, drives?.dread, drives?.lit, drives?.rain], [0.6, 1, 0, 0], 'its drives, no rain');
  assert.deepEqual(last.heard?.phases, { dawn: 0, day: 1, dusk: 0, night: 0 }, 'no hour is told');
  step(CROSSFADE_S + 1, { style: 'chalk', deep: 0.2, dread: 0, lit: 1 });
  assert.deepEqual(keys.at(-1), ['dungeon.caverns'], "a passage's chalk sounds as the caverns");
});

test("in a Breach's run the space under the ear is heard, kept between spaces, and no strike thunders", (context) => {
  const thundered = mock.method(ScapePlayer.prototype, 'thunder', () => undefined);
  context.after(() => {
    thundered.mock.restore();
    SKY_NOW.current = { ...SKY_NOW.current, strikes: [], worldS: 0 };
  });
  const { keys, last } = heardKeys(context);
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(3) });
  const plan = { spaces: vale.spaces } as unknown as BreachPlan;
  SKY_NOW.current = {
    ...SKY_NOW.current,
    strikes: [{ x: 30, y: 0, atS: 1000, toGround: true, power: 1 }],
    worldS: 1000,
  };
  const earAt = (x: number, y: number) => ({ eye: [x, y, 62] as const, yaw: 0 });
  const step = (seconds: number, eye: ReturnType<typeof earAt>) => {
    for (let time = 0; time < seconds; time += 0.1) {
      keys.push([]);
      BREACH_HEARD.current = { run: plan };
      ambience.onFoot(patrol, land, eye, [], true);
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(CROSSFADE_S + 1, earAt(0, 0));
  assert.deepEqual(keys.at(-1), ['breach.descent']);
  assert.equal(last.heard?.drives.rain, 0, 'no rain falls');
  assert.deepEqual(last.heard?.phases, { dawn: 0, day: 1, dusk: 0, night: 0 }, 'no hour is told');
  step(CROSSFADE_S / 2, earAt(0, -150));
  assert.deepEqual(keys.at(-1), ['breach.descent', 'breach.choir'], 'the Descent fades as the Choir comes in');
  step(CROSSFADE_S + 1, earAt(0, -150));
  assert.deepEqual(keys.at(-1), ['breach.choir']);
  step(1, earAt(5000, 5000));
  assert.deepEqual(keys.at(-1), ['breach.choir'], 'kept between spaces');
  assert.equal(thundered.mock.callCount(), 0);
  BREACH_HEARD.current = { run: plan };
  ambience.onFoot(patrol, land, earAt(0, -150), [], true);
  ambience.frame(0.1);
  assert.equal(BREACH_HEARD.current, null, 'what the view told is let go each frame');
});

test("by a Breach's gate its hollow is heard over the vale's own, and its Spire's hum by its company's fill", (context) => {
  const { keys, last } = heardKeys(context);
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(2) });
  const gate = { gate: [40, 0, 5] as const, spire: [40, 0, 14] as const, hum: 0.5 };
  const step = (seconds: number, eye: readonly [number, number, number]) => {
    for (let time = 0; time < seconds; time += 0.1) {
      keys.push([]);
      BREACH_HEARD.current = gate;
      ambience.onFoot(patrol, land, { eye, yaw: 0 });
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(1, [0, 0, 6]);
  assert.deepEqual(keys.at(-1), ['woodland', 'breach.gate']);
  assert.equal(placesSounding(fake), 2);
  assert.equal(last.heard?.drives.fill, 0.5);
  assert.deepEqual(last.heard?.gate, { at: gate.gate, spire: gate.spire });
  step(CROSSFADE_S + 1, [200, 0, 6]);
  assert.deepEqual(keys.at(-1), ['woodland'], 'out of its reach, the vale alone');
});

test("a room's response is built once for its room and sample rate, not again at each doorway", () => {
  const fake = fakeAudio();
  let drawn = 0;
  const random = () => (drawn++, 0.5);
  const room = { seconds: 0.2, corner: 2000, echoes: [0.05], send: 0.1 };
  roomOf(fake.audio, room, random, fake.out);
  const first = drawn;
  roomOf(fake.audio, room, random, fake.out);
  assert.ok(first > 0);
  assert.equal(drawn, first, 'the second built from the first');
  roomOf({ ...fake.audio, sampleRate: 16000 } as BaseAudioContext, room, random, fake.out);
  assert.ok(drawn > first, 'another sample rate is another response');
});

test('a bed recording shorter than two fades loops whole; a longer one fades into its next play', () => {
  assert.deepEqual(bedPlayOf(5, 1, 10), { loop: true, from: 0, endsAt: Infinity });
  assert.deepEqual(bedPlayOf(5, 0.5, 10), { loop: false, from: 0, endsAt: 20 }, 'played slower, it lasts ten seconds');
  assert.deepEqual(bedPlayOf(30, 1, 10), { loop: false, from: 0, endsAt: 40 });
});

test("a bed's play is a stretch from a point drawn anew, so a short rain is never heard coming round again", () => {
  assert.deepEqual(bedPlayOf(38, 1, 10, 0.5, 20), { loop: false, from: 9, endsAt: 30 }, 'halfway along the 18 s left');
  assert.deepEqual(
    bedPlayOf(38, 1, 10, 1, 20),
    { loop: false, from: 18, endsAt: 30 },
    'it ends where the recording does',
  );
  assert.deepEqual(
    bedPlayOf(38, 0.5, 10, 0.5, 20),
    { loop: false, from: 14, endsAt: 30 },
    'played slower, by its time',
  );
  assert.deepEqual(
    bedPlayOf(38, 1, 10, 0.5, 60),
    { loop: false, from: 15, endsAt: 33 },
    'its stretch hearing it whole, begun halfway along all but its two fades, played to its end, never past it',
  );
  assert.deepEqual(bedPlayOf(38, 1, 10, 0, 60), { loop: false, from: 0, endsAt: 48 }, 'or from its start');
  assert.equal(bedPlayOf(38, 1, 10, 0.5, 2).endsAt, 18, 'never shorter than two fades');
});

test('silenced, it still stands the listener where the player is heard from, for the world sounds placed round it', () => {
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => null, { random: seeded(8), audio: () => fake.audio });
  ambience.atSea(land, [9000, 4000], ear, { sailing: true, pace: 60, deck: true }, 0.1);
  ambience.frame(0.1);
  const { listener } = fake.audio as unknown as { listener: Record<string, { value: number }> };
  const placed = (point: readonly [number, number, number]) => audioPoint(fake.audio, point);
  assert.deepEqual(
    [listener.positionX?.value, listener.positionY?.value, listener.positionZ?.value],
    placed([9000, 4000, 3]),
    'on its deck, at sea',
  );
  assert.deepEqual(placed([9000, 4000, 0]), [0, 0, 0], 'its ship the frame the world sounds are placed in');
  assert.equal(placesSounding(fake), 0, 'itself silent');
});

test('on a deck the player boarded it hears from their head on that deck, its ship the frame', () => {
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => null, { random: seeded(8), audio: () => fake.audio });
  const voyage = { sailing: false, pace: 0, deck: true, head: [9004, 4002, 4.6] as const };
  ambience.atSea(land, [9000, 4000], { eye: [9004, 4002, 4.6], yaw: Math.PI / 2 }, voyage, 0.1);
  ambience.frame(0.1);
  const { listener } = fake.audio as unknown as { listener: Record<string, { value: number }> };
  assert.deepEqual(
    [listener.positionX?.value, listener.positionY?.value, listener.positionZ?.value],
    [4, 4.6, 2],
    'at their head, counted from the ship they boarded',
  );
  assert.deepEqual(
    [listener.forwardX?.value, listener.forwardZ?.value].map((value) => Math.round((value ?? 0) * 1e6) / 1e6 + 0),
    [1, 0],
    'facing as they look there',
  );
});

test("a Breach's gate's hollow is let go with everything when the ambience may not sound", (context) => {
  heardKeys(context);
  const fake = fakeAudio();
  let live = true;
  const ambience = new Ambience(world, () => (live ? fake : null), { random: seeded(8) });
  const gate = { gate: [40, 0, 5] as const, spire: [40, 0, 14] as const, hum: 0 };
  const step = () => {
    BREACH_HEARD.current = gate;
    ambience.onFoot(patrol, land, { eye: [0, 0, 6], yaw: 0 });
    ambience.frame(0.1);
  };
  step();
  assert.equal(placesSounding(fake), 2, 'the vale and the hollow');
  live = false;
  step();
  assert.equal(placesSounding(fake), 0, 'both let go');
});

test("in a mission's dig the next post's picks are heard from its room, and the pit's hum stands at the pit", (context) => {
  // What each place last heard, its frame still played, so its voices call.
  const last: { heard: Heard | null } = { heard: null };
  const frame = ScapePlayer.prototype.frame;
  const stepped = mock.method(
    ScapePlayer.prototype,
    'frame',
    function (this: ScapePlayer, ...args: Parameters<typeof frame>) {
      last.heard = args[1];
      frame.apply(this, args);
    },
  );
  context.after(() => stepped.mock.restore());
  const calls: { cue: string; at: readonly number[] }[] = [];
  // Each call of a voice as the player lets it sound: its recording, and where (a private method, so reached by name).
  const player = ScapePlayer.prototype as unknown as Record<'recorded', (cue: string, at: readonly number[]) => void>;
  const recorded = mock.method(player, 'recorded', (cue: string, where: readonly number[]) => {
    calls.push({ cue, at: where });
  });
  context.after(() => recorded.mock.restore());
  const fake = fakeAudio();
  const ambience = new Ambience(world, () => fake, { random: seeded(9) });
  const post = [60, 40, 1.2] as const;
  const pit = [90, 12, -7.7] as const;
  const dig = { style: 'caverns', deep: 0.2, dread: 0, lit: 1, mouth: 0.8, picks: 1, hum: 0, tithe: 1 };
  const step = (
    seconds: number,
    heard: typeof dig & { dig: { pit: typeof pit | null; picks: typeof post | null } },
  ) => {
    for (let time = 0; time < seconds; time += 0.1) {
      ambience.onFoot(patrol, land, { eye: [40, 40, 1.7], yaw: 0 }, [], true, heard);
      ambience.frame(0.1);
      (fake.audio as { currentTime: number }).currentTime += 0.1;
    }
  };
  step(90, { ...dig, dig: { pit, picks: post } });
  const drives = last.heard?.drives;
  assert.deepEqual([drives?.mouth, drives?.picks, drives?.hum, drives?.tithe], [0.8, 1, 0, 1]);
  assert.deepEqual(last.heard?.dig, { pit, picks: post });
  const picks = calls.filter((call) => call.cue === 'amb.social.anvil');
  assert.ok(picks.length >= 3, `the picks ring out: ${picks.length}`);
  for (const call of picks) assert.ok(Math.hypot(call.at[0]! - post[0], call.at[1]! - post[1]) <= 3, 'at the post');
  // A fight begun: the picks stop; the hum drives its layers only near the pit.
  calls.length = 0;
  step(60, { ...dig, picks: 0, dig: { pit, picks: post } });
  assert.equal(calls.filter((call) => call.cue === 'amb.social.anvil').length, 0, 'no pick while the fight is on');
  // By the pit: its hum drives its layers, standing at the pit; fallen, it stands nowhere.
  step(1, { ...dig, picks: 0, hum: 0.9, dig: { pit, picks: null } });
  assert.deepEqual([last.heard?.drives.hum, last.heard?.dig?.pit], [0.9, pit]);
  step(1, { ...dig, picks: 0, hum: 0, dig: { pit: null, picks: null } });
  assert.deepEqual([last.heard?.drives.hum, last.heard?.dig?.pit], [0, null]);
});

test('a roll coming while another still rolls begins seconds into its recording, so the two never phase; one alone is whole', (context) => {
  const froms: ((seconds: number) => number)[] = [];
  const played = mock.method(
    ScapePlayer.prototype as unknown as { recorded: (...args: unknown[]) => boolean },
    'recorded',
    (...args: unknown[]) => {
      (args[6] as { count: number }).count++;
      froms.push(args[7] as (seconds: number) => number);
      return true;
    },
  );
  context.after(() => played.mock.restore());
  const fake = fakeAudio();
  const player = new ScapePlayer(fake.audio, fake.out, 'sea', seeded(4), { count: 0 });
  const heard = { ear: [0, 0, 2], origin: [0, 0, 0] } as unknown as Parameters<ScapePlayer['thunder']>[1];
  const roll = {
    sound: 'thunder.roll' as const,
    arrivesS: 0,
    gain: 0.3,
    corner: 2000,
    pitch: 1,
    toward: [1, 0] as const,
  };
  player.thunder(roll, heard, 0);
  player.thunder(roll, heard, 0);
  const [alone, over] = froms.map((from) => from(20));
  assert.equal(alone, 0, 'the first heard whole');
  assert.ok(over !== undefined && over >= 1 && over <= 5, `the next begun ${over} s in`);
});
