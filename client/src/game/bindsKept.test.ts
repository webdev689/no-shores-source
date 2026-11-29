import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { DEFAULTS, type Overrides, rebind } from '../player/binds.ts';
import { LiveBinds } from '../player/input.ts';
import { dialoguePace, setDialoguePace } from '../speech/pace.ts';
import { KEEP_AFTER_MS, KEEP_AGAIN_MS, keepBinds } from './bindsKept.ts';

/** Accounts that keep `kept` for one signed-in player and answer only while `up`; each save they keep is counted. */
function accountsKeeping(kept: Overrides | null) {
  const accounts = { up: false, kept, saves: 0 };
  const link = {
    session: () => Promise.resolve({ id: 'player' } as never),
    binds: () => Promise.resolve(accounts.up ? { binds: accounts.kept } : 'The accounts did not answer.'),
    keepBinds: (binds: unknown) => {
      if (!accounts.up) return Promise.resolve('The accounts did not answer.');
      [accounts.kept, accounts.saves] = [binds as Overrides, accounts.saves + 1];
      return Promise.resolve(null);
    },
  };
  return { accounts, link };
}

/** The timers moved on past a quiet, and the promises they began let settle. */
async function quiet() {
  mock.timers.tick(KEEP_AFTER_MS);
  for (let turn = 0; turn < 10; turn++) await new Promise((settled) => setImmediate(settled));
}

test('binds never read are never saved over: a save waits on a read, and lays what was bound over what was kept', async () => {
  Object.assign(globalThis, { addEventListener: () => undefined });
  mock.timers.enable({ apis: ['setTimeout'] });
  const { accounts, link } = accountsKeeping({ jump: { keys: ['x'] } });
  const page = new LiveBinds();
  await keepBinds(link, page);
  assert.equal(page.now, DEFAULTS, 'the accounts out of reach: the defaults');
  const dodged = rebind(page.now, { id: 'dodge', device: 'keys', place: 0 }, 'h').binds ?? DEFAULTS;
  page.set(dodged);
  await quiet();
  assert.deepEqual([accounts.saves, accounts.kept], [0, { jump: { keys: ['x'] } }], 'nothing saved while unread');
  accounts.up = true;
  page.set(rebind(page.now, { id: 'heal', device: 'keys', place: 0 }, 'j').binds ?? DEFAULTS);
  await quiet();
  await quiet();
  assert.deepEqual(accounts.kept, { jump: { keys: ['x'] }, dodge: { keys: ['h', 'mouse4'] }, heal: { keys: ['j'] } });
  assert.deepEqual([page.now.jump.keys, page.now.dodge.keys, page.now.heal.keys], [['x'], ['h', 'mouse4'], ['j']]);
  mock.timers.reset();
  delete (globalThis as Record<string, unknown>)['addEventListener'];
});

test('a save the accounts did not take is tried again later, so a bind is not lost to one failed save', async () => {
  Object.assign(globalThis, { addEventListener: () => undefined });
  mock.timers.enable({ apis: ['setTimeout'] });
  const { accounts, link } = accountsKeeping({});
  accounts.up = true;
  const page = new LiveBinds();
  await keepBinds(link, page);
  accounts.up = false;
  page.set(rebind(page.now, { id: 'dodge', device: 'keys', place: 0 }, 'h').binds ?? DEFAULTS);
  await quiet();
  assert.equal(accounts.saves, 0, 'the accounts did not take it');
  accounts.up = true;
  mock.timers.tick(KEEP_AGAIN_MS);
  for (let turn = 0; turn < 10; turn++) await new Promise((settled) => setImmediate(settled));
  assert.equal(accounts.saves, 1, 'tried again, and kept');
  assert.deepEqual(accounts.kept, { dodge: { keys: ['h', 'mouse4'] } });
  mock.timers.reset();
  delete (globalThis as Record<string, unknown>)['addEventListener'];
});

test("the dialogue's pace comes with the account, and a pace the player chooses is kept with it", async () => {
  const stored = new Map<string, string>();
  const localStorage = { getItem: (key: string) => stored.get(key) ?? null, setItem: stored.set.bind(stored) };
  Object.assign(globalThis, { addEventListener: () => undefined, localStorage });
  mock.timers.enable({ apis: ['setTimeout'] });
  const sent: unknown[] = [];
  const link = {
    session: () => Promise.resolve({ id: 'player' } as never),
    binds: () => Promise.resolve({ binds: null, pace: 'auto' }),
    keepBinds: (_binds: unknown, pace?: string) => {
      sent.push(pace);
      return Promise.resolve(null);
    },
  };
  await keepBinds(link, new LiveBinds());
  assert.equal(dialoguePace(), 'auto', "the account's pace");
  await quiet();
  assert.deepEqual(sent, [], 'nothing sent back for what the account answered');
  setDialoguePace('click');
  await quiet();
  assert.deepEqual(sent, ['click']);
  mock.timers.reset();
  for (const name of ['addEventListener', 'localStorage']) delete (globalThis as Record<string, unknown>)[name];
});

test("a control bound before the account answers keeps the account's pace; a pace chosen before it stands", async () => {
  const stored = new Map<string, string>();
  const localStorage = { getItem: (key: string) => stored.get(key) ?? null, setItem: stored.set.bind(stored) };
  Object.assign(globalThis, { addEventListener: () => undefined, localStorage });
  mock.timers.enable({ apis: ['setTimeout'] });
  const accounts = { up: false, pace: 'auto' as unknown };
  const link = {
    session: () => Promise.resolve({ id: 'player' } as never),
    binds: () => Promise.resolve(accounts.up ? { binds: null, pace: accounts.pace } : 'The accounts did not answer.'),
    keepBinds: (_binds: unknown, pace?: string) => {
      accounts.pace = pace;
      return Promise.resolve(null);
    },
  };
  setDialoguePace('click');
  const page = new LiveBinds();
  await keepBinds(link, page);
  page.set(rebind(page.now, { id: 'heal', device: 'keys', place: 0 }, 'j').binds ?? DEFAULTS);
  accounts.up = true;
  await quiet();
  await quiet();
  assert.deepEqual([dialoguePace(), accounts.pace], ['auto', 'auto'], "the account's pace, kept");
  mock.timers.reset();
  for (const name of ['addEventListener', 'localStorage']) delete (globalThis as Record<string, unknown>)[name];
});

test('another account signing in brings its own pace, or the default where it kept none', async () => {
  const stored = new Map<string, string>();
  const localStorage = { getItem: (key: string) => stored.get(key) ?? null, setItem: stored.set.bind(stored) };
  let changed = () => {};
  const listen = (_name: string, listener: () => void) => (changed = listener);
  Object.assign(globalThis, { addEventListener: listen, localStorage });
  const who = { id: 'one' };
  const kept: Record<string, unknown> = { one: 'auto', two: null };
  const link = {
    session: () => Promise.resolve({ id: who.id } as never),
    binds: () => Promise.resolve({ binds: null, pace: kept[who.id] }),
    keepBinds: () => Promise.resolve(null),
  };
  setDialoguePace('click');
  await keepBinds(link, new LiveBinds());
  assert.equal(dialoguePace(), 'auto', "the first account's pace");
  who.id = 'two';
  changed();
  for (let turn = 0; turn < 10; turn++) await new Promise((settled) => setImmediate(settled));
  assert.equal(dialoguePace(), 'click', 'the second kept none: the default');
  for (const name of ['addEventListener', 'localStorage']) delete (globalThis as Record<string, unknown>)[name];
});
