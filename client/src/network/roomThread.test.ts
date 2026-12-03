import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import layout from '../../../content/world/layout.json' with { type: 'json' };
import { LocalRoom } from './localRoom.ts';
import type { GearMessage, Snapshot } from './roomConnection.ts';
import { type FromRooms, serveRooms, type ToRooms } from './roomServe.ts';
import { roomPort, RoomThread } from './roomThread.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
const layoutText = JSON.stringify(layout);

/** The worker as a thread is: each word crossing a task later, copied as a message is (the module shared, as a
 *  worker shares it). */
function joinedPort(): void {
  let toGame: (said: FromRooms) => void = () => undefined;
  const serve = serveRooms((said) => setTimeout(() => toGame(structuredClone(said))));
  roomPort({
    post: (told: ToRooms) => setTimeout(() => serve(told.kind === 'open' ? told : structuredClone(told))),
    hear: (heard) => (toGame = heard),
    fail: () => undefined,
  });
}
const settled = () => new Promise((done) => setTimeout(done, 5));
/** Until `done` holds, or a second has passed: a thread's words arrive tasks later, later still on a busy machine. */
async function until(done: () => boolean): Promise<void> {
  for (let waited = 0; !done() && waited < 1000; waited += 5) await settled();
}

test('a sea in the rooms’ worker sends the same snapshots as the same sea in the page', async (context) => {
  context.mock.method(Date, 'now', () => Date.UTC(2026, 10, 21, 12, 0, 0));
  joinedPort();
  const [here, there]: Snapshot[][] = [[], []];
  const [geared, gearedThere]: GearMessage[][] = [[], []];
  const page = LocalRoom.openSea(
    compiled,
    layoutText,
    (snapshot) => here.push(snapshot),
    42,
    [],
    0,
    (gear) => geared.push(gear),
  );
  const worker = await RoomThread.openSea(
    compiled,
    layoutText,
    (snapshot) => there.push(snapshot),
    42,
    [],
    0,
    (gear) => gearedThere.push(gear),
  );
  assert.deepEqual([worker.player, worker.epoch], [page.player, page.epoch]);
  for (let frame = 0; frame < 10; frame++) {
    page.pump(0.05);
    worker.pump(0.05);
    await settled();
  }
  await until(() => there.length >= here.length && gearedThere.length >= geared.length);
  assert.ok(here.length > 0, 'the sea ticked');
  assert.deepEqual(there, here, 'tick for tick');
  assert.deepEqual(gearedThere, geared, 'and each word on the gear, if it says any');
  assert.deepEqual([worker.trim, worker.arms, worker.arts], [page.trim, page.arms, page.arts]);
  assert.equal(await worker.isleWord(1), page.isleWord(1), 'its word on an island too');
  worker.close();
  worker.pump(1);
  await settled();
  assert.equal(there.length, here.length, 'let go, it sends no more');
});

/** A node's file as the bake writes it: a glade 100 m square round its spawn, on land 10 m up. */
function glade(): string {
  const grid = (value: number) => ({
    ...{ width: 4, height: 4, left_m: -2000, top_m: -2000, cell_m: 1000, first_column: 0, first_row: 0 },
    data: Array<number>(16).fill(value),
  });
  const layers = { land: grid(10), lake_level: Array<number>(16).fill(0), rivers: [], roads: [], towns: [] };
  const ground = { ...layers, coast: grid(5000), across: grid(-50), pads: [], seed: 7 };
  const ring = [
    [-50, -50],
    [50, -50],
    [50, 50],
    [-50, 50],
  ];
  return JSON.stringify({
    id: 'glade',
    kind: 'social',
    ring,
    spawns: [[0, 0]],
    bounds: [-150, -150, 150, 150],
    boxes: [],
    ground,
  });
}

test("a node's room in the worker keeps the player's gear as the same room in the page does", async () => {
  joinedPort();
  const page = LocalRoom.openNode(compiled, glade(), () => undefined);
  const worker = await RoomThread.openNode(compiled, glade(), () => undefined);
  for (let frame = 0; frame < 10; frame++) {
    page.pump(0.05);
    worker.pump(0.05);
    await settled();
  }
  assert.ok(page.trim ?? page.arms ?? page.arts, 'the room said the gear');
  assert.deepEqual([worker.trim, worker.arms, worker.arts], [page.trim, page.arms, page.arts]);
  worker.close();
});

/** A patrol zone on Saltmere's island, 400 m square round its spawns, on level land 10 m up. */
function patrol(): string {
  const node = JSON.parse(glade()) as Record<string, unknown>;
  const ring = [
    [-200, -200],
    [200, -200],
    [200, 200],
    [-200, 200],
  ];
  const spawns = [
    [0, 180],
    [15, 185],
  ];
  return JSON.stringify({ ...node, id: 'downs', kind: 'patrol', continent: 'continent-1', ring, spawns });
}

/** The levels of the foes in the first snapshot that holds any. */
const levels = (snapshots: readonly Snapshot[]) =>
  (snapshots.find((snapshot) => snapshot.foes.length > 0)?.foes ?? []).map((foe) => foe.level);

test("a patrol played alone stands its garrison at the voyage's seas, as the server's room does", async () => {
  joinedPort();
  const [normal, elite, worker]: Snapshot[][] = [[], [], []];
  const plain = LocalRoom.openNode(compiled, patrol(), (snapshot) => normal.push(snapshot));
  const raised = LocalRoom.openNode(compiled, patrol(), (snapshot) => elite.push(snapshot), false, { seas: 1 });
  const thread = await RoomThread.openNode(compiled, patrol(), (snapshot) => worker.push(snapshot), false, {
    seas: 1,
  });
  for (let frame = 0; frame < 4; frame++) {
    plain.pump(0.05);
    raised.pump(0.05);
    thread.pump(0.05);
    await settled();
  }
  await until(() => levels(worker).length > 0);
  const plainLevels = levels(normal);
  assert.ok(plainLevels.length > 0, 'the garrison stands');
  const raisedEach = levels(elite).every((level, index) => level > (plainLevels[index] ?? level));
  assert.ok(raisedEach && levels(elite).length === plainLevels.length, 'each foe raised at the elite seas');
  assert.deepEqual(levels(worker), levels(elite), "the worker's room as the page's");
  thread.close();
});

test("a patrol's dungeon played alone stands at the voyage's seas too, as the server's room does", async () => {
  joinedPort();
  const [normal, elite]: Snapshot[][] = [[], []];
  const plain = LocalRoom.openDungeon(compiled, patrol(), 0, (snapshot) => normal.push(snapshot));
  const raised = await RoomThread.openDungeon(compiled, patrol(), 0, (snapshot) => elite.push(snapshot), undefined, 1);
  for (let frame = 0; frame < 4; frame++) {
    plain.pump(0.05);
    raised.pump(0.05);
    await settled();
  }
  await until(() => levels(elite).length > 0);
  const plainLevels = levels(normal);
  assert.ok(plainLevels.length > 0, "the dungeon's garrison stands");
  const raisedEach = levels(elite).every((level, index) => level > (plainLevels[index] ?? level));
  assert.ok(raisedEach && levels(elite).length === plainLevels.length, 'each foe raised at the elite seas');
  raised.close();
});

test('a room that cannot open says why, and the game hears it as a failed opening', async () => {
  joinedPort();
  await assert.rejects(
    RoomThread.openNode(compiled, '{"not":"a node"}', () => undefined),
    /not one a room can stand on/,
  );
});

test('a word asked of a room let go before it answers is answered with none, never left waiting', async () => {
  joinedPort();
  const sea = await RoomThread.openSea(compiled, layoutText, () => undefined, 42);
  const asked = sea.isleWord(1);
  sea.close();
  assert.equal(await asked, '');
});

test('a room that fails in the worker is lost, why said, and what it was asked is answered', async () => {
  joinedPort();
  const node = await RoomThread.openNode(compiled, glade(), () => undefined);
  const asked = node.isleWord(1);
  // Bytes no input can be read from: the room's door throws on them in the worker.
  node.send(undefined as unknown as Uint8Array<ArrayBuffer>);
  // The worker's word comes back by message, later under a full check's load than one wait: wait for it, two seconds
  // at most.
  for (let waited = 0; !node.lost && waited < 400; waited++) await settled();
  assert.ok(node.lost, 'the room is lost');
  assert.equal(await asked, '');
  assert.equal(await node.isleWord(1), '', 'and asked again, answers none');
});

test('a rooms worker that fails loses every room and refuses every opening still waiting', async () => {
  let fail: (reason: string) => void = () => undefined;
  roomPort({ post: () => undefined, hear: () => undefined, fail: (failed) => (fail = failed) });
  const opening = RoomThread.openNode(compiled, glade(), () => undefined);
  fail('the worker could not start');
  await assert.rejects(opening, /the worker could not start/);
});

test('a rooms worker that failed refuses every later opening at once, saying why', async () => {
  let fail: (reason: string) => void = () => undefined;
  roomPort({ post: () => undefined, hear: () => undefined, fail: (failed) => (fail = failed) });
  fail('the worker could not start');
  const late = RoomThread.openNode(compiled, glade(), () => undefined);
  const hung = new Promise((unused, reject) => setTimeout(() => reject(new Error('still waiting')), 50));
  await assert.rejects(Promise.race([late, hung]), /the worker could not start/);
});

test('a room asked after its worker failed is answered none at once, never left waiting', async () => {
  let fail: (reason: string) => void = () => undefined;
  let toGame: (said: FromRooms) => void = () => undefined;
  let alive = true;
  const serve = serveRooms((said) => setTimeout(() => toGame(structuredClone(said))));
  roomPort({
    post: (told: ToRooms) => alive && setTimeout(() => serve(told.kind === 'open' ? told : structuredClone(told))),
    hear: (heard) => (toGame = heard),
    fail: (failed) => (fail = failed),
  });
  const sea = await RoomThread.openSea(compiled, layoutText, () => undefined, 42);
  alive = false;
  fail('the worker stopped');
  const hung = new Promise((unused, reject) => setTimeout(() => reject(new Error('still waiting')), 200));
  assert.equal(await Promise.race([sea.isleWord(1), hung]), '');
});

test('a passage zone played alone is carried into with the ammunition full, but not the zone left and joined again', (context) => {
  const fills: boolean[] = [];
  const zone = {
    player: 1,
    epoch: 0,
    keptCharacter: () => '{}',
    restore: (kept: string, fill: boolean) => fills.push(fill),
  };
  context.mock.method(LocalRoom, 'openPassage', () => zone);
  const serve = serveRooms(() => undefined);
  const ask = (number: number, minute: number) =>
    JSON.stringify({ island: 'continent-1', week: 2900, zone: number, route: 'public', minute });
  // In from the patrol zone, which carries nothing played alone; on to zone 12, back into 4 as a way out failed, on.
  for (const [id, number, minute] of [
    [1, 4, 1],
    [2, 12, 2],
    [3, 12, 3],
    [4, 4, 4],
  ]) {
    serve({ kind: 'open', id, module: compiled, opening: { how: 'passage', ask: ask(number, minute) } });
    serve({ kind: 'close', id });
  }
  assert.deepEqual(fills, [true, false, true]);
});
