import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Breach, breachHeard } from './breach.ts';
import type { Keeper } from './keeping.ts';
import type { RoomDoor } from './roomDoor.ts';
import { WALL_STANDS, throatGate, wallRuns } from './hollow.ts';
import { startRoomDoor } from './roomDoor.ts';
import { readFileSync } from 'node:fs';

const THROAT = 'node-saltworm-warrens--worms-throat--run-k3j4h5g6';

test('the Throat lies behind its own Warrens run, by its instance, and no other room is behind a wall', () => {
  assert.deepEqual(wallRuns(THROAT), [
    'node-saltworm-warrens--elite--run-k3j4h5g6',
    'node-saltworm-warrens--elite--sea--run-k3j4h5g6',
  ]);
  assert.deepEqual(wallRuns('node-saltworm-warrens--elite--run-k3j4h5g6'), []);
  assert.equal(
    throatGate('node-saltworm-warrens--elite--run-k3j4h5g6', async () => true),
    null,
  );
});

test('the Throat lets in only the company of the run behind it whose wall gave way', async () => {
  // Each Warrens run's room as it answers (`hollowLets`): this Throat's run has opened its wall to account-a alone.
  const opened = new Map([['node-saltworm-warrens--elite--run-k3j4h5g6', new Set(['account-a'])]]);
  const asked: string[] = [];
  const gate = throatGate(THROAT, async (run, account) => {
    asked.push(run);
    return opened.get(run)?.has(account) ?? false;
  });
  assert.ok(gate);
  assert.equal(await gate('account-a'), '', 'its company, the wall opened: let in');
  assert.equal(await gate('account-b'), WALL_STANDS, "another run's player: refused");
  const standing = throatGate(THROAT, async () => false);
  assert.equal(await standing?.('account-a'), WALL_STANDS, 'the wall standing: refused');
  assert.ok(
    asked.every((run) => wallRuns(THROAT).includes(run)),
    'only its own run is asked',
  );
  // Once let in, an account is let in again however its Warrens run's room stands since: its company all inside, the
  // Warrens room may have closed, and a page reloaded joins the Throat afresh.
  opened.set('node-saltworm-warrens--elite--run-k3j4h5g6', new Set(['account-c']));
  assert.equal(await gate('account-c'), '');
  opened.clear();
  assert.equal(await gate('account-c'), '', 'a rejoin after the Warrens run is gone');
  const failing = throatGate(THROAT, () => Promise.reject(new Error('the run is gone')));
  assert.equal(await failing?.('account-a'), WALL_STANDS, 'a run that cannot answer lets no one in');
});

test("a Warrens run's room answers for its wall through the room door", (context) => {
  let module: WebAssembly.Module;
  try {
    module = new WebAssembly.Module(readFileSync('target/wasm32-unknown-unknown/release/room_wasm.wasm'));
  } catch {
    return context.skip('room_wasm.wasm is not built: run `npm run wasm`');
  }
  const room = startRoomDoor(module);
  // A room that is no Warrens run lets no one through a wall it has not.
  assert.equal(room.hollowLets('account-a'), false);
});

test("a Throat's host asks its Warrens run's room through the rooms' word, and lets in whom that room says", async () => {
  // The Warrens run's room, its wall opened to account-a's company, saying yes once an account (`hollow_lets`).
  const through = new Set<string>();
  const warrens = {
    hollowLets: (account: string) => account === 'account-a' && !through.has(account) && !!through.add(account),
    minute: () => undefined,
  } as unknown as RoomDoor;
  const asked: string[] = [];
  let gate: ((account: string) => Promise<string>) | null = null;
  const keeper = {
    behindGate(shut: (account: string) => Promise<string>) {
      gate = shut;
      return this;
    },
    arrivingLaunched() {
      return this;
    },
  } as unknown as Keeper;
  const room = { breachKept: () => 'null' } as unknown as Pick<RoomDoor, 'breachKept'>;
  const breach = new Breach(THROAT, {
    room: room as never,
    zone: (name) => ({
      breachWord: async (kind, text) => (asked.push(name), breachHeard(warrens, kind, text, 0)),
    }),
    launched: async () => false,
  });
  breach.keep(keeper);
  assert.ok(gate, 'the Throat keeps a gate');
  const shut = gate as (account: string) => Promise<string>;
  assert.equal(await shut('account-a'), '', 'its company let in');
  assert.equal(await shut('account-a'), '', 'and again on a rejoin, without asking the run');
  assert.equal(await shut('account-b'), WALL_STANDS, 'another refused');
  assert.equal(asked.filter((name) => name === 'node-saltworm-warrens--elite--run-k3j4h5g6').length, 2);
});
