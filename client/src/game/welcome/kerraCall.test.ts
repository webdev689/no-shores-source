import assert from 'node:assert/strict';
import { test } from 'node:test';
import cast from '../../../../content/story/cast.json' with { type: 'json' };
import story from '../../../../content/story/actOne.json' with { type: 'json' };
import { standing, state } from '../../network/gearForTests.ts';
import type { GearAsk } from '../../network/gearMessages.ts';
import type { QuestState } from '../../network/questMessages.ts';
import type { CardAt } from '../../player/cards.ts';
import { IDLE, type InputFrame } from '../../player/input.ts';
import type { LampPlace } from '../../sky/lamps.ts';
import { type Line, castOf, scenesOf } from '../../speech/cast.ts';
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { reelsOf } from '../../cinema/plates/reel.ts';
import { talksOf } from '../../speech/talk.ts';
import type { Shot } from '../camera.ts';
import type { Actor } from '../prologue/actors.ts';
import { QUESTS } from '../quests/questBook.ts';
import { Quests } from '../quests/quests.ts';
import { countingGpu } from '../../gpuForTests.ts';
import type { Cards } from '../../player/cards.ts';
import { Stack } from '../../ui/stack.ts';
import { BACK_IN_S, BLACK_OUT_S } from '../reels/reelPlayer.ts';
import { beginWalk, endWalk, walking } from '../characters/storyWalk.ts';
import { COME_M, type CallHere, INTRODUCTION, KerraCall, SPOT_M, callOn, callSay, reelAfter } from './kerraCall.ts';
import { SOCIAL } from './plazaForTests.ts';
import { FLY_S } from './tour.ts';

const VIEW = { width: 800, height: 600 };
const YOU = { x: 1000, y: 2030, z: 30, facing: Math.PI };
const OWN: Shot = { eye: [1000, 2034, 33], yaw: 0, pitch: 0.2, fov: 1, near: 0.1, far: 3000 };
const STEP_S = 1 / 30;
const settled = () => new Promise((resolve) => setImmediate(resolve));
const place = QUESTS.findIndex((quest) => quest.id === 'under-the-downs') + 1;
const lane = (task: number, counts = [0]): QuestState => ({
  ...{ quest: place, task, counts, done: [1, 1, 1, 1, 0], choices: [], at: null, claimed: true },
});
/** Every key the player could press, W among them. */
const PRESSED = { ...IDLE, held: () => true, pressed: () => true } as unknown as InputFrame;

/** The call in Overlook's plaza on dry, level ground, her words said through a voice that resolves on `finish`. */
function staged(gear = state({ standing: standing({ pledge: 1 }), story: lane(0) })) {
  const said: string[] = [];
  const finishes: (() => void)[] = [];
  const asks: string[] = [];
  const voiced: [number, boolean][] = [];
  let lamps: readonly LampPlace[] = [];
  const voice = {
    say: (scene: string) => new Promise<void>((finish) => (said.push(scene), finishes.push(finish))),
    advance: () => undefined,
    frame: (seconds: number, skip: boolean) => void voiced.push([seconds, skip]),
    after: undefined,
    follow: () => undefined,
    hush: () => undefined,
    reeling: false,
    back: false,
    played: [] as string[],
    ending: [] as (() => void)[],
    reel(key: string) {
      voice.played.push(key);
      return new Promise<void>((done) => void voice.ending.push(done));
    },
  };
  const reel = (playing: boolean) => void (voice.reeling = playing);
  let drawn: Actor | null = null;
  const call = new KerraCall(voice, (actor) => ((drawn = actor), [actor as unknown as CardAt]));
  const here = (fields: Partial<CallHere> = {}): CallHere => ({
    ...{ node: SOCIAL, floor: () => 30, ground: () => 30, blocks: [], gear, centre: [1000, 2000], quiet: true },
    ask: (asked: GearAsk) => void asks.push(`${asked.kind}:${asked.column ?? ''}`),
    light: (lit) => void (lamps = lit),
    ...fields,
  });
  /** A frame of the game's: her card, then the view, as `gameFrame.ts` asks them. */
  const frame = (fields: Partial<CallHere> = {}) => {
    const cards = call.frame(OWN, VIEW, STEP_S, 0, YOU, false, here(fields));
    call.shot(OWN, STEP_S);
    return cards;
  };
  const away = () => (drawn ? Math.hypot(drawn.x - YOU.x, drawn.y - YOU.y) : null);
  const finish = () => finishes.shift()?.();
  return { call, said, asks, voiced, frame, here, away, finish, reel, voice, lamps: () => lamps };
}

test('Kerra walks out of the town to the player, seen coming, the keys held, and speaks only once before them', async () => {
  const { call, said, asks, frame, away, finish, lamps } = staged();
  assert.equal(call.holding, false, 'the keys are the player’s before she sets out');
  assert.equal(frame().length, 1, 'her figure drawn');
  const start = away() ?? 0;
  assert.ok(Math.abs(start - COME_M) < 0.1, `seen coming from the town, not placed beside them: ${start}`);
  const turn = call.takeTurn();
  assert.ok(turn !== null && Math.abs(turn) < 0.05, 'the player turned toward the town’s middle, where she comes from');
  assert.equal(call.holding, true, 'held from the moment she sets out');
  assert.equal(call.heard(PRESSED), IDLE, 'W walks no one while she comes');
  assert.notEqual(call.hearing(), null, 'the story’s theme rises');
  let last = start;
  for (let frames = 0; said.length === 0 && frames < 300; frames++) {
    frame();
    const now = away() ?? 0;
    assert.ok(now <= last + 1e-9 && now >= SPOT_M - 1e-6, `she walks nearer, never past the spot: ${now}`);
    last = now;
  }
  assert.deepEqual(said, ['kerraCheck'], 'her check, once she stands before them');
  assert.ok(Math.abs(last - SPOT_M) < 0.01, 'face to face');
  frame();
  assert.equal(lamps().length, 1, 'the pair’s lamp lit over them');
  for (let frames = 0; frames < FLY_S / STEP_S + 2; frames++) frame();
  assert.notDeepEqual(call.shot(OWN, 0), OWN, 'the view the pair’s');
  assert.equal(call.heard(PRESSED), IDLE, 'W and S walk no one while her replies wait');
  finish();
  await settled();
  frame();
  assert.deepEqual(asks, ['64:18'], 'the word asked heard once said');
  assert.equal(call.holding, true, 'the view still easing back');
  for (let frames = 0; frames < FLY_S / STEP_S + 2; frames++) frame();
  assert.equal(call.holding, false, 'the keys the player’s again');
  assert.equal(lamps().length, 0, 'the lamp out as she goes');
  assert.ok((away() ?? 0) > SPOT_M + 1, 'she walks back into the town');
  assert.equal(call.hearing(), null);
});

test('she comes only in Overlook’s social space, with nothing else said, held or veiled, and once for each word', async () => {
  const { said, frame, here, away, finish, call } = staged();
  for (const fields of [{ quiet: false }, { held: true }, { node: { ...SOCIAL, id: 'stormport-social' } }]) {
    assert.deepEqual(frame(fields), [], JSON.stringify(fields));
  }
  assert.deepEqual(call.frame(OWN, VIEW, STEP_S, 0, YOU, true, here()), [], 'not under the veil');
  assert.equal(away(), null, 'not yet set out');
  const none = staged(state({ standing: standing({ pledge: 1 }), story: lane(1) }));
  assert.deepEqual(none.frame(), [], 'no word due on the way down');
  for (let frames = 0; said.length === 0 && frames < 300; frames++) frame();
  finish();
  await settled();
  let frames = 0;
  while (frame().length > 0 && frames++ < 2000);
  assert.ok(frames < 2000, 'let go once she has walked off');
  for (let again = 0; again < 30; again++) assert.deepEqual(frame(), [], 'her word said, she comes no more');
  call.leave();
  assert.equal(frame().length, 1, 'come again on return, the room not yet having heard her');
});

test('her word heard while the room is out of reach is asked of it once the room is back, and she comes no more for it', async () => {
  const { said, frame, finish } = staged();
  let online = true;
  const sent: string[] = [];
  // The room's word on the gear is none while the socket rejoins, and an ask then reaches no one (`gameFrame.ts`).
  const reach = (): Partial<CallHere> => ({
    ...(online ? {} : { gear: null }),
    ask: (asked: GearAsk) => void (online && sent.push(`${asked.kind}:${asked.column ?? ''}`)),
  });
  for (let frames = 0; said.length === 0 && frames < 300; frames++) frame(reach());
  online = false;
  finish();
  await settled();
  for (let frames = 0; frames < 600; frames++) frame(reach());
  assert.deepEqual(sent, [], 'nothing reaches the room while it is out of reach');
  online = true;
  for (let frames = 0; frames < 30; frames++) frame(reach());
  assert.deepEqual(sent, ['64:18'], 'asked once the room is back, once');
  assert.deepEqual(said, ['kerraCheck'], 'and she does not come to say it again');
});

test('come while something else began to be said, she waits before them; a menu or map holds her words where they are', () => {
  const { said, voiced, frame, away, reel } = staged();
  reel(true);
  assert.deepEqual(frame(), [], 'not while a reel holds the view');
  reel(false);
  frame();
  for (let frames = 0; frames < 300; frames++) frame({ quiet: false });
  assert.ok(Math.abs((away() ?? 0) - SPOT_M) < 0.01, 'she stands before the player');
  assert.deepEqual(said, [], 'and waits while another scene is said');
  reel(true);
  frame();
  assert.deepEqual(said, [], 'or while a reel holds the view');
  reel(false);
  frame();
  assert.deepEqual(said, ['kerraCheck'], 'her words once it is over');
  frame({ held: true, skip: true });
  assert.deepEqual(voiced.at(-1), [0, false], 'under a menu or the held map her words and reel stand still, unskipped');
  frame({ skip: true });
  assert.deepEqual(voiced.at(-1), [STEP_S, true], 'and go on as it closes');
});

test('she never sets out from water: her way is dry ground to its very start', () => {
  // A strip of water across the town's middle's way, between the last metre of her way and its start.
  const ground = (_east: number, y: number) => (y > YOU.y - COME_M - 0.2 && y < YOU.y - 10.4 ? -1 : 30);
  const { call, here } = staged();
  call.frame(OWN, VIEW, STEP_S, 0, YOU, false, here({ ground }));
  const turn = call.takeTurn();
  assert.ok(turn !== null && Math.abs(turn) > 0.1, `not the way over the water: ${turn}`);
});

test('a scene of the quests begun as she walks in is said, and she waits before the player until it ends', async () => {
  const { call, said, frame } = staged();
  const read = castOf(cast);
  const ends: (() => void)[] = [];
  const heard: string[] = [];
  const voice = {
    play: (lines: readonly Line[]) => new Promise<void>((end) => (heard.push(lines[0]?.say ?? ''), ends.push(end))),
    frame: () => undefined,
    fightBegins: () => undefined,
  };
  const quests = new Quests({ cast: read, scenes: scenesOf(story, read) }, () => voice);
  /** A frame of the game's: the quests' scenes held as `gameFrame.ts` holds them, then her frame. */
  const both = () => {
    quests.frame(STEP_S, true, call.roadsHeld);
    return frame({ quiet: !quests.busy });
  };
  both();
  assert.equal(call.holding, true, 'she has set out');
  // A scene queued as she walks in (a goal met through the menu, or a room's late reply).
  quests.moment('haskFalls', 'first');
  for (let frames = 0; heard.length === 0 && frames < 30; frames++) both();
  assert.equal(heard.length, 1, 'the scene is said as she walks, not held behind her');
  for (let frames = 0; frames < 600; frames++) both();
  assert.deepEqual(said, [], 'she waits before the player while it is said');
  ends.shift()?.();
  await settled();
  both();
  assert.deepEqual(said, ['kerraCheck'], 'her words once it ends');
});

test('her check says her greeting, then the reel, then her ask and the replies until carry on', async () => {
  const read = castOf(cast);
  const scenes = scenesOf(story, read);
  const heard: string[] = [];
  const named = (lines: readonly Line[]) =>
    Object.entries(scenes).find(([, each]) => each === lines)?.[0] ?? `${lines.length} lines`;
  const picks = [0, 3];
  const box = {
    play: (lines: readonly Line[]) => (heard.push(`play ${named(lines)}`), Promise.resolve()),
    choose: (lines: readonly Line[], _cast: unknown, replies: readonly { asked: boolean }[]) => {
      heard.push(`choose ${named(lines)} ${replies.map((reply) => (reply.asked ? 'x' : 'o')).join('')}`);
      return Promise.resolve(picks.shift() ?? null);
    },
  };
  const playReel = (key: string, over?: readonly string[]) => (
    heard.push(`reel ${key}${over ? ` over ${over.length} lines` : ''}`),
    Promise.resolve()
  );
  const { say, stop } = callSay({
    box,
    cast: read,
    scenes,
    talks: talksOf(story, scenes),
    playReel,
    auto: () => false,
    reels: reelsOf(story, PICTURE_KEYS),
  });
  await say('kerraCheck');
  assert.deepEqual(heard, [
    'play kerraCheck',
    'reel expanse',
    'choose kerraAsks oooo',
    'choose kerraDig xooo',
    'play kerraSends',
  ]);
  heard.length = 0;
  await say('kerraOrders');
  const orders = scenes.kerraOrders?.length ?? 0;
  assert.ok(orders > 0);
  assert.deepEqual(heard, [`reel orders over ${orders} lines`], 'her orders read over their plate, no replies');
  heard.length = 0;
  picks.push(0, 3);
  const leaving = say('kerraCheck');
  stop();
  await leaving;
  assert.deepEqual(heard, ['play kerraCheck'], 'the place left: nothing more of her talk');
});

test('a reel on the game’s page holds the keys until the view is back from it, though the town is heard as it comes back', async () => {
  const surface = { width: 64, height: 36, style: { touchAction: '' } } as unknown as HTMLCanvasElement;
  const stack = new Stack();
  const call = callOn({ gpu: countingGpu().gpu, canvas: surface, stack, forge: {} as Cards });
  const errors = console.error;
  // Here no worker draws plates, so the reel goes out through the black as one that cannot be drawn does.
  console.error = () => undefined;
  try {
    call.afterScene('haskFalls', true);
    await settled();
    const stages: string[] = [];
    for (let frames = 0; frames < 200 && call.holding; frames++) {
      call.frame(OWN, VIEW, STEP_S, 0, YOU, false, {
        node: SOCIAL,
        floor: () => 30,
        blocks: [],
        gear: null,
        ask: () => {},
      });
      stages.push(`${call.holding}:${call.hearing() === null ? 'town' : 'reel'}`);
    }
    assert.ok(
      stages.length > (BLACK_OUT_S + BACK_IN_S) / STEP_S - 2,
      `held through the black and back: ${stages.length}`,
    );
    assert.equal(stages.at(-2), 'true:town', 'the town heard as the view comes back, the keys still held');
    assert.equal(call.holding, false, 'the keys the player’s once the view is back');
  } finally {
    console.error = errors;
    call.leave();
  }
});

test("Thule's orders: their plate follows Hask's fall where it is said in the run, and Kerra's reading is said over it", () => {
  const reels = reelsOf(story, PICTURE_KEYS);
  const scenes = scenesOf(story, castOf(cast));
  assert.equal(reelAfter(reels, 'haskFalls'), 'orders');
  assert.equal(reelAfter(reels, 'kerraOrders'), null, 'her reading plays it over her lines, not after them');
  assert.equal(reels.orders?.over, 'kerraOrders');
  assert.ok(scenes.haskFalls && scenes.kerraOrders, 'both scenes in the story');
  assert.deepEqual(
    reels.orders?.plates.map((plate) => [plate.picture, plate.lines.length]),
    [['orders', 0]],
    'one plate, no lines of its own',
  );
  const followed: string[] = [];
  const voice = {
    ...{ say: () => Promise.resolve(), advance: () => undefined, frame: () => undefined, after: undefined },
    ...{ follow: (scene: string) => void followed.push(scene), reeling: true, back: false },
    hush: () => void followed.push('hushed'),
  };
  const call = new KerraCall(voice, () => []);
  call.afterScene('haskFalls', false);
  assert.deepEqual(followed, [], 'said after the dig was left (on the Downs, in Overlook), it plays nowhere');
  call.afterScene('haskFalls', true);
  assert.deepEqual(followed, ['haskFalls'], 'said where the player stands in the run');
  assert.equal(call.holding, true, "the player's keys held while the reel holds the view");
  call.leave();
  assert.deepEqual(
    followed,
    ['haskFalls', 'hushed'],
    'the place left, the reel goes with it, though she was not about',
  );
});

test('the introduction alone, from the Test Room: its reel at once wherever the player stands, no call, and the walk done as it ends', async () => {
  beginWalk('ab12cd34', 0, true);
  const { call, said, frame, voice } = staged();
  // Arrived where the character last stood, a patrol zone: nothing travels to Overlook first.
  frame({ node: { kind: 'patrol', id: 'saltgrass-downs' } });
  frame({ node: { kind: 'patrol', id: 'saltgrass-downs' } });
  assert.deepEqual(voice.played, [INTRODUCTION], 'the introduction played once, at once');
  assert.deepEqual(said, [], 'she says nothing');
  assert.equal(call.holding, false, 'and never sets out: the reel holds the view itself');
  voice.ending.shift()?.();
  await settled();
  assert.equal(walking(), null, 'the walk done, back to the Test Room');
  endWalk();
});

test('her word for a later story waits for the player’s next visit once an earlier story’s was said in this one', async () => {
  const { call, said, frame, finish } = staged(state({ standing: standing({ pledge: 1 }), story: lane(8) }));
  for (let frames = 0; said.length === 0 && frames < 300; frames++) frame();
  assert.deepEqual(said, ['kerraOrders'], 'the first story’s last word: get some rest, she will come find them');
  finish();
  await settled();
  const harbour = { ...lane(0), quest: QUESTS.findIndex((quest) => quest.id === 'tollhaven') + 1 };
  const next = state({ standing: standing({ pledge: 1 }), story: harbour });
  for (let frames = 0; frames < 240 / STEP_S; frames++) frame({ gear: next });
  assert.deepEqual(said, ['kerraOrders'], 'not back with the second story while they are still here');
  call.leave();
  for (let frames = 0; said.length === 1 && frames < 300; frames++) frame({ gear: next });
  assert.deepEqual(said, ['kerraOrders', 'kerraHarbour'], 'the next time they come to Overlook');
});
