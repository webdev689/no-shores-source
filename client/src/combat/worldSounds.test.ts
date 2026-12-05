import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FightEvent, SeenPlayer } from '../network/messages.ts';
import { plainDress } from '../player/dressing.ts';
import type { FighterView, Statuses } from '../rules/fighters.ts';
import { EVENT } from './cues.ts';
import { spellCues, voiceCue } from './worldCues.ts';
import { SPELLS } from '../network/artMessages.ts';
import { recorded } from '../soundSamples.ts';
import type { KeptFoe } from './fighting.ts';
import { SpellEffects } from './spellEffects.ts';
import {
  HEARD_MOST_S,
  type HeardFight,
  type WorldFrame,
  WorldSounds,
  heardAs,
  landingCues,
  voiceToDrop,
} from './worldSounds.ts';
import { audioPoint, listen } from '../listener.ts';

const SWORD = 2;
const STATUSES_NONE: Statuses = {
  crit: 0,
  expose: 0,
  charge: 0,
  haste: 0,
  linked: 0,
  veiled: 0,
  tempest: 0,
  lashes: 0,
  chargeImmune: 0,
};
const PLAYER = 1;
const FOE = 7;

const view = (over: Partial<FighterView> = {}): FighterView => ({
  x: 0,
  y: 0,
  z: 0,
  facing: 0,
  mode: 'ground',
  aim: 0,
  side: 'players',
  arms: SWORD,
  health: 100,
  healthMax: 100,
  grace: 100,
  graceMax: 100,
  target: null,
  action: { kind: 'idle' },
  ...over,
});

const foeAt = (x: number, over: Partial<KeptFoe> = {}): KeptFoe => ({
  id: FOE,
  kind: 0,
  type: 1,
  rank: 1,
  faction: 1,
  phase: 0,
  alert: 0,
  level: 0,
  shield: null,
  view: view({ x, side: 'foes', arms: 0 }),
  before: null,
  ticks: 1,
  ...over,
});

/** A page's frame with the player at the origin and one foe `x` metres east. */
function frameOf(over: { own?: FighterView; foe?: KeptFoe; events?: FightEvent[]; quiet?: boolean } = {}): WorldFrame {
  const fight: HeardFight = {
    player: PLAYER,
    own: over.own ?? view(),
    others: new Map(),
    foes: new Map([[FOE, over.foe ?? foeAt(5)]]),
    spells: new SpellEffects(),
    shots: [],
    castSent: null,
    standing: { kind: 'inside' },
  };
  return {
    seconds: 1 / 60,
    quiet: over.quiet ?? false,
    fight,
    events: over.events ?? [],
    shots: { fired: [], struck: [] },
    eye: [0, 3, 2],
    yaw: 0,
    walker: { feet: [0, 0, 0], walked: 0, drawn: true, mounted: false, look: 0, pulled: false },
    others: new Map(),
    foes: new Map(),
    ground: { blocks: [] },
    landed: [],
    boxesTaken: null,
  };
}

/** A page's sound faked: every panner and the listener keep where they were set, and every cue played is listed. */
function fakeSound() {
  const param = () => ({ value: 0 });
  const place = () => ({ positionX: param(), positionY: param(), positionZ: param() });
  const listener = { ...place(), forwardX: param(), forwardY: param(), forwardZ: param(), ...place() };
  Object.assign(listener, { upX: param(), upY: param(), upZ: param() });
  const faded: { at: number; to: number }[] = [];
  const audio = {
    listener,
    currentTime: 10,
    createPanner: () => ({ ...place(), connect: () => undefined, disconnect: () => undefined }),
    createGain: () => {
      const gain = {
        to: null as unknown,
        gain: {
          setValueAtTime: (to: number, when: number) => void faded.push({ at: when, to }),
          linearRampToValueAtTime: (to: number, when: number) => void faded.push({ at: when, to }),
          setTargetAtTime: (to: number, when: number) => void faded.push({ at: when, to }),
        },
        connect: (to: unknown) => void (gain.to = to),
        disconnect: () => undefined,
      };
      return gain;
    },
  } as unknown as AudioContext;
  const played: {
    id: string;
    rate: number;
    at: readonly number[];
    until: number | null;
    near?: number;
    level?: number;
  }[] = [];
  const stopped: string[] = [];
  const play = (_audio: AudioContext, out: AudioNode, id: string, rate: number) => {
    const panner = ((out as unknown as { to?: unknown }).to ?? out) as ReturnType<typeof place> & {
      refDistance?: number;
    };
    const level = (out as unknown as { gain?: { value?: number } }).gain?.value ?? 1;
    const placed = [panner.positionX.value, panner.positionY.value, panner.positionZ.value];
    const one = { id, rate, at: placed, until: null, near: panner.refDistance, level };
    played.push(one);
    const source = {
      stop: (when?: number) => (when === undefined ? stopped.push(id) : void (one.until = when as never)),
      addEventListener: () => undefined,
    };
    return source as unknown as AudioBufferSourceNode;
  };
  return { output: { audio, out: {} as AudioNode }, play, played, stopped, listener, faded };
}

/** The voices given way to nearer ones: each faded and stopped a few hundredths of a second on, never cut. */
const gaveWay = (played: readonly { id: string; until: number | null }[]) =>
  played.filter((one) => one.until !== null && one.until > 10 && one.until < 10.1);

const hit = (over: Partial<FightEvent> = {}): FightEvent => ({
  tick: 1n,
  kind: EVENT.hit,
  how: 1,
  striker: PLAYER,
  defender: FOE,
  amount: 10,
  stroke: 1,
  ...over,
});

test("the player's sword cuts a foe where the foe stands, the listener at the eye facing its yaw", () => {
  const { output, play, played, listener } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  sounds.frame(frameOf({ events: [hit()] }));
  assert.deepEqual(
    played.map(({ id, at }) => [id, at]),
    [
      ['hit.blade', [5, 0, 0]],
      ['foe.tithe.hurt', [5, 0, 0]],
    ],
    "east, up and south are the listener's x, y and z; the Grey Tithe's foe cries out",
  );
  const rate = played[0]?.rate ?? 0;
  assert.ok(rate !== 1 && Math.abs(rate - 1) <= 0.06 + 1e-9, 'a blow strays a little in pitch');
  assert.deepEqual([listener.positionX.value, listener.positionY.value, listener.positionZ.value], [0, 2, 3]);
  assert.deepEqual([listener.forwardX.value, listener.forwardZ.value], [0, -1], 'yaw 0 looks north');
});

test("at sea the ambience counts the listener's frame from the player's ship: a blow is placed in that frame, by the ear", () => {
  const { output, play, played, listener } = fakeSound();
  const ship = [-500, 700] as const;
  // The ambience hears the sea round the player's ship each frame, the eye as its ear, before and after the fight's
  // sounds.
  listen(output.audio, [0, 3, 2], 0, ship);
  const sounds = new WorldSounds(() => output, play);
  sounds.frame(frameOf({ events: [hit()] }));
  listen(output.audio, [0, 3, 2], 0, ship);
  assert.deepEqual(
    played.map((sound) => sound.at),
    [
      [505, 0, -700],
      [505, 0, -700],
    ],
  );
  assert.deepEqual([listener.positionX.value, listener.positionY.value, listener.positionZ.value], [500, 2, -697]);
});

test("on a boarded ship's deck a blow and the ear are placed where its ship lies, as near each other as on its deck", () => {
  const { output, play, played, listener } = fakeSound();
  // Its deck lies at 52 km east, 15 km south, its bow turned east: its east is the world's south.
  const toWorld = ([x, y, z]: readonly [number, number, number]) => [52_000 - y, 15_000 + x, z + 0.2] as const;
  const laid = { heading: Math.PI / 2, toWorld };
  // The ambience hears the sea round the player, on the deck they boarded.
  listen(output.audio, [52_000, 15_000, 3], 0, [52_000, 15_000]);
  const sounds = new WorldSounds(() => output, play);
  sounds.frame({ ...frameOf({ events: [hit()] }), laid });
  const blow = audioPoint(output.audio, toWorld([5, 0, 0]));
  assert.deepEqual(played[0]?.at, blow, 'the foe 5 m off on its deck, in the world');
  const ear = [listener.positionX.value, listener.positionY.value, listener.positionZ.value] as const;
  assert.deepEqual(ear, audioPoint(output.audio, toWorld([0, 3, 2])));
  const apart = Math.hypot(blow[0] - ear[0], blow[1] - ear[1], blow[2] - ear[2]);
  assert.ok(Math.abs(apart - Math.hypot(5, -3, -2)) < 1e-9, `heard ${apart} m off, as on its deck`);
  assert.deepEqual(
    [listener.forwardX.value, listener.forwardZ.value].map((value) => Math.round(value * 1e9) / 1e9 + 0),
    [1, 0],
    "facing as the eye on its deck, turned by its ship's heading",
  );
});

test("a swing's whoosh as its rush meets the blow, once; nothing for what a figure first seen was already doing", () => {
  const { output, play, played } = fakeSound();
  // The whoosh's rush comes 2 ticks into it: a blow landing on tick 8 is heard from tick 6.
  const sounds = new WorldSounds(
    () => output,
    play,
    () => 2 / 60,
  );
  const attack = (elapsed: number) =>
    view({ action: { kind: 'attack', stroke: 1, elapsed, strike: 8, end: 16, swing: 'plain', leftHand: false } });
  sounds.frame(frameOf({ own: attack(7) }));
  sounds.frame(frameOf({ own: view() }));
  sounds.frame(frameOf({ own: attack(0) }));
  sounds.frame(frameOf({ own: attack(5) }));
  assert.deepEqual(played, [], 'not while it is raised');
  sounds.frame(frameOf({ own: attack(6) }));
  sounds.frame(frameOf({ own: attack(7) }));
  assert.deepEqual(
    played.map(({ id }) => id),
    ['swing.light'],
  );
});

test('a menu holds the world quiet, and what happened meanwhile is not heard after', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  sounds.frame(frameOf({ quiet: true }));
  sounds.frame(frameOf({ quiet: true, events: [hit()], foe: foeAt(5, { alert: 2 }) }));
  sounds.frame(frameOf({ foe: foeAt(5, { alert: 2 }) }));
  assert.deepEqual(played, []);
  sounds.frame(frameOf({ foe: foeAt(5, { alert: 0 }) }));
  sounds.frame(frameOf({ foe: foeAt(5, { alert: 2 }) }));
  assert.deepEqual(
    played.map(({ id }) => id),
    [voiceCue('tithe', 'alert', recorded)],
  );
});

test("one fighting on the players' side turning alert is no foe noticing them", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const ally = (alert: number) => foeAt(5, { alert, view: view({ x: 5, side: 'players' }) });
  sounds.frame(frameOf({ foe: ally(0) }));
  sounds.frame(frameOf({ foe: ally(2) }));
  assert.deepEqual(played, []);
});

test('nothing sounds before the page has sound, nor farther off than 40 m', () => {
  const { output, play, played } = fakeSound();
  new WorldSounds(() => null, play).frame(frameOf({ events: [hit()] }));
  new WorldSounds(() => output, play).frame(frameOf({ foe: foeAt(45), events: [hit()] }));
  assert.deepEqual(played, []);
});

test('an unpicked cue plays nothing and takes no voice', () => {
  const { output } = fakeSound();
  let asked = 0;
  const sounds = new WorldSounds(
    () => output,
    () => ((asked += 1), null),
  );
  sounds.frame(frameOf({ events: [hit()] }));
  assert.equal(asked, 2, 'the blow and the foe’s hurt, each asked once');
});

test('at most sixteen sounds at once: the farthest gives way to a nearer one, a farther one is not heard', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const landed = Array.from({ length: 20 }, (unused, index) => ({ at: [20 - index, 3, 2] as const, rarity: null }));
  sounds.frame({ ...frameOf(), landed });
  assert.equal(played.length, 20);
  assert.equal(gaveWay(played).length, 4, 'the four farthest faded out for nearer ones, never cut');
  sounds.frame({ ...frameOf(), landed: [{ at: [30, 3, 2], rarity: null }] });
  assert.equal(played.length, 20, 'a farther one waits for none');
  assert.equal(voiceToDrop([1, 9, 4], 5, 3), 1);
  assert.equal(voiceToDrop([1, 9, 4], 10, 3), 'new');
  assert.equal(voiceToDrop([1, 9], 10, 3), null);
});

test("a cue heard where something else happened plays at its own pitch where it has one, a Breach's bell's note", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const bell = { cue: 'element.cosmic', at: [1, 3, 2] as const, rate: 1.5 };
  sounds.frame({ ...frameOf(), heard: [bell, { cue: 'story.crash', at: [1, 3, 2] }] });
  assert.deepEqual(
    played.map((one) => [one.id, one.rate]),
    [
      ['element.cosmic', 1.5],
      ['story.crash', 1],
    ],
  );
});

test("a cue heard where something else happened holds its voice a few seconds at most, fading out; a fight's plays out", () => {
  const { output, play, played, faded } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  sounds.frame({ ...frameOf({ events: [hit()] }), heard: [{ cue: 'story.crash', at: [1, 3, 2] }] });
  const heard = played.find((one) => one.id === 'story.crash');
  assert.equal(heard?.until, 10 + HEARD_MOST_S, 'stopped once its most is up');
  assert.deepEqual(faded, [
    { at: 10 + HEARD_MOST_S - 0.5, to: 1 },
    { at: 10 + HEARD_MOST_S, to: 0 },
  ]);
  assert.ok(
    played.some((one) => one.id !== 'story.crash' && one.until === null),
    "the blow's own is not cut",
  );
});

test("a cue heard whole (a Breach's toll, its far bells) plays out and carries farther than the others", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const far = [100, 3, 2] as const;
  sounds.frame({
    ...frameOf(),
    heard: [
      { cue: 'breach.toll', at: far, whole: true },
      { cue: 'story.crash', at: far },
    ],
  });
  assert.deepEqual(
    played.map((one) => [one.id, one.until]),
    [['breach.toll', null]],
    'the toll whole, the other crash too far',
  );
});

test("a drop lands in its rarity's weight: a light chime for a Normal or a Magic, a heavy one for the finest", () => {
  const weights = [null, 0, 1, 2, 3, 4].map(landingCues);
  for (const cues of weights) {
    assert.equal(cues[0], 'drop.land', 'each thuds down');
    for (const cue of cues) assert.ok(recorded(cue), `${cue} is one of the game's own recordings`);
  }
  assert.deepEqual(landingCues(null), ['drop.land'], 'ammunition only thuds');
  assert.deepEqual(landingCues(0), landingCues(1), 'a Normal and a Magic chime alike');
  assert.deepEqual(landingCues(3), landingCues(4), 'a Legendary and an Atheric alike');
  const chimes = new Set([0, 2, 3].map((rarity) => landingCues(rarity)[1]));
  assert.equal(chimes.size, 3, 'light, middling and heavy, each its own');
  const { output, play, played } = fakeSound();
  new WorldSounds(() => output, play).frame({ ...frameOf(), landed: [{ at: [1, 3, 2], rarity: 3 }] });
  assert.deepEqual(
    played.map((one) => one.id),
    landingCues(3),
  );
});

test("the ammo pickup plays at the feet as the room's count of boxes taken rises, never as it first comes", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  for (const boxesTaken of [null, 2, 2, 3, 3, 0, null]) sounds.frame({ ...frameOf(), boxesTaken });
  assert.deepEqual(
    played.map(({ id, at }) => [id, at]),
    [['ammo.refill', [0, 0, 0]]],
    'once, for the third box: not for the two already taken, a rejoin counting afresh or the gear going',
  );
});

test("the player's own fell is heard once at their feet, a crack and a low blow; a stagger by a parry is not", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const felled = view({ grace: 0, action: { kind: 'staggered', left: 60, cause: 'felled' } });
  const parried = view({ action: { kind: 'staggered', left: 20, cause: 'parried' } });
  for (const own of [view(), parried, view(), felled, felled, view()]) sounds.frame(frameOf({ own }));
  assert.deepEqual(
    played.map(({ id, at }) => [id, at]),
    [
      ['guard.break', [0, 0, 0]],
      ['story.thud', [0, 0, 0]],
    ],
  );
  played.length = 0;
  const broken = { ...hit({ striker: FOE, defender: PLAYER, amount: 0 }), kind: EVENT.guardBroken };
  const fresh = new WorldSounds(() => output, play);
  fresh.frame(frameOf());
  fresh.frame(frameOf({ own: felled, events: [broken] }));
  assert.deepEqual(
    played.map(({ id }) => id),
    ['guard.break', 'story.thud'],
    'felled through the guard: its break is the one crack heard',
  );
});

test('a cue heard whole ranks as near among sixteen voices: a far bell is heard over nearer swings, and stays', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const near = Array.from({ length: 16 }, (unused, index) => ({ at: [index + 1, 3, 2] as const, rarity: null }));
  sounds.frame({ ...frameOf(), landed: near });
  sounds.frame({ ...frameOf(), heard: [{ cue: 'breach.bell.wake', at: [60, 3, 2], whole: true }] });
  assert.ok(
    played.some((one) => one.id === 'breach.bell.wake'),
    'the far bell is heard',
  );
  assert.deepEqual(
    gaveWay(played).map((one) => one.id),
    ['drop.land'],
    'the farthest landing gave way',
  );
  sounds.frame({ ...frameOf(), landed: [{ at: [0.5, 3, 2], rarity: null }] });
  assert.deepEqual(
    gaveWay(played).map((one) => one.id),
    ['drop.land', 'drop.land'],
    "a nearer one takes a landing's place, not the bell's",
  );
});

test("another rider's boost is heard as it begins, from their body as the room last stepped it", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const dress = plainDress('human', 0.5);
  const rider = { id: 5, x: 2, y: 3, z: 0, facing: 0, dress, anim: 'horsewalk', frame: null, spin: false };
  const body = {
    x: 2,
    y: 3,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 0,
    mode: 'ground',
  } as const;
  const seen = (boosting: number): SeenPlayer => ({
    player: 5,
    acknowledged: 0,
    body: { ...body, grounded: 1, over: null, lip: 0, moving: false, boosting },
    fighter: null,
    standing: { kind: 'inside' },
    anim: 'horsewalk',
    frame: 0,
    facing: 0,
  });
  const riding = (boosting: number): WorldFrame => {
    const frame = frameOf();
    return {
      ...frame,
      fight: { ...frame.fight, others: new Map([[5, seen(boosting)]]) },
      others: new Map([[5, rider]]),
    };
  };
  for (const boosting of [0, 0, 4, 3.9]) sounds.frame(riding(boosting));
  assert.equal(played.filter((one) => one.id === 'horse.boost').length, 1);
});

test("the player's own hit foreseen is heard as it lands, and the room's word on it is not heard again", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  sounds.frame({ ...frameOf({ events: [] }), foreseen: [hit()] });
  assert.deepEqual(
    played.map(({ id }) => id),
    ['hit.blade'],
    'as it lands',
  );
  sounds.frame(frameOf({ events: [hit({ felt: true })] }));
  assert.deepEqual(
    played.map(({ id }) => id),
    ['hit.blade', 'foe.tithe.hurt'],
    "the room's word brings the foe's cry alone, which knows whether the blow killed it",
  );
});

test("a foe's faction voices its swing and its hurt, and a blow that kills it is heard as its death alone", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const heard = () => played.map(({ id }) => id).filter((id) => id.startsWith('foe.'));
  sounds.frame(frameOf({ foe: foeAt(5, { faction: 1 }) }));
  sounds.frame(frameOf({ foe: foeAt(5, { faction: 1 }), events: [hit()] }));
  assert.deepEqual(heard(), ['foe.tithe.hurt']);
  played.length = 0;
  sounds.frame(frameOf({ foe: foeAt(5, { faction: 3 }), events: [hit(), hit({ kind: EVENT.killed })] }));
  assert.deepEqual(heard(), ['foe.lattice.death'], 'no hurt beside it');
});

test('one foe cries out at most once in two seconds, however often it is struck', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const voices = () => played.map(({ id }) => id).filter((id) => id.startsWith('foe.'));
  sounds.frame(frameOf());
  for (let frame = 0; frame < 60; frame++) sounds.frame(frameOf({ events: [hit()] }));
  assert.deepEqual(voices(), ['foe.tithe.hurt'], 'struck every frame for a second: one cry');
  for (let frame = 0; frame < 70; frame++) sounds.frame(frameOf());
  sounds.frame(frameOf({ events: [hit()] }));
  assert.deepEqual(voices(), ['foe.tithe.hurt', 'foe.tithe.hurt'], 'and another past two seconds');
});

test('at most two foe voices begin at once, the dying first', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const fight = frameOf();
  const ids = [FOE, FOE + 1, FOE + 2, FOE + 3];
  for (const id of ids) fight.fight.foes.set(id, foeAt(5, { id }));
  sounds.frame(fight);
  const struck = ids.map((defender) => hit({ defender }));
  sounds.frame({ ...fight, events: [...struck, hit({ kind: EVENT.killed, defender: FOE + 3 })] });
  assert.deepEqual(
    played
      .map(({ id }) => id)
      .filter((id) => id.startsWith('foe.'))
      .sort(),
    ['foe.tithe.death', 'foe.tithe.hurt'],
    'the death, though last of five, and one hurt',
  );
  assert.equal(played.filter(({ id }) => id === 'hit.blade').length, 4, 'every blow still heard');
});

/** A frame with foes `ids` about the player, each five metres east, of `faction`. */
function foesFrame(ids: readonly number[], faction = 1): WorldFrame {
  const fight = frameOf();
  for (const id of ids) fight.fight.foes.set(id, foeAt(5, { id, faction }));
  return fight;
}
const foeVoices = (played: readonly { readonly id: string }[]) =>
  played.map(({ id }) => id).filter((id) => id.startsWith('foe.'));

test("a raid's alarm is no foe's voice: heard however many foes cried out just before", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const fight = foesFrame([FOE, FOE + 1]);
  sounds.frame(fight);
  sounds.frame({ ...fight, events: [hit(), hit({ defender: FOE + 1 })] });
  sounds.frame({ ...fight, heard: [{ cue: 'foe.alert', at: [5, 0, 0] }] });
  assert.deepEqual(foeVoices(played), ['foe.tithe.hurt', 'foe.tithe.hurt', 'foe.alert']);
});

test('a foe voice that never sounds, unrecorded or too far, takes no place among the two', () => {
  const { output, play, played } = fakeSound();
  const unrecorded = (audio: AudioContext, out: AudioNode, id: string, rate: number) =>
    id === 'foe.lattice.hurt' ? null : play(audio, out, id, rate);
  const sounds = new WorldSounds(() => output, unrecorded);
  const fight = foesFrame([FOE + 1, FOE + 2], 3);
  fight.fight.foes.set(FOE, foeAt(5));
  sounds.frame(fight);
  sounds.frame({ ...fight, events: [hit({ defender: FOE + 1 }), hit({ defender: FOE + 2 }), hit()] });
  assert.deepEqual(foeVoices(played), ['foe.tithe.hurt'], "the Lattice's silent hurts keep back none");
});

test("a foe's alert keeps back none of its cries: struck a second after it spots the player, it cries out", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const spotting = { foe: foeAt(5, { alert: 2 }) };
  sounds.frame(frameOf());
  for (let frame = 0; frame <= 60; frame++) sounds.frame(frameOf(spotting));
  sounds.frame(frameOf({ ...spotting, events: [hit()] }));
  const voices = foeVoices(played);
  assert.deepEqual([voices.length, voices.at(-1)], [2, 'foe.tithe.hurt'], voices.join());
});

test('a death is never kept back: a foe killed just after two others cried out is heard dying', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const fight = foesFrame([FOE, FOE + 1, FOE + 2]);
  sounds.frame(fight);
  sounds.frame({ ...fight, events: [hit(), hit({ defender: FOE + 1 })] });
  for (let frame = 0; frame < 18; frame++) sounds.frame(fight);
  sounds.frame({ ...fight, events: [hit({ kind: EVENT.killed, defender: FOE + 2 })] });
  assert.deepEqual(foeVoices(played), ['foe.tithe.hurt', 'foe.tithe.hurt', 'foe.tithe.death']);
});

/** How loud a cue is heard `distance` metres off, a share of its recording, as an inverse panner hears it. */
function heardAt(cue: string, distance: number, heard = false): number {
  const { near, level } = heardAs(cue, heard);
  return (level * near) / Math.max(near, distance);
}

test('heard from the head, steps sound as the third-person camera heard them and blows half again as loud', () => {
  // The camera stood 2 m behind and 0.5 m over a head 1.7 m up, and heard every cue whole within 2 m.
  const camera = (ahead: number, up: number) => 2 / Math.max(2, Math.hypot(ahead + 2, 2.2 - up));
  const head = (ahead: number, up: number) => Math.hypot(ahead, 1.7 - up);
  for (const [cue, ahead] of [
    ['step.stone', 0],
    ['step.wood', 6],
    ['horse.trot.ground', 0.5],
  ] as const) {
    const ratio = heardAt(cue, head(ahead, 0)) / camera(ahead, 0);
    assert.ok(Math.abs(20 * Math.log10(ratio)) < 1.5, `${cue} ${ahead} m ahead as it was, within 1.5 dB: ${ratio}`);
  }
  assert.ok(heardAt('hit.blade', head(3, 1.2)) / camera(3, 1.2) > 3, 'a foe struck 3 m ahead, about 10 dB louder');
  assert.ok(heardAt('swing.blade', head(0.6, 1.2)) / camera(0.6, 1.2) > 1.5, 'and the player swinging');
  assert.deepEqual(heardAs('event.horn', true), { near: 2, level: 1 }, 'a cue heard elsewhere as it was');
  assert.deepEqual(heardAs('horse.snort', false), heardAs('hit.blade', false), 'a horse snorting is no step');
});

test("a fight's blow is heard through its level, whole within a blow's reach", (t) => {
  // Its stray drawn at the middle, none: the level as written.
  t.mock.method(Math, 'random', () => 0.5);
  const { output, play, played } = fakeSound();
  new WorldSounds(() => output, play).frame(frameOf({ events: [hit()] }));
  const blow = played.find((one) => one.id === 'hit.blade');
  assert.deepEqual([blow?.near, blow?.level], [4, 1.5]);
});

test('a one-shot strays in pitch and level, a run of it never one recording over and over; a note asked for keeps', (t) => {
  let draw = 0;
  t.mock.method(Math, 'random', () => [0, 0, 1, 1][draw++ % 4] ?? 0.5);
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  sounds.frame({
    ...frameOf(),
    heard: [
      { cue: 'pistol.shot', at: [1, 3, 2] },
      { cue: 'pistol.shot', at: [2, 3, 2] },
      { cue: 'element.cosmic', at: [1, 3, 2], rate: 1.5 },
    ],
  });
  const shots = played.filter((one) => one.id === 'pistol.shot');
  assert.equal(new Set(shots.map((one) => one.rate)).size, shots.length, 'each shot at a pitch of its own');
  assert.ok(
    shots.every((one) => Math.abs(one.rate - 1) <= 0.06 + 1e-9),
    'within six per cent',
  );
  assert.deepEqual(
    played.filter((one) => one.id === 'element.cosmic').map((one) => one.rate),
    [1.5],
  );
});

test("holding the Shadow Lashes, a crack is heard as the lash's own crack alone, never the weapon's whoosh", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const lashing = { statuses: { ...STATUSES_NONE, lashes: 300 } };
  const attack = (elapsed: number) =>
    view({
      ...lashing,
      action: { kind: 'attack', stroke: 1, elapsed, strike: 9, end: 24, swing: 'plain', leftHand: false },
    });
  for (const elapsed of [0, 4, 8, 9, 10]) sounds.frame(frameOf({ own: attack(elapsed) }));
  assert.deepEqual(
    played.map((one) => one.id),
    spellCues(SPELLS.crack, recorded),
    'its crack once, as its predicted blow lands, and no swing of the weapon away',
  );
});

test('a crack begun under the Lashes is heard as a crack to its end, though they go before it lands', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const swing = (elapsed: number, lashes: number, strike = 9, end = 24) =>
    view({
      statuses: { ...STATUSES_NONE, lashes },
      action: { kind: 'attack', stroke: 1, elapsed, strike, end, swing: 'plain', leftHand: false },
    });
  for (const [elapsed, lashes] of [
    [0, 3],
    [2, 1],
    [4, 0],
    [9, 0],
    [10, 0],
  ] as const)
    sounds.frame(frameOf({ own: swing(elapsed, lashes) }));
  assert.deepEqual(
    played.map((one) => one.id),
    spellCues(SPELLS.crack, recorded),
    'its crack as it lands, and no swing of the weapon away',
  );
  played.length = 0;
  const swords = new WorldSounds(() => output, play);
  for (const elapsed of [0, 4, 18, 19]) swords.frame(frameOf({ own: swing(elapsed, 0, 18, 45) }));
  assert.ok(played.length > 0, "a weapon's own swing is heard");
});

test('one a Tempest holds aloft takes no steps as they move', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const aloft = view({ statuses: { ...STATUSES_NONE, tempest: 300 } });
  for (let step = 0; step < 40; step += 1) {
    const frame = frameOf({ own: aloft });
    sounds.frame({ ...frame, walker: { ...frame.walker, feet: [0, -step * 0.1, 0], walked: step * 0.1 } });
  }
  assert.deepEqual(
    played.filter(({ id }) => id.startsWith('step')),
    [],
  );
  const walking = new WorldSounds(() => output, play);
  for (let step = 0; step < 40; step += 1) {
    const frame = frameOf();
    walking.frame({ ...frame, walker: { ...frame.walker, feet: [0, -step * 0.1, 0], walked: step * 0.1 } });
  }
  assert.ok(
    played.some(({ id }) => id.startsWith('step')),
    'on foot, a walk is heard',
  );
});

test("the room's word on the player's own crack is not heard again, though another player's crack is", () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const frame = frameOf();
  const crack = (id: number, caster: number) => ({
    id,
    kind: SPELLS.crack,
    caster,
    art: 3,
    at: [0, 0, 1] as const,
    heads: null,
    seeks: null,
    age: 0,
    life: 6,
    radius: 0,
  });
  frame.fight.spells.take([crack(1, PLAYER), crack(2, PLAYER + 1)]);
  sounds.frame(frame);
  assert.deepEqual(
    played.map((one) => one.id),
    spellCues(SPELLS.crack, recorded),
    "the other player's alone",
  );
});

test('the player hears their own weapon put away as an Anima takes the hands, and drawn again as it ends', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  const holding = (tempest: number) => frameOf({ own: view({ statuses: { ...STATUSES_NONE, tempest } }) });
  for (const tempest of [0, 0, 300, 299, 0, 0]) sounds.frame(holding(tempest));
  assert.deepEqual(
    played.map((one) => one.id),
    ['weapon.sheathe', 'weapon.draw'],
  );
});

test('leaving a place fades out every voice still sounding there, a fight’s and one heard where it happened', () => {
  const { output, play, played } = fakeSound();
  const sounds = new WorldSounds(() => output, play);
  sounds.frame({ ...frameOf({ events: [hit()] }), heard: [{ cue: 'story.crash', at: [1, 3, 2] }] });
  assert.ok(played.length >= 2, 'a fight’s and the crash');
  sounds.leave();
  assert.deepEqual(gaveWay(played), played, 'each faded and stopped a few hundredths of a second on');
});
