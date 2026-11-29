import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accounts } from './accountsForTests.ts';
import { claimHome, homeOf, releaseHome, setHomeEntry } from './homes.ts';

/** Two players with usernames, and their accounts' ids. */
async function world() {
  const made = accounts();
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  for (const name of ['Ada', 'Ben']) {
    const token = (await made.ask('POST', '/v1/guest')).body['token'] as string;
    await made.ask('POST', '/v1/register', { username: name, password: 'long enough' }, token);
    tokens[name] = token;
    const row = await made.deps.database
      .prepare('SELECT id FROM accounts WHERE username = ?1')
      .bind(name)
      .first<{ id: string }>();
    ids[name] = row?.id ?? '';
  }
  return { ...made, tokens, ids, database: made.deps.database };
}

test('a home is claimed once: by one account, which owns no other, and a second claim of it is refused', async () => {
  const { database, ids } = await world();
  const [ada = '', ben = ''] = [ids['Ada'], ids['Ben']];
  assert.equal(await claimHome(database, 'west-1', ada, 12_000, 5), 'claimed');
  assert.equal(await claimHome(database, 'west-1', ben, 12_000, 6), 'taken', "another's already");
  assert.equal(await claimHome(database, 'west-2', ada, 12_000, 7), 'one', 'one home an account');
  assert.equal(await claimHome(database, 'north-1', ben, 12_000, 7), 'taken', 'no such home');
  const home = await homeOf(database, 'west-1');
  assert.deepEqual({ ...home }, { key: 'west-1', account: ada, owner: 'Ada', entry: 'private', paid: 12_000 });
  const [one, two] = await Promise.all([
    claimHome(database, 'east-4', ben, 12_000, 8),
    claimHome(database, 'east-5', ben, 12_000, 8),
  ]);
  assert.deepEqual([one, two].sort(), ['claimed', 'one'], 'two claims at once: one home');
});

test('only its owner sets who comes in or lets a home go, which pays what it cost to its room to give back', async () => {
  const { database, ids } = await world();
  const [ada = '', ben = ''] = [ids['Ada'], ids['Ben']];
  await claimHome(database, 'east-2', ada, 12_000, 5);
  assert.equal(await setHomeEntry(database, 'east-2', ben, 'open'), false, 'not his');
  assert.equal(await setHomeEntry(database, 'east-2', ada, 'everyone'), false, 'no such entry');
  assert.equal(await setHomeEntry(database, 'east-2', ada, 'guild'), true);
  assert.equal((await homeOf(database, 'east-2'))?.entry, 'guild');
  assert.equal(await releaseHome(database, 'east-2', ben), null, 'not his to sell');
  assert.equal(await releaseHome(database, 'east-2', ada), 12_000);
  assert.equal(await homeOf(database, 'east-2'), null);
  assert.equal(await releaseHome(database, 'east-2', ada), null, 'once');
  assert.equal(await claimHome(database, 'east-2', ben, 12_000, 9), 'claimed', 'sold, another may buy it');
});

test("the page reads every home owned, each by its owner's name and whether it is the reader's own", async () => {
  const { database, ids, ask, tokens } = await world();
  await claimHome(database, 'west-3', ids['Ada'] ?? '', 12_000, 5);
  await setHomeEntry(database, 'west-3', ids['Ada'] ?? '', 'open');
  const seen = await ask('GET', '/v1/homes', undefined, tokens['Ben']);
  assert.equal(seen.status, 200);
  assert.deepEqual(seen.body['homes'], [{ key: 'west-3', owner: 'Ada', entry: 'open', mine: false }]);
  const own = await ask('GET', '/v1/homes', undefined, tokens['Ada']);
  assert.deepEqual(own.body['homes'], [{ key: 'west-3', owner: 'Ada', entry: 'open', mine: true }]);
  assert.equal((await ask('GET', '/v1/homes')).status, 401, 'signed in only');
});
