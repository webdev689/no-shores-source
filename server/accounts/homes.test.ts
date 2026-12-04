import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { accounts } from './accountsForTests.ts';
import { characters } from './characters.ts';
import type { Db } from './database.ts';
import { dwellingKept, homeOf } from './homes.ts';

/** Three players with usernames, and their accounts' ids. */
async function world() {
  const made = accounts();
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  for (const name of ['Ada', 'Ben', 'Cal']) {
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

/** Keeps a change to a home (its house's key and its own id) at the accounts as its room does, for an account whose
 *  character `holder` holds. */
async function kept(database: Db, account: string, where: string, deal: 'buy' | 'sell' | 'own', more = {}) {
  const [key = '', id = ''] = where.split('/');
  const holder = `home:${account}`;
  await database
    .prepare(
      'INSERT INTO characters (account_id, holder, held_until) VALUES (?1, ?2, ?3) ON CONFLICT DO UPDATE SET holder = ?2',
    )
    .bind(account, holder, Number.MAX_SAFE_INTEGER)
    .run();
  const space = `home-${key}-${id}`;
  const was = (await dwellingKept(database, space))?.txn ?? '';
  const change = { account, holder, body: '{}', vault: '{"aurem":5}', space, rid: crypto.randomUUID(), was };
  const home = { key, id, deal, paid: 12_000 };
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

/** A home's own id, as the page mints it: sixteen hex digits, the same for the same `name` here. */
const id = (name: string) =>
  [...name]
    .map((letter) => letter.charCodeAt(0).toString(16))
    .join('')
    .padEnd(16, '0');

test('anyone may buy any house, each owner their own home behind its door; one home an account, in either town', async () => {
  const { database, ids } = await world();
  const [ada = '', ben = '', cal = ''] = [ids['Ada'], ids['Ben'], ids['Cal']];
  assert.equal(await kept(database, ada, `west-1/${id('ada')}`, 'buy'), 'kept');
  assert.equal(await kept(database, ben, `west-1/${id('ben')}`, 'buy'), 'kept', 'the same house, his own home in it');
  assert.equal(await kept(database, cal, `west-1/${id('ada')}`, 'buy'), 'refused', "another's home");
  assert.equal(await kept(database, ada, `west-2/${id('ada2')}`, 'buy'), 'refused', 'one home an account');
  assert.equal(await kept(database, ada, `villa-5/${id('ada3')}`, 'buy'), 'refused', 'in either town');
  assert.equal(await kept(database, cal, `north-1/${id('cal')}`, 'buy'), 'refused', 'no such house');
  assert.equal(await kept(database, cal, `villa-32/${id('cal')}`, 'buy'), 'refused', 'no such house in Underbough');
  const elsewhere = { space: `home-west-6-${id('cal')}` };
  assert.equal(
    await kept(database, cal, `west-5/${id('cal')}`, 'buy', elsewhere),
    'refused',
    "its room another house's",
  );
  assert.equal(await homeOf(database, id('ada2')), null);
  const unmarked = await database.prepare("SELECT COUNT(*) AS rows FROM dwellings WHERE txn = ''").first();
  assert.equal(unmarked?.['rows'], 0, 'a buy refused keeps no room behind');
  const home = await homeOf(database, id('ada'));
  const owned = { key: 'west-1', id: id('ada'), account: ada, owner: 'Ada', entry: 'private', paid: 12_000 };
  assert.deepEqual({ ...home }, owned);
  const saved = await database.prepare('SELECT body FROM vaults WHERE account_id = ?1').bind(ada).first();
  assert.equal(saved?.['body'], '{"aurem":5}');
  const [one, two] = await Promise.all([
    kept(database, cal, `east-4/${id('cy1')}`, 'buy'),
    kept(database, cal, `villa-4/${id('cy2')}`, 'buy'),
  ]);
  assert.deepEqual([one, two].sort(), ['kept', 'refused'], 'two buys at once: one home');
});

test('only its owner sets who comes in or sells a home, a change kept for a holder that lost the character never is', async () => {
  const { database, ids } = await world();
  const [ada = '', ben = ''] = [ids['Ada'], ids['Ben']];
  const hers = `east-2/${id('ada')}`;
  assert.equal(await kept(database, ada, hers, 'buy'), 'kept');
  assert.equal(await kept(database, ben, hers, 'own', { entry: 'open' }), 'refused', 'not his');
  const dearer = { space: `home-villa-4-${id('ada')}` };
  assert.equal(await kept(database, ada, `villa-4/${id('ada')}`, 'own'), 'refused', 'her id behind another door');
  assert.equal(await kept(database, ada, hers, 'own', dearer), 'refused', "its room another house's");
  assert.equal(await kept(database, ada, `villa-4/${id('ada')}`, 'sell', dearer), 'refused', 'nor sold from there');
  assert.equal(await kept(database, ada, hers, 'own', { entry: 'guild' }), 'kept');
  assert.equal((await homeOf(database, id('ada')))?.entry, 'guild');
  assert.equal(await kept(database, ada, hers, 'own', { was: 'long ago' }), 'refused', 'changed since it was read');
  assert.equal(await kept(database, ben, hers, 'sell'), 'refused', 'not his to sell');
  const lost = await kept(database, ada, hers, 'sell', { holder: 'another room' });
  assert.equal(lost, 'lost', 'another holds her character now');
  assert.equal((await homeOf(database, id('ada')))?.account, ada, 'nothing of it kept');
  assert.equal(await kept(database, ada, hers, 'sell'), 'kept');
  assert.equal(await homeOf(database, id('ada')), null);
  assert.equal(await kept(database, ada, `villa-7/${id('ada again')}`, 'buy'), 'kept', 'sold, she may buy another');
});

test("a house's door names the reader's own home and the homes behind it whose owners let them in", async () => {
  const { database, ids, ask, tokens } = await world();
  const [ada = '', ben = '', cal = ''] = [ids['Ada'], ids['Ben'], ids['Cal']];
  for (const [account, where] of [
    [ada, `villa-3/${id('ada')}`],
    [ben, `villa-3/${id('ben')}`],
    [cal, `west-2/${id('cal')}`],
  ] as const)
    assert.equal(await kept(database, account, where, 'buy'), 'kept');
  const door = async (key: string, name: string) =>
    (await ask('GET', `/v1/homes/${key}`, undefined, tokens[name])).body;
  const ben3 = { key: 'villa-3', id: id('ben') };
  assert.deepEqual(await door('villa-3', 'Ben'), { own: ben3, homes: [] }, "his own, and Ada's shut");
  assert.deepEqual(await door('villa-3', 'Cal'), { own: { key: 'west-2', id: id('cal') }, homes: [] });
  await database.prepare("UPDATE homes_owned SET entry = 'open' WHERE account_id = ?1").bind(ada).run();
  const ada3 = { key: 'villa-3', id: id('ada') };
  assert.deepEqual(await door('villa-3', 'Ada'), { own: ada3, homes: [] }, 'her own not among those she visits');
  assert.deepEqual(await door('villa-3', 'Ben'), { own: ben3, homes: [{ id: id('ada'), owner: 'Ada' }] });
  await database.prepare("UPDATE homes_owned SET entry = 'company' WHERE account_id = ?1").bind(ben).run();
  await database.prepare("INSERT INTO companies (id, leader_id, created_at) VALUES ('crew', ?1, 0)").bind(cal).run();
  const join = database.prepare(
    "INSERT INTO company_members (account_id, company_id, joined_at) VALUES (?1, 'crew', 0)",
  );
  await join.bind(cal).run();
  const seenByCal = [{ id: id('ada'), owner: 'Ada' }];
  assert.deepEqual((await door('villa-3', 'Cal'))['homes'], seenByCal, 'not of his company yet');
  await join.bind(ben).run();
  const both = [
    { id: id('ben'), owner: 'Ben' },
    { id: id('ada'), owner: 'Ada' },
  ]; // his company's first
  assert.deepEqual((await door('villa-3', 'Cal'))['homes'], both, 'of his company');
  await database.prepare("UPDATE homes_owned SET entry = 'guild' WHERE account_id = ?1").bind(ben).run();
  assert.deepEqual((await door('villa-3', 'Cal'))['homes'], seenByCal, 'not of his guild');
  await database
    .prepare("INSERT INTO guilds (id, name, name_key, tag, tag_key, created_at) VALUES ('g', 'G', 'g', 'G', 'g', 0)")
    .run();
  const enlist = database.prepare(
    "INSERT INTO guild_members (account_id, guild_id, rank, joined_at) VALUES (?1, 'g', 0, 0)",
  );
  await enlist.bind(ben).run();
  await enlist.bind(cal).run();
  assert.deepEqual((await door('villa-3', 'Cal'))['homes'], both, 'of his guild');
  assert.equal((await ask('GET', '/v1/homes/villa-32', undefined, tokens['Cal'])).status, 404, 'no such house');
  assert.equal((await ask('GET', '/v1/homes/villa-3')).status, 401, 'signed in only');
  // A guest, with no username, may own a home too.
  const guest = (await ask('POST', '/v1/guest')).body['token'] as string;
  const guests = await ask('GET', '/v1/homes/villa-3', undefined, guest);
  assert.deepEqual(guests.body, { own: null, homes: [{ id: id('ada'), owner: 'Ada' }] }, 'anyone signed in');
});

test("a door lists at most eight homes, its company's first, then its friends', then its guild's, then by name", async () => {
  const { database, ask, tokens } = await world();
  const names = ['Ana', 'Bea', 'Cyd', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ivy', 'Joe', 'Kai'];
  const ids: Record<string, string> = {};
  for (const name of names) {
    ids[name] = crypto.randomUUID();
    await database
      .prepare('INSERT INTO accounts (id, username, created_at) VALUES (?1, ?2, 0)')
      .bind(ids[name], name)
      .run();
  }
  const zed = (await database.prepare("SELECT id FROM accounts WHERE username = 'Cal'").first<{ id: string }>())?.id;
  for (const name of names) {
    assert.equal(await kept(database, ids[name] ?? '', `villa-3/${id(name)}`, 'buy'), 'kept');
    await database.prepare("UPDATE homes_owned SET entry = 'open' WHERE account_id = ?1").bind(ids[name]).run();
  }
  const [kai, joe, ivy] = [ids['Kai'], ids['Joe'], ids['Ivy']];
  await database.prepare("UPDATE homes_owned SET entry = 'company' WHERE account_id = ?1").bind(kai).run();
  await database.prepare("INSERT INTO companies (id, leader_id, created_at) VALUES ('crew', ?1, 0)").bind(zed).run();
  for (const member of [zed, kai])
    await database
      .prepare("INSERT INTO company_members (account_id, company_id, joined_at) VALUES (?1, 'crew', 0)")
      .bind(member)
      .run();
  await database
    .prepare('INSERT INTO friends (asker_id, asked_id, accepted, created_at) VALUES (?1, ?2, 1, 0)')
    .bind(joe, zed)
    .run();
  await database.prepare("UPDATE homes_owned SET entry = 'guild' WHERE account_id = ?1").bind(ivy).run();
  await database
    .prepare("INSERT INTO guilds (id, name, name_key, tag, tag_key, created_at) VALUES ('g', 'G', 'g', 'G', 'g', 0)")
    .run();
  for (const member of [zed, ivy])
    await database
      .prepare("INSERT INTO guild_members (account_id, guild_id, rank, joined_at) VALUES (?1, 'g', 0, 0)")
      .bind(member)
      .run();
  const listed = (await ask('GET', '/v1/homes/villa-3', undefined, tokens['Cal'])).body['homes'] as { owner: string }[];
  const owners = listed.map((home) => home.owner);
  assert.deepEqual(owners, ['Kai', 'Joe', 'Ivy', 'Ana', 'Bea', 'Cyd', 'Dee', 'Eli'], 'eleven let Cal in; eight shown');
});

// Before its deploy the accounts' old code serves for a minute over the migrated tables: had the new table kept the old
// name, that code would read a home's moved pieces as none, and keep a sale or pieces of it under the old room's name.
test("the old code, serving the minute between the migration and the accounts' deploy, finds no table of homes", () => {
  const sqlite = new DatabaseSync(':memory:');
  const folder = new URL('migrations/', import.meta.url);
  const names = readdirSync(folder)
    .filter((each) => each.endsWith('.sql'))
    .sort();
  for (const name of names) sqlite.exec(readFileSync(new URL(name, folder), 'utf8'));
  assert.throws(() => sqlite.prepare('SELECT account_id FROM homes WHERE key = ?1').get('west-3'), /no such table/);
});

test("the migration gives each home owned its own id behind its house's door, its pieces kept, a sold one's let go", () => {
  const sqlite = new DatabaseSync(':memory:');
  const folder = new URL('migrations/', import.meta.url);
  const names = readdirSync(folder)
    .filter((each) => each.endsWith('.sql'))
    .sort();
  const owners = names.findIndex((each) => each.endsWith('_homes_owners.sql'));
  for (const name of names.slice(0, owners)) sqlite.exec(readFileSync(new URL(name, folder), 'utf8'));
  for (const account of ['ada', 'ben'])
    sqlite.prepare('INSERT INTO accounts (id, username, created_at) VALUES (?, ?, 0)').run(account, account);
  const home = sqlite.prepare('INSERT INTO homes (key, account_id, entry, paid, bought_at) VALUES (?, ?, ?, 12000, 5)');
  home.run('west-3', 'ada', 'open');
  home.run('east-1', 'ben', 'private');
  const dwelling = sqlite.prepare('INSERT INTO dwellings (space, pieces, txn) VALUES (?, ?, ?)');
  dwelling.run('home-west-3', '[{"piece":"bed"}]', 'last');
  dwelling.run('home-east-9', '[]', 'sold');
  dwelling.run(`cabin-${'a'.repeat(32)}`, '[{"piece":"crate"}]', 'aboard');
  sqlite.exec(readFileSync(new URL(names[owners] ?? '', folder), 'utf8'));
  const homes = sqlite
    .prepare('SELECT id, key, account_id, entry, paid, bought_at FROM homes_owned ORDER BY key')
    .all();
  assert.deepEqual(
    homes.map(({ id: _id, ...kept }) => kept),
    [
      { key: 'east-1', account_id: 'ben', entry: 'private', paid: 12000, bought_at: 5 },
      { key: 'west-3', account_id: 'ada', entry: 'open', paid: 12000, bought_at: 5 },
    ],
  );
  assert.ok(
    homes.every((each) => /^[0-9a-f]{16}$/.test(String(each['id']))),
    'each its own id',
  );
  const ownId = String(homes[1]?.['id']);
  const spaces = sqlite.prepare('SELECT space, pieces, txn FROM dwellings ORDER BY space').all();
  assert.deepEqual(
    spaces.map((row) => ({ ...row })),
    [
      { space: `cabin-${'a'.repeat(32)}`, pieces: '[{"piece":"crate"}]', txn: 'aboard' },
      { space: `home-west-3-${ownId}`, pieces: '[{"piece":"bed"}]', txn: 'last' },
    ],
  );
});
