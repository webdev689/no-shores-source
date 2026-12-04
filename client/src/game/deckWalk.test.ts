import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { LocalRoom } from '../network/localRoom.ts';
import { courseBytes, helmBytes, walkBytes } from '../network/courseMessages.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import { type Body, type Controls, floatsOf, floatsOfControls, startMovementRules } from '../rules/movementRules.ts';
import type { Cards } from '../player/cards.ts';
import type { Walker } from '../player/walker.ts';
import { IDLE } from '../player/input.ts';
import { deckFloats, SLOOP_DECK } from '../ships/deck.ts';
import { Aboard, type HelmRoom } from './aboard.ts';
import { DeckWalk } from './deckWalk.ts';
import { STANDING_EYE_M } from './seaLaw.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import { TOLD } from '../network/seaHarbour.ts';
import { actView } from './fishing/fishAct.ts';
import { DeckFishing } from './fishing/deckFishing.ts';
import { CAST } from './fishing/fishWords.ts';
import { ROD_HELD } from './fishing/footFishing.ts';
import { linesOf } from './seaWord.ts';

const built = (name: string) =>
  readFile(new URL(`../../../target/wasm32-unknown-unknown/release/${name}`, import.meta.url)).catch(() => {
    throw new Error(`${name} is not built: run \`npm run wasm\` first`);
  });
const rules = await startMovementRules(await built('movement_wasm.wasm'));
const roomModule = await WebAssembly.compile(await built('room_wasm.wasm'));
const layoutText = await readFile(new URL('../../../content/world/layout.json', import.meta.url), 'utf8');

/** The sea in the page, the player's ship at sea well clear of every coast, and the latest snapshot it handed on. */
function atSea(): { room: LocalRoom; last: () => Snapshot | null } {
  let last: Snapshot | null = null;
  const room = LocalRoom.openSea(roomModule, layoutText, (snapshot) => (last = snapshot), 7);
  const layout = JSON.parse(layoutText) as { continents: { outline: [number, number][] }[] };
  const west = Math.min(...layout.continents.flatMap((continent) => continent.outline.map(([x]) => x)));
  room.send(courseBytes([[west - 5000, 1_500_000]], 10));
  room.pump(rules.tickSeconds);
  return { room, last: () => last };
}

const walked = (tick: number): Controls => ({
  forward: tick < 90 ? 1 : 0.4,
  sideways: tick % 50 < 10 ? 0.5 : 0,
  yaw: 0.02 * tick - 0.6,
  run: tick > 30,
  jump: tick === 60,
  letGo: false,
  mounted: false,
});

test("the walk on deck the page predicts is the sea room's, to the bit, step by step", () => {
  const { room, last } = atSea();
  room.send(helmBytes(true));
  rules.setCourse([]);
  assert.ok(rules.setHeights(deckFloats(SLOOP_DECK)), "the Sloop's deck is a grid the door takes");
  let body: Body = rules.standing(...SLOOP_DECK.helm);
  for (let tick = 0; tick < 120; tick++) {
    const controls = walked(tick);
    body = rules.step(body, controls);
    room.send(walkBytes(tick + 1, floatsOfControls(controls)));
    room.pump(rules.tickSeconds);
    const seen = last()?.players.find((player) => player.player === room.player);
    assert.ok(seen, `the room has the player on deck after step ${tick + 1}`);
    assert.equal(seen.acknowledged, tick + 1);
    assert.deepEqual(floatsOf(seen.body), floatsOf(body), `step ${tick + 1}`);
  }
});

test('a player off the helm walks down its steps to its deck, and takes the helm again only at its wheel', () => {
  const { room, last } = atSea();
  room.send(helmBytes(true));
  let sequence = 1;
  const onDeck = () => last()?.players.find((player) => player.player === room.player);
  const heights: number[] = [];
  const walk = (ticks: number, yaw: number) => {
    const controls: Controls = { forward: 1, sideways: 0, yaw, run: false, jump: false, letGo: false, mounted: false };
    for (let tick = 0; tick < ticks; tick++) {
      room.send(walkBytes(sequence++, floatsOfControls(controls)));
      room.pump(rules.tickSeconds);
      heights.push(onDeck()?.body.z ?? NaN);
    }
  };
  // To port along its quarterdeck, then forward through the gap at its corner and down its port steps.
  walk(12, -Math.PI / 2);
  walk(36, 0);
  const below = onDeck()?.body;
  assert.ok(below && below.y < 5 && below.z < 1.85, `down on its deck: ${JSON.stringify(below)}`);
  const treads = new Set(heights.filter((z) => z > 1.9 && z < 2.4).map((z) => z.toFixed(2)));
  assert.ok(treads.size >= 4, `down its steps, not off an edge: ${[...treads].join(' ')}`);
  room.send(helmBytes(false));
  room.pump(rules.tickSeconds);
  assert.ok(onDeck(), 'away from its wheel, still on deck');
  // Back up its steps, and across to the spot behind its wheel.
  walk(36, Math.PI);
  walk(12, Math.PI / 2);
  room.send(helmBytes(false));
  room.pump(rules.tickSeconds);
  assert.equal(onDeck(), undefined, 'back at the helm');
});

test('from its wheel a walker or a runner straight to port or to starboard is stopped by its rail', () => {
  rules.setCourse([]);
  assert.ok(rules.setHeights(deckFloats(SLOOP_DECK)));
  for (const yaw of [-Math.PI / 2, Math.PI / 2]) {
    for (const run of [false, true]) {
      const controls: Controls = { forward: 1, sideways: 0, yaw, run, jump: false, letGo: false, mounted: false };
      let body = rules.standing(...SLOOP_DECK.helm);
      for (let tick = 0; tick < 120; tick++) body = rules.step(body, controls);
      assert.ok(body.z > 2.3, `yaw ${yaw.toFixed(2)}${run ? ', running' : ''}: ${body.x.toFixed(2)}, z ${body.z}`);
    }
  }
});

test("the helm's eye stands a body's eye over its deck, as the movement crate stands one", () => {
  assert.equal(rules.eyeHeight(), STANDING_EYE_M);
});

test("the page corrects its walk to the room's word, once, stepping again the steps the room has not taken", () => {
  const sent: number[] = [];
  const room = {
    onDeck: null as { acknowledged: number; body: Body } | null,
    words: 0,
    walk: (sequence: number) => sent.push(sequence),
  };
  const walker = { player: { view: 'third' } } as unknown as Walker;
  const walk = new DeckWalk(rules, walker, SLOOP_DECK, room);
  const asked = (tick: number): Controls => ({ ...walked(tick), run: false, jump: false });
  for (let tick = 0; tick < 10; tick++) {
    const body = walk.rules().step(walker.player.body, asked(tick));
    walker.player = { ...walker.player, body };
  }
  assert.deepEqual(sent, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'each step sent, numbered from 1');
  // The room's word: it has taken four, and has the body a little to starboard of where the page did.
  let body = rules.standing(...SLOOP_DECK.helm);
  for (let tick = 0; tick < 4; tick++) body = rules.step(body, { ...asked(tick), mounted: false });
  const word = { ...body, x: body.x + 0.05 };
  [room.onDeck, room.words] = [{ acknowledged: 4, body: word }, 1];
  walk.correct();
  let replayed: Body = word;
  for (let tick = 4; tick < 10; tick++) replayed = rules.step(replayed, { ...asked(tick), mounted: false });
  assert.deepEqual(floatsOf(walker.player.body), floatsOf(replayed), 'its word, and the six steps since on top');
  walker.player = { ...walker.player, body: rules.standing(...SLOOP_DECK.helm) };
  walk.correct();
  assert.deepEqual(floatsOf(walker.player.body), floatsOf(rules.standing(...SLOOP_DECK.helm)), 'a word is taken once');
});

test('a sea room gone quiet is sent no step, and the body stands, until it speaks', () => {
  const sent: number[] = [];
  const room = { onDeck: null, words: 0, quiet: false, walk: (sequence: number) => sent.push(sequence) };
  const walker = { player: { view: 'third' } } as unknown as Walker;
  const walk = new DeckWalk(rules, walker, SLOOP_DECK, room);
  const forward = { ...walked(0), run: false, jump: false };
  const stood = walk.rules().step(walker.player.body, forward);
  room.quiet = true;
  assert.deepEqual(floatsOf(walk.rules().step(stood, forward)), floatsOf(stood), 'it stands');
  room.quiet = false;
  walk.rules().step(stood, forward);
  assert.deepEqual(sent, [1, 2], 'numbered on from where it held');
});

test("off the helm the page waits on the room's word: with none in 2 s it takes the helm back, and goes up once the room gives it", () => {
  const asked: string[] = [];
  const room: HelmRoom & { onDeck: { acknowledged: number; body: Body } | null } = {
    onDeck: null,
    words: 0,
    walk: () => undefined,
    leaveHelm: () => asked.push('leave'),
    takeHelm: () => asked.push('take'),
    gearSent: null,
  };
  const walker = { player: { view: 'third' }, frame: () => undefined } as unknown as Walker;
  const aboard = new Aboard({ movement: rules, walker, forge: {} as Cards }, SLOOP_DECK);
  const frames = (count: number) => {
    for (let frame = 0; frame < count; frame++) aboard.step(1 / 60, frame / 60, IDLE, false, room);
  };
  aboard.leaveHelm(room);
  frames(125);
  assert.deepEqual(asked, ['leave', 'take'], 'no word in 2 s: the leave is taken back');
  frames(90);
  assert.equal(aboard.active, false, 'and the view has gone back up');
  aboard.leaveHelm(room);
  room.onDeck = { acknowledged: 0, body: walker.player.body };
  frames(10);
  assert.equal(aboard.walking, true, 'its word: the player walks');
  room.onDeck = null;
  frames(90);
  assert.equal(aboard.active, false, 'the room has them at the helm again: the view has gone back up');
  assert.deepEqual(asked, ['leave', 'take', 'leave'], 'and nothing more was asked of it');
});

test("back up from the cabin, the player stands at its doors on the room's word as on the page's walk", () => {
  const { room, last } = atSea();
  room.send(helmBytes(true, true));
  room.pump(rules.tickSeconds);
  const seen = last()?.players.find((player) => player.player === room.player);
  const [x, y] = SLOOP_DECK.cabin;
  assert.ok(seen && Math.abs(seen.body.x - x) < 1e-9 && Math.abs(seen.body.y - y) < 1e-9, `at ${x}, ${y}`);
  assert.notDeepEqual(SLOOP_DECK.cabin, SLOOP_DECK.helm, 'not behind the wheel');
});

test('walking its deck, the mount key whistles for no horse', () => {
  const mounting: boolean[] = [];
  const walker = {
    player: { view: 'third', mounted: false },
    frame: (controls: { pressed(action: string): boolean }) => mounting.push(controls.pressed('mount')),
  } as unknown as Walker;
  const room = { onDeck: null, words: 0, walk: () => undefined, leaveHelm: () => undefined, takeHelm: () => undefined };
  const aboard = new Aboard({ movement: rules, walker, forge: {} as Cards }, SLOOP_DECK);
  aboard.leaveHelm({ ...room, gearSent: null });
  const deck = { ...room, gearSent: null, onDeck: { acknowledged: 0, body: rules.standing(0, 0) } };
  const mount = { ...IDLE, locked: true, pressed: (action: string) => action === 'mount' };
  for (let frame = 0; frame < 5; frame++) aboard.step(1 / 60, frame / 60, mount, false, deck);
  assert.ok(mounting.length > 0 && mounting.every((pressed) => !pressed), `pressed: ${mounting.join()}`);
});

/** The player off the helm of their ship at sea, at rest or set on a course north first (`underWay`), and the page's
 *  rod off its deck: each step looking aft off its stern, Use held or not, played through the page and the sea. */
function fishingAft(underWay: boolean) {
  const { room, last } = atSea();
  const ship = () => last()?.ships.find((each) => each.player === room.player) ?? assert.fail('its ship');
  // A course is taken no sooner than 30 ticks after the last (crates/room/src/sea.rs `COURSE_EVERY_TICKS`).
  if (underWay) for (let tick = 0; tick <= 30; tick++) room.pump(rules.tickSeconds);
  if (underWay) room.send(courseBytes([[ship().x, ship().y - 5_000]], 10));
  room.send(helmBytes(true));
  room.pump(rules.tickSeconds);
  const fishing = new DeckFishing(startCombatRules(roomModule));
  // Behind the wheel the look aft meets the sea off the stern.
  const aft = { forward: 0, sideways: 0, yaw: Math.PI, run: false, jump: false, letGo: false, mounted: false };
  let sequence = 0;
  const step = (held: boolean) => {
    const snapshot = last();
    const seen = snapshot?.players.find((player) => player.player === room.player);
    assert.ok(snapshot && seen, 'on deck');
    const lines = { anglers: snapshot.anglers ?? [], acknowledged: seen.acknowledged };
    const heard = { lines, own: room.player, ownShip: ship(), gearSent: null };
    const feet = [seen.body.x, seen.body.y, seen.body.z] as const;
    const offered = fishing.frame(heard, { feet, held, menu: false, other: false }, sequence / 60);
    sequence += 1;
    room.send(walkBytes(sequence, floatsOfControls(aft), fishing.tick(sequence, aft.yaw)));
    room.pump(rules.tickSeconds);
    return { offered, snapshot: last() };
  };
  return { room, fishing, step };
}

test("off its deck under way the sea refuses the page's cast and says why in its words", () => {
  const { room, step } = fishingAft(true);
  step(false);
  assert.equal(step(false).offered?.words, CAST, 'the cast offered looking off the stern');
  const { snapshot } = step(true);
  const told = snapshot?.told.filter((each) => each.player === room.player && each.numbers[0] === TOLD.CAST_REFUSED);
  const words = { kinds: new Map(), ports: [], nameOf: () => null, boardable: () => false };
  assert.deepEqual(linesOf(told?.map((each) => each.numbers) ?? [], [], words), ['Bring the ship to rest.']);
  assert.deepEqual(snapshot?.anglers, [], 'no line');
});

test("off its deck at rest the page's cast is the sea's: its line comes back as the page plays it", () => {
  const { room, fishing, step } = fishingAft(false);
  step(false);
  for (let held = 0; held < 60; held++) step(true);
  let last = step(false).snapshot;
  for (let flying = 0; flying < 30; flying++) last = step(false).snapshot;
  const line = last?.anglers?.find((each) => each.player === room.player);
  assert.ok(line, "the sea tells the player's line back");
  assert.ok(fishing.fishing.out, 'and the page plays it');
  assert.equal(actView(fishing.fishing.line.act ?? new Float64Array()).phase, actView(line.act).phase);
});

test('walking its deck at the rail, E offers the cast and each step carries the rod', async () => {
  const rods: number[] = [];
  const rail = rules.standing(2, 0);
  let standing = rail;
  const starboard = {
    forward: 0,
    sideways: 0,
    yaw: Math.PI / 2,
    run: false,
    jump: false,
    letGo: false,
    mounted: false,
  };
  const walker = { player: { view: 'third' } } as unknown as Walker;
  // The player stands at the starboard rail, looking out over it.
  const frame = (_controls: unknown, walk: { step(body: Body, controls: Controls): Body }) =>
    (walker.player = { ...walker.player, body: walk.step(standing, starboard) });
  Object.assign(walker, { frame });
  const room = {
    ...{ onDeck: { acknowledged: 0, body: rail }, words: 0, gearSent: null },
    walk: (_sequence: number, _controls: readonly number[], rod = 0) => void rods.push(rod),
    ...{ leaveHelm: () => undefined, takeHelm: () => undefined },
    ...{ lines: { anglers: [], acknowledged: 0 }, own: 1, ownShip: { hull: 0, x: 0, y: 0, pace: 0 } },
  };
  // A forge that draws no move whole: the rod comes out of the hands alone.
  const forge = { drawsWhole: () => false, frames: () => 0 } as unknown as Cards;
  const context = { movement: rules, walker, forge, roomModule: Promise.resolve(roomModule) };
  const aboard = new Aboard(context, SLOOP_DECK);
  await new Promise((done) => setTimeout(done, 0));
  aboard.leaveHelm(room);
  const step = (held: boolean) =>
    aboard.step(1, 1, { ...IDLE, held: (action) => held && action === 'use' }, false, room);
  const offered = () => aboard.angled;
  step(false);
  assert.equal(offered(), null, 'none before a step has looked out over the rail');
  step(false);
  step(false);
  assert.equal(offered()?.words, CAST, 'at the rail, the cast');
  step(true);
  assert.equal(rods.at(-1), ROD_HELD, 'Use held for the rod with the step');
  // Its line out, a step to the wheel leaves E the line's: the helm is not offered, nor taken.
  standing = rules.standing(...SLOOP_DECK.helm);
  step(true);
  step(true);
  assert.equal(aboard.atWheel, false);
});

test("at the helm the sea's word on the deck lines is still taken: a line lost off the deck is told", async () => {
  const lost = new Float64Array(47);
  [lost[0], lost[1], lost[45], lost[46]] = [5, 1, 3, 4];
  const line = { player: 1, act: lost, from: [0, 0, 0] as const, node: null, caught: null, sizeCm: 0 };
  const room = {
    ...{ onDeck: null, words: 0, gearSent: null, walk: () => undefined },
    ...{ leaveHelm: () => undefined, takeHelm: () => undefined },
    lines: { anglers: [{ ...line, trophy: false, record: false, skin: 0 }], acknowledged: 0 },
    ...{ own: 1, ownShip: { hull: 0, x: 0, y: 0, pace: 0 } },
  };
  const walker = { player: { view: 'third' } } as unknown as Walker;
  const context = { movement: rules, walker, forge: {} as Cards, roomModule: Promise.resolve(roomModule) };
  const aboard = new Aboard(context, SLOOP_DECK);
  await new Promise((done) => setTimeout(done, 0));
  aboard.step(1 / 60, 10, IDLE, false, room);
  assert.deepEqual(aboard.fishingSaid(10.5), ['It got away']);
});
