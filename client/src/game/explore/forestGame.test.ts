// The forest as the page plays it, its host faked: the room module's own doors lay the blocks, and each way a join
// takes is kept to see where the page stands the player, against where the room does (crates/room `forest_room.rs`).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { TrekState } from '../../network/forestMessages.ts';
import { startForestDoors } from '../../rules/forestRules.ts';
import { Foot } from '../foot.ts';
import { weekOf } from '../weekClock.ts';
import { forestDungeonBase, forestRoomName } from '../rooms.ts';
import type { NodeInfo } from '../worldData.ts';
import { TURNED } from './forestWays.ts';
import { ForestGame, type ForestHost } from './forestGame.ts';
import { missionBlock } from './forestMission.ts';
import { MISSIONS } from '../missions.ts';
import { Stack } from '../../ui/stack.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(
    () => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    },
  ),
);
const doors = startForestDoors(compiled);

const HUB = {
  ...{ id: 'underbough', name: 'Underbough', kind: 'social', continent: 'continent-1' },
  ...{ spawns: [[10, 20]], centre: [0, 0], forest: [100, 200] },
} as unknown as NodeInfo;

/** Where a block stands one: how it came into it, as the page last stood the player there. */
type Stood = { readonly room: string; readonly came: string } | null;

/** The forest on a faked host: `fails` joins fail before any holds; the foot stood in and its gear are the test's. */
function forest(now = Date.now()) {
  const told: string[] = [];
  const entered: (() => Promise<unknown>)[] = [];
  const state = { fails: 0, now, foot: null as unknown, dungeons: [] as string[], left: 0 };
  const host = {
    module: Promise.resolve(compiled),
    context: { forge: { forget: () => undefined }, walker: { player: { body: { x: 0, y: 0 } } } },
    foot: () => state.foot,
    flow: () => ({ mode: 'foot' }),
    setFlow: () => undefined,
    land: () => ({ nodes: [HUB] }),
    goInto: async (entering: () => Promise<unknown>) => {
      entered.push(entering);
      if (state.fails-- > 0) throw new Error('the gate stuck');
    },
    isles: { warm: async () => undefined },
    tell: (words: string) => void told.push(words),
    now: () => state.now,
    behindVeil: (_words: string, work: () => Promise<void>) => void work(),
    forestDungeon: async (into: { base: string }) => void state.dungeons.push(into.base),
    leave: () => void state.left++,
  } as unknown as ForestHost;
  const game = new ForestGame(host);
  const inner = game as unknown as {
    doors: unknown;
    block: { room: string; came: string } | null;
    into(trek: TrekState, hub: NodeInfo, left: unknown): void;
    home(left: unknown): void;
    ask(foot: unknown, kind: string, hub: NodeInfo, from: unknown, send: () => void): void;
  };
  inner.doors = doors;
  const settled = () => new Promise((done) => setTimeout(done, 0));
  const stood = (): Stood => inner.block && { room: inner.block.room, came: inner.block.came };
  return { game, inner, state, told, entered, settled, stood };
}

const trek = (depth: number, from: number, week = weekOf(Date.now())): TrekState => ({
  hub: HUB.id,
  week,
  depth,
  from,
});

test('a Go on or Back whose next block fails stands the player back where the room does: inside the way asked of', async () => {
  const { inner, state, settled, stood } = forest();
  const week = weekOf(Date.now());
  inner.into(trek(2, 1), HUB, null);
  await settled();
  const two = inner.block;
  assert.deepEqual(stood(), { room: forestRoomName(HUB.id, week, 2), came: 'in' });
  // The room swaps the trip back (`trek_step_back`): from 3 it came back into 2, at its way on.
  state.fails = 1;
  inner.into(trek(3, 2), HUB, two);
  await settled();
  assert.deepEqual(stood()?.came, 'back', 'a Go on failed stands one inside the way on');
  const back = inner.block;
  state.fails = 1;
  inner.into(trek(1, 2), HUB, back);
  await settled();
  assert.deepEqual(stood()?.came, 'in', 'a Back failed stands one at the way in');
  state.fails = 1;
  inner.home(inner.block && { ...inner.block, came: 'back' });
  await settled();
  assert.deepEqual(stood()?.came, 'in', 'home failed stands one at the way in');
});

test('an ask the room answers only after the page said no answer is still followed where the trip went', async () => {
  const { game, inner, state, told, settled, stood } = forest();
  const week = weekOf(state.now);
  const depth = [1, 2, 3, 4, 5, 6, 7, 8].find((each) => doors.tract(HUB.id, week, each)?.door) ?? 0;
  inner.into(trek(depth, depth - 1), HUB, null);
  await settled();
  const block = inner.block;
  const held = { gear: { answered: 3, answer: 0, trek: trek(depth, depth - 1) } };
  state.foot = { node: { id: 'elsewhere' }, held };
  inner.ask(state.foot, 'forestOn', HUB, block, () => undefined);
  state.now += 11_000;
  game.frame(false);
  assert.deepEqual(told, ['No answer. Try again.']);
  held.gear = { answered: 4, answer: 0, trek: trek(depth + 1, depth) };
  game.frame(false);
  await settled();
  assert.equal(stood()?.room, forestRoomName(HUB.id, week, depth + 1), 'the trip the room moved is followed');
  // The door asked, unanswered, then a Go on asked: the door's late yes goes into the dungeon, not on.
  held.gear = { answered: 5, answer: 0, trek: trek(depth, depth - 1) };
  inner.ask(state.foot, 'forestDungeon', HUB, block, () => undefined);
  state.now += 11_000;
  game.frame(false);
  inner.ask(state.foot, 'forestOn', HUB, block, () => undefined);
  held.gear = { answered: 6, answer: 0, trek: { ...trek(depth, depth - 1), dungeon: true } };
  game.frame(false);
  await settled();
  assert.deepEqual(state.dungeons, [forestDungeonBase(HUB.id, week, depth)], 'into the dungeon behind the door');
});

test('a way that fails home stands the player where the hub town’s room does: the ride’s end only for a trip home', async () => {
  const { inner, state, entered, settled } = forest();
  const stands: { at: unknown; facing: number }[] = [];
  const enter = Foot.enter;
  Foot.enter = async (_context, node, facing) => (stands.push({ at: node.spawns[0], facing }), null as never);
  try {
    inner.into(trek(2, 1), HUB, null);
    await settled();
    const two = inner.block;
    // On, back and home all failing: the trip is still in a block, and the hub town's room stands one at its spawn.
    state.fails = 2;
    inner.into(trek(3, 2), HUB, two);
    await settled();
    await entered.at(-1)?.();
    // Home, and back, failing: the trip went home, and the room stands one at the ride's end facing the town.
    state.fails = 2;
    inner.home(two);
    await settled();
    await entered.at(-1)?.();
    // Setting out failing: back at the hub town's spawn.
    state.fails = 1;
    inner.into(trek(1, 0), HUB, null);
    await settled();
    await entered.at(-1)?.();
  } finally {
    Foot.enter = enter;
  }
  const ride = Math.atan2(10 - 100, -(20 - 200));
  assert.deepEqual(stands, [
    { at: [10, 20], facing: Math.atan2(0 - 10, -(0 - 20)) },
    { at: [100, 200], facing: ride },
    { at: [10, 20], facing: Math.atan2(0 - 10, -(0 - 20)) },
  ]);
});

test('a block’s dungeon’s door offers nothing once its week has turned, as its room refuses it then', async () => {
  const { game, inner, state, settled } = forest();
  const week = weekOf(state.now);
  const depth = [1, 2, 3, 4, 5, 6, 7, 8].find((each) => doors.tract(HUB.id, week, each)?.door);
  const door = depth && doors.tract(HUB.id, week, depth)?.door;
  if (!depth || !door) return assert.fail('a block of Underbough’s forest has a dungeon');
  inner.into(trek(depth, depth - 1), HUB, null);
  await settled();
  state.foot = { node: { id: forestRoomName(HUB.id, week, depth) }, held: {} };
  const offered = () => game.uses()?.(door.at[0], door.at[1], () => undefined);
  assert.notEqual(offered()?.words, TURNED, 'its week standing, the door opens');
  state.now += 7 * 24 * 3_600_000;
  assert.deepEqual([offered()?.words, offered()?.idle], [TURNED, true]);
});

test('a block’s dungeon’s door at seas shut to the character offers nothing, saying why, as its room refuses it', async () => {
  const { game, inner, state, settled } = forest();
  const week = weekOf(state.now);
  const depths = Array.from({ length: 30 }, (_unused, depth) => depth + 1);
  const depth = depths.find((each) => (doors.tract(HUB.id, week, each)?.door?.tier ?? 'normal') !== 'normal');
  const door = depth && doors.tract(HUB.id, week, depth)?.door;
  if (!depth || !door) return assert.fail('a block of Underbough’s forest has a dungeon past Normal');
  inner.into(trek(depth, depth - 1), HUB, null);
  await settled();
  const room = forestRoomName(HUB.id, week, depth);
  const offered = (level: number) => {
    state.foot = { node: { id: room }, held: { gear: { level, prologueDone: false } } };
    return game.uses()?.(door.at[0], door.at[1], () => undefined);
  };
  const young = offered(1);
  assert.equal(young?.idle, true, 'its seas shut at level 1');
  assert.match(young?.under ?? '', /seas open at level (10|20)\.$/);
  assert.deepEqual([offered(30)?.idle, offered(30)?.under], [undefined, undefined], 'open at level 30');
});

test('a block whose ground fails to load after the room’s yes leaves the player where they stand, told so', async () => {
  const { inner, told, entered } = forest();
  inner.doors = {
    tract: doors.tract,
    heights: () => {
      throw new Error('ground of 3 bytes is no whole count of numbers');
    },
  };
  assert.doesNotThrow(() => inner.into(trek(2, 1), HUB, null));
  assert.deepEqual([told, entered.length], [['The next block failed to load. The way stays shut.'], 0]);
});

test('a trip that fails from a block joins the block again, standing the player where its room does', async () => {
  const { game, inner, state, settled, stood } = forest();
  const week = weekOf(state.now);
  assert.equal(game.rejoin(), null, 'outside a block, none');
  inner.into(trek(2, 3), HUB, null);
  await settled();
  state.foot = { node: { id: forestRoomName(HUB.id, week, 2) }, held: { gear: { trek: trek(2, 3) } } };
  inner.block = inner.block && { ...inner.block, came: 'dungeon' };
  await game.rejoin()?.();
  assert.deepEqual(stood(), { room: forestRoomName(HUB.id, week, 2), came: 'back' }, 'come back from the next');
  state.foot = { node: { id: forestRoomName(HUB.id, week, 2) }, held: { gear: { trek: trek(2, 1) } } };
  await game.rejoin()?.();
  assert.equal(stood()?.came, 'in', 'come in by its way in');
  // A Go on the room said yes to that the page had not followed yet: the room swaps the trip back (`trek_step_back`).
  state.foot = { node: { id: forestRoomName(HUB.id, week, 2) }, held: { gear: { trek: trek(3, 2) } } };
  await game.rejoin()?.();
  assert.equal(stood()?.came, 'back', 'the trip swapped back, inside its way on');
});

test('in a block the place’s line names its depth and its hub town’s forest, as the fade names the block', async () => {
  const { game, inner, state, settled } = forest();
  assert.equal(game.placeLine(), null, 'outside a block, none');
  assert.equal(game.hubOf(), null);
  const week = weekOf(state.now);
  inner.into(trek(4, 3), HUB, null);
  await settled();
  state.foot = { node: { id: forestRoomName(HUB.id, week, 4) }, held: {} };
  assert.equal(game.placeLine(), 'Depth 4 · Underbough’s forest');
  assert.equal(game.hubOf(), 'underbough', 'the hub town whose forest it is');
  (inner as unknown as { mission: unknown }).mission = { run: { room: 'the-tally-riders', zone: HUB } };
  state.foot = { node: { id: 'the-tally-riders' }, held: {} };
  assert.equal(game.placeLine(), 'Mission · Underbough’s forest', 'a house’s mission’s block');
});

test('in a block holding a dungeon the land’s map is handed its door and the block’s name; none in one without', async () => {
  const { game, inner, state, settled } = forest();
  assert.equal(game.doorOnMap(), null, 'outside a block, none');
  const week = weekOf(state.now);
  const depths = [1, 2, 3, 4, 5, 6, 7, 8];
  const depth = depths.find((each) => doors.tract(HUB.id, week, each)?.door);
  const tract = depth ? doors.tract(HUB.id, week, depth) : null;
  if (!depth || !tract?.door) return assert.fail('a block of Underbough’s forest has a dungeon');
  inner.into(trek(depth, depth - 1), HUB, null);
  await settled();
  state.foot = { node: { id: forestRoomName(HUB.id, week, depth) }, held: {} };
  assert.deepEqual(game.doorOnMap(), { at: [tract.door.at[0], tract.door.at[1]], name: tract.stop.name });
  const bare = depths.find((each) => doors.tract(HUB.id, week, each)?.door === null);
  if (!bare) return assert.fail('a block of Underbough’s forest has no dungeon');
  inner.into(trek(bare, bare - 1), HUB, null);
  await settled();
  state.foot = { node: { id: forestRoomName(HUB.id, week, bare) }, held: {} };
  assert.equal(game.doorOnMap(), null, 'a block with no dungeon, none');
});

test('in a house’s mission’s block its way in offers Leave, out under the gate as a dungeon’s exit door goes', async () => {
  const { game, state } = forest();
  const mission = MISSIONS.find((each) => each.id === 'stormcallers-2');
  const block = mission && missionBlock(doors, mission, 'the-tally-riders', HUB);
  if (!block) return assert.fail('the house’s second mission’s block is laid');
  (game as unknown as { mission: unknown }).mission = block;
  state.foot = { node: { id: 'the-tally-riders' }, held: {} };
  const [x, y] = block.tract.sites.wayIn.at;
  const offered = game.uses()?.(x, y, () => undefined);
  assert.deepEqual([offered?.words, offered?.at], ['Leave', [x, y]]);
  offered?.run();
  assert.equal(state.left, 1, 'out by the run’s way out');
  const [onX, onY] = block.tract.sites.wayOn.at;
  assert.equal(
    game.uses()?.(onX, onY, () => undefined),
    null,
    'nothing past the trail’s far end',
  );
  assert.deepEqual(game.wayOut(), [x, y], 'the waypoint’s way out');
  state.foot = { node: { id: forestRoomName(HUB.id, weekOf(state.now), 2) }, held: {} };
  assert.equal(game.wayOut(), null, 'outside the mission’s block, none');
});

test("the forest's layer, added to the interface's stack as the game adds it, draws nothing outside a block", () => {
  const { game } = forest();
  const stack = new Stack();
  stack.add(game.layer);
  assert.deepEqual(stack.node({} as never).children, [null]);
});
