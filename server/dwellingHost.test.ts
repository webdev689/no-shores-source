// A home's and a cabin's host through a real room and real accounts: a home bought once, a batch settled on its
// owner and kept whole or refused whole, Aurem never past the most held, and its door open only to whom it lets in.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { accounts } from './accounts/accountsForTests.ts';
import { characters } from './accounts/characters.ts';
import { claimHome, homeOf, setHomeEntry } from './accounts/homes.ts';
import { DwellingHost, accountOfKey, openDwelling } from './dwellingHost.ts';
import { type RoomDoor, startRoomDoor } from './roomDoor.ts';
import { HOME_PRICE } from '../client/src/game/decor/dwellings.ts';
import { decorPrice } from '../client/src/game/decor/decorLaw.ts';
import { cataloguePiece } from '../client/src/game/decor/catalogue.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** Accounts for Ada, Ben and Cy, Ada and Ben in one company. */
async function people() {
  const made = accounts();
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  for (const name of ['Ada', 'Ben', 'Cy']) {
    const token = (await made.ask('POST', '/v1/guest')).body['token'] as string;
    await made.ask('POST', '/v1/register', { username: name, password: 'long enough' }, token);
    tokens[name] = token;
    const row = await made.deps.database
      .prepare('SELECT id FROM accounts WHERE username = ?1')
      .bind(name)
      .first<{ id: string }>();
    ids[name] = row?.id ?? '';
  }
  await made.ask('POST', '/v1/social/company/invite', { name: 'Ben' }, tokens['Ada']);
  await made.ask('POST', '/v1/social/company/accept', { name: 'Ada' }, tokens['Ben']);
  const kept = characters(
    made.deps.database,
    () => made.clock.now,
    () => Promise.resolve(),
  );
  return { database: made.deps.database, ids, kept };
}

/** A dwelling's room opened with its host, its storage a map, the words each player is sent kept, and players to
 *  join holding so much Aurem and furniture. */
async function opened(name: string, kept: Awaited<ReturnType<typeof people>>['kept'], failing = false) {
  const room = startRoomDoor(compiled);
  const stored = new Map<string, unknown>();
  const storage = {
    get: <T>(key: string) => Promise.resolve(stored.get(key) as T | undefined),
    put: (key: string, value: unknown) =>
      failing ? Promise.reject(new Error('storage down')) : Promise.resolve(void stored.set(key, value)),
  };
  const told = new Map<number, unknown[]>();
  const send = (player: number, words: string) => told.set(player, [...(told.get(player) ?? []), JSON.parse(words)]);
  const host = await openDwelling({ name, room, accounts: kept, storage, send, saveNow: () => Promise.resolve(true) });
  assert.ok(host, `${name} opens`);
  const join = (account: string, aurem: number, furniture: Record<string, number> = {}) => {
    const player = room.join();
    const body = JSON.parse(room.kitted()) as { materials: { aurem: number }; furniture?: object };
    Object.assign(body, { furniture });
    body.materials.aurem = aurem;
    assert.ok(room.restoreJoined(player, JSON.stringify(body), null), 'the character given');
    host.owned(player, account);
    return player;
  };
  const said = (player: number) => (told.get(player) ?? []) as Record<string, unknown>[];
  /** The last answer a player was sent, and the last the dwelling was shown them. */
  const last = (player: number) =>
    said(player)
      .filter((words) => !('dwelling' in words))
      .at(-1);
  const view = (player: number) =>
    said(player)
      .filter((words) => 'dwelling' in words)
      .at(-1)?.['dwelling'];
  return { room, host, stored, join, last, view };
}

const aurem = (room: RoomDoor, player: number) => room.dwellingPurse(player)?.aurem;
const chair = { id: 'chair001', piece: 'chair', x: 2, y: 3, z: 0, turn: 0, size: 1 };

test('a home is bought once at its door, its price settled on the buyer, and none buys a second', async () => {
  const { database, ids, kept } = await people();
  const { room, host, join, last, view } = await opened('home-west-2', kept);
  const ada = join(ids['Ada'] ?? '', 20_000);
  const ben = join(ids['Ben'] ?? '', 20_000);
  assert.equal((view(ada) as { owned: boolean }).owned, false, 'no one owns it yet');
  await host.heard(ada, JSON.stringify({ buy: true }));
  assert.deepEqual(last(ada), { done: 'buy' });
  assert.equal(aurem(room, ada), 20_000 - HOME_PRICE);
  assert.equal((await homeOf(database, 'west-2'))?.account, ids['Ada']);
  assert.deepEqual([(view(ben) as { owner: string }).owner, (view(ben) as { mine: boolean }).mine], ['Ada', false]);
  await host.heard(ben, JSON.stringify({ buy: true }));
  assert.deepEqual(last(ben), { said: 'This home is owned already.' });
  assert.equal(aurem(room, ben), 20_000, 'a refusal takes nothing');
  const elsewhere = await opened('home-east-1', kept);
  const again = elsewhere.join(ids['Ada'] ?? '', 20_000);
  await elsewhere.host.heard(again, JSON.stringify({ buy: true }));
  assert.deepEqual(elsewhere.last(again), { said: 'You own a home already.' });
  assert.equal(aurem(elsewhere.room, again), 20_000);
  const poor = join(ids['Cy'] ?? '', 100);
  const third = await opened('home-east-2', kept);
  const newcomer = third.join(ids['Cy'] ?? '', 100);
  await third.host.heard(newcomer, JSON.stringify({ buy: true }));
  assert.deepEqual(third.last(newcomer), { said: 'This home costs 12,000 Aurem.' });
  assert.equal(await homeOf(database, 'east-2'), null);
  assert.ok(poor > 0);
});

test("the owner's batch is settled and kept whole, a refused one changes nothing, and none but the owner decorates", async () => {
  const { database, ids, kept } = await people();
  await claimHome(database, 'west-4', ids['Ada'] ?? '', HOME_PRICE, 1);
  const { room, host, stored, join, last } = await opened('home-west-4', kept);
  const ada = join(ids['Ada'] ?? '', 1_000, { bed: 1 });
  const bed = { id: 'ownedbed', piece: 'bed', x: 5, y: 4, z: 0, turn: 90, size: 1, owned: true };
  await host.heard(ada, JSON.stringify({ decor: [{ put: chair }, { put: bed }] }));
  assert.deepEqual(last(ada), { done: 'decor' });
  const price = decorPrice(cataloguePiece('chair'));
  assert.equal(aurem(room, ada), 1_000 - price, 'the chair bought, the bed her own');
  assert.deepEqual(room.dwellingPurse(ada)?.furniture, {});
  assert.deepEqual(
    (stored.get('pieces') as { id: string }[]).map((piece) => piece.id),
    ['chair001', 'ownedbed'],
  );
  const blocking = { ...chair, id: 'blocking', x: 4, y: 0.5 };
  await host.heard(ada, JSON.stringify({ decor: [{ drop: 'chair001' }, { put: blocking }] }));
  assert.deepEqual(last(ada), { said: 'Keep the way clear.' });
  assert.equal((stored.get('pieces') as unknown[]).length, 2, 'nothing kept changed');
  assert.equal(aurem(room, ada), 1_000 - price, 'nothing paid or given back');
  await host.heard(ada, JSON.stringify({ decor: [{ drop: 'chair001' }, { drop: 'ownedbed' }] }));
  assert.equal(aurem(room, ada), 1_000 - price + Math.trunc(price / 2), 'half the chair back');
  assert.deepEqual(room.dwellingPurse(ada)?.furniture, { bed: 1 }, 'her bed back to her');
  const ben = join(ids['Ben'] ?? '', 1_000);
  await host.heard(ben, JSON.stringify({ decor: [{ put: { ...chair, id: 'benchair' } }] }));
  assert.deepEqual(last(ben), { said: 'Only its owner may change it.' });
});

test('a home sells back for 85% only bare, never past the most Aurem held, and a keep that fails gives all back', async () => {
  const { database, ids, kept } = await people();
  await claimHome(database, 'east-3', ids['Ada'] ?? '', HOME_PRICE, 1);
  await setHomeEntry(database, 'east-3', ids['Ada'] ?? '', 'open');
  const { room, host, join, last } = await opened('home-east-3', kept);
  const ada = join(ids['Ada'] ?? '', 24_000);
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.deepEqual(last(ada), { said: 'That would be more Aurem than you may hold.' });
  assert.equal((await homeOf(database, 'east-3'))?.account, ids['Ada'], 'still hers');
  assert.equal((await homeOf(database, 'east-3'))?.entry, 'open', 'let in as she set it');
  assert.equal(aurem(room, ada), 24_000);
  const poorer = join(ids['Ada'] ?? '', 1_000);
  await host.heard(poorer, JSON.stringify({ sell: true }));
  assert.deepEqual(last(poorer), { done: 'sell' });
  assert.equal(aurem(room, poorer), 1_000 + 10_200);
  assert.equal(await homeOf(database, 'east-3'), null);
  const failing = await opened(`cabin-${(ids['Ben'] ?? '').replaceAll('-', '')}`, kept, true);
  const ben = failing.join(ids['Ben'] ?? '', 500);
  await failing.host.heard(ben, JSON.stringify({ decor: [{ put: { ...chair, x: 3, y: 1.5 } }] }));
  assert.deepEqual(failing.last(ben), { said: 'That could not be done. Try again.' });
  assert.equal(aurem(failing.room, ben), 500, 'its payment given back');
});

test("a home's door lets in its owner, and others as its owner lets them: their company, their guild, or anyone", async () => {
  const { database, ids, kept } = await people();
  const [ada = '', ben = '', newcomer = ''] = [ids['Ada'], ids['Ben'], ids['Cy']];
  const unowned = await opened('home-west-9', kept);
  assert.equal(await unowned.host.gate(newcomer), '', 'anyone comes into a home for sale');
  await claimHome(database, 'west-9', ada, HOME_PRICE, 1);
  const { host } = await opened('home-west-9', kept);
  assert.equal(await host.gate(ada), '');
  assert.equal(await host.gate(ben), 'Only its owner comes in here.');
  await setHomeEntry(database, 'west-9', ada, 'company');
  const company = await opened('home-west-9', kept);
  assert.equal(await company.host.gate(ben), '', 'Ben is in her company');
  assert.equal(await company.host.gate(newcomer), "Only its owner's company comes in here.");
  await setHomeEntry(database, 'west-9', ada, 'open');
  assert.equal(await (await opened('home-west-9', kept)).host.gate(newcomer), '');
  const cabin = await opened(`cabin-${ada.replaceAll('-', '')}`, kept);
  assert.equal(accountOfKey(ada.replaceAll('-', '')), ada, "a cabin's owner from its name");
  assert.equal(await cabin.host.gate(ada), '');
  assert.equal(await cabin.host.gate(ben), 'Only its owner comes in here.');
  const owner = cabin.join(ada, 0);
  await cabin.host.heard(owner, JSON.stringify({ entry: 'company' }));
  assert.deepEqual(cabin.last(owner), { done: 'entry' });
  assert.equal(await cabin.host.gate(ben), '', 'its entry kept in its room');
  assert.ok(host instanceof DwellingHost);
});
