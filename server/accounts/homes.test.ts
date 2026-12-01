import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accounts } from './accountsForTests.ts';
import { characters } from './characters.ts';
import type { Db } from './database.ts';
import { dwellingKept, homeOf } from './homes.ts';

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

/** Keeps a change to a home at the accounts as its room does, for an account whose character `holder` holds. */
async function kept(database: Db, account: string, key: string, deal: 'buy' | 'sell' | 'own', more = {}) {
  const holder = `home:${account}`;
  await database
    .prepare(
      'INSERT INTO characters (account_id, holder, held_until) VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET holder = ?2',
    )
    .bind(account, holder, Number.MAX_SAFE_INTEGER)
    .run();
  const space = `home-${key}`;
  const was = (await dwellingKept(database, space))?.txn ?? '';
  const change = { account, holder, body: '{}', vault: '{"aurem":5}', space, rid: crypto.randomUUID(), was };
  const home = { key, deal, paid: 12_000 };
  return characters(
    database,
    () => 1,
    () => Promise.resolve(),
  ).settleDwelling({
    ...change,
    pieces: '[]',
    entry: 'private',
    home,
    ...more,
  });
}

test('a home is bought once: by one account, which owns no other, its character kept in the same batch', async () => {
  const { database, ids } = await world();
  const [ada = '', ben = ''] = [ids['Ada'], ids['Ben']];
  assert.equal(await kept(database, ada, 'west-1', 'buy'), 'kept');
  assert.equal(await kept(database, ben, 'west-1', 'buy'), 'refused', "another's already");
  assert.equal(await kept(database, ada, 'west-2', 'buy'), 'refused', 'one home an account');
  assert.equal(await kept(database, ben, 'north-1', 'buy'), 'refused', 'no such home');
  assert.equal(await homeOf(database, 'west-2'), null);
  const home = await homeOf(database, 'west-1');
  assert.deepEqual({ ...home }, { key: 'west-1', account: ada, owner: 'Ada', entry: 'private', paid: 12_000 });
  const saved = await database.prepare('SELECT body FROM vaults WHERE account_id = ?1').bind(ada).first();
  assert.equal(saved?.['body'], '{"aurem":5}');
  const [one, two] = await Promise.all([kept(database, ben, 'east-4', 'buy'), kept(database, ben, 'east-5', 'buy')]);
  assert.deepEqual([one, two].sort(), ['kept', 'refused'], 'two buys at once: one home');
});

test('only its owner sets who comes in or sells a home, a change kept for a holder that lost the character never is', async () => {
  const { database, ids } = await world();
  const [ada = '', ben = ''] = [ids['Ada'], ids['Ben']];
  assert.equal(await kept(database, ada, 'east-2', 'buy'), 'kept');
  assert.equal(await kept(database, ben, 'east-2', 'own', { entry: 'open' }), 'refused', 'not his');
  assert.equal(await kept(database, ada, 'east-2', 'own', { entry: 'guild' }), 'kept');
  assert.equal((await homeOf(database, 'east-2'))?.entry, 'guild');
  assert.equal(await kept(database, ada, 'east-2', 'own', { was: 'long ago' }), 'refused', 'changed since it was read');
  assert.equal(await kept(database, ben, 'east-2', 'sell'), 'refused', 'not his to sell');
  const lost = await kept(database, ada, 'east-2', 'sell', { holder: 'another room' });
  assert.equal(lost, 'lost', 'another holds her character now');
  assert.equal((await homeOf(database, 'east-2'))?.account, ada, 'nothing of it kept');
  assert.equal(await kept(database, ada, 'east-2', 'sell'), 'kept');
  assert.equal(await homeOf(database, 'east-2'), null);
  assert.equal(await kept(database, ben, 'east-2', 'buy'), 'kept', 'sold, another may buy it');
});

test("the page reads every home owned, each by its owner's name and whether it is the reader's own", async () => {
  const { database, ids, ask, tokens } = await world();
  assert.equal(await kept(database, ids['Ada'] ?? '', 'west-3', 'buy'), 'kept');
  await database.prepare("UPDATE homes SET entry = 'open'").run();
  const seen = await ask('GET', '/v1/homes', undefined, tokens['Ben']);
  assert.equal(seen.status, 200);
  assert.deepEqual(seen.body['homes'], [{ key: 'west-3', owner: 'Ada', entry: 'open', mine: false }]);
  const own = await ask('GET', '/v1/homes', undefined, tokens['Ada']);
  assert.deepEqual(own.body['homes'], [{ key: 'west-3', owner: 'Ada', entry: 'open', mine: true }]);
  assert.equal((await ask('GET', '/v1/homes')).status, 401, 'signed in only');
  // A guest, with no username, may own a home too.
  const guest = (await ask('POST', '/v1/guest')).body['token'] as string;
  const row = await database.prepare('SELECT id FROM accounts WHERE username IS NULL').first<{ id: string }>();
  assert.equal(await kept(database, row?.id ?? '', 'east-4', 'buy'), 'kept');
  const guests = await ask('GET', '/v1/homes', undefined, guest);
  assert.equal(guests.status, 200, 'anyone signed in');
  assert.deepEqual(guests.body['homes'], [
    { key: 'east-4', owner: null, entry: 'private', mine: true },
    { key: 'west-3', owner: 'Ada', entry: 'open', mine: false },
  ]);
});
