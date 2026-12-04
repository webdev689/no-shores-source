// A home's and a cabin's host through a real room, a real keeper and real accounts: a home bought once, a batch
// settled on its owner and kept whole with their character or refused whole, Aurem never past the most held, never
// minted by a second tab or a lost answer, and its door open only to whom it lets in.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { accounts } from './accounts/accountsForTests.ts';
import { characters } from './accounts/characters.ts';
import { dwellingKept, homeOf } from './accounts/homes.ts';
import type { Db } from './accounts/database.ts';
import { DwellingHost, accountOfKey, cabinArrives, openDwelling } from './dwellingHost.ts';
import { ACCOUNTS_TROUBLE, Keeper } from './keeping.ts';
import { roomOf } from './keepingForTests.ts';
import { partFrom, partWhenSettled } from './partFrom.ts';
import { type RoomDoor, startRoomDoor } from './roomDoor.ts';
import { HOME, homePrice, homeRoom } from '../client/src/game/decor/dwellings.ts';
import { ASKS } from '../client/src/network/gearMessages.ts';
import { inputBytes, readFromRoom } from '../client/src/network/messages.ts';
import { intentOf } from './intentForTests.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** Accounts for Ada, Ben and Cy, Ada and Ben in one company, with their sessions' tokens. */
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
  return { database: made.deps.database, ids, tokens, kept };
}

/** What an Overlook home costs. */
const HOME_PRICE = homePrice(HOME);
/** A home's own id behind the door of the house `key`, as the page mints it: its own for each house here. */
const homeId = (key: string) =>
  [...key]
    .map((letter) => letter.charCodeAt(0).toString(16))
    .join('')
    .padEnd(16, '0');
/** The room of that home. */
const home = (key: string) => homeRoom(key, homeId(key));

/** A home owned as bought, who it lets in. */
const owns = (database: Db, key: string, account: string, entry = 'private') =>
  database
    .prepare('INSERT INTO homes_owned (id, key, account_id, entry, paid, bought_at) VALUES (?1, ?2, ?3, ?4, ?5, 1)')
    .bind(homeId(key), key, account, entry, HOME_PRICE)
    .run();

/** A dwelling's room opened with its keeper and its host, the words each player is sent kept, players signing in
 *  holding so much Aurem and furniture, and the accounts the host asks, which may be made to fail. */
async function opened(name: string, kept: Awaited<ReturnType<typeof people>>['kept']) {
  const room = startRoomDoor(compiled);
  const told = new Map<number, unknown[]>();
  const sent: [number, string | undefined][] = [];
  const now = () => 0;
  const keeper = new Keeper(
    kept,
    room,
    name,
    (player, why) => void sent.push([player, why]),
    () => Promise.resolve(),
  );
  /** What the host's accounts do before keeping a change, whether they fail, and whether a dwelling cannot be read. */
  const asked = { before: async () => {}, failing: false, lostAnswer: false, late: false, blind: false };
  /** A change that fails at the room but lands at the accounts after the room asked whether it did. */
  let landing: Parameters<typeof kept.settleDwelling>[0] | null = null;
  const reached: typeof kept = {
    ...kept,
    async settleDwelling(change) {
      await asked.before();
      if (asked.failing) throw new Error('accounts down');
      if (asked.late) {
        landing = change;
        throw new Error('the call failed, its batch still under way');
      }
      const answered = await kept.settleDwelling(change);
      if (asked.lostAnswer) throw new Error('answer lost');
      return answered;
    },
    async dwelling(space) {
      if (asked.failing || asked.blind) throw new Error('accounts down');
      const read = await kept.dwelling(space);
      if (landing) await kept.settleDwelling(landing);
      landing = null;
      return read;
    },
  };
  const send = (player: number, words: string) => told.set(player, [...(told.get(player) ?? []), JSON.parse(words)]);
  const saveWith = keeper.saveWith.bind(keeper);
  const host = await openDwelling({ name, room, accounts: reached, send, saveWith, wait: () => Promise.resolve() });
  assert.ok(host, `${name} opens`);
  keeper.behindGate((account) => host.gate(account));
  const join = async (token: string, aurem: number, furniture: Record<string, number> = {}, uniques: string[] = []) => {
    const player = room.join();
    const body = JSON.parse(room.kitted()) as { materials: { aurem: number }; furniture?: object };
    Object.assign(body, { furniture, uniques });
    body.materials.aurem = aurem;
    assert.ok(room.restoreJoined(player, JSON.stringify(body), null), 'the character given');
    assert.ok(await keeper.signIn(player, token, now, () => true), 'kept');
    // One kept before comes back as last saved: it is given what the test holds it with again.
    assert.ok(room.restoreJoined(player, JSON.stringify(body), null), 'the character held as asked');
    const account = (await kept.look(token))?.account ?? '';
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
  return { room, host, keeper, asked, sent, join, last, view };
}

/** The pieces a dwelling's room keeps, by their ids. */
const keptIds = async (database: Db, space: string) =>
  (JSON.parse((await dwellingKept(database, space))?.pieces ?? '[]') as { id: string }[]).map((piece) => piece.id);
/** The Aurem an account's character was last saved holding. */
const savedAurem = async (database: Db, account: string) =>
  (
    JSON.parse(
      (await database.prepare('SELECT body FROM vaults WHERE account_id = ?1').bind(account).first<{ body: string }>())
        ?.body ?? '{}',
    ) as { aurem?: number }
  ).aurem;

const aurem = (room: RoomDoor, player: number) => room.dwellingPurse(player)?.aurem;
const chair = { id: 'chair001', piece: 'chair', x: 2, y: 3, z: 0, turn: 0, size: 1 };

test('a home is bought once at its door, its price settled on the buyer and kept with her, and none buys a second', async () => {
  const { database, ids, tokens, kept } = await people();
  const { room, host, join, last, view } = await opened(home('west-2'), kept);
  const ada = await join(tokens['Ada'] ?? '', 20_000);
  const ben = await join(tokens['Ben'] ?? '', 20_000);
  assert.equal((view(ada) as { owned: boolean }).owned, false, 'no one owns it yet');
  await host.heard(ada, JSON.stringify({ buy: true }));
  assert.deepEqual(last(ada), { done: 'buy' });
  assert.equal(aurem(room, ada), 20_000 - HOME_PRICE);
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 20_000 - HOME_PRICE, 'paid in the same batch');
  assert.equal((await homeOf(database, homeId('west-2')))?.account, ids['Ada']);
  assert.deepEqual([(view(ben) as { owner: string }).owner, (view(ben) as { mine: boolean }).mine], ['Ada', false]);
  await host.heard(ben, JSON.stringify({ buy: true }));
  assert.deepEqual(last(ben), { said: 'This home is owned already.' });
  assert.equal(aurem(room, ben), 20_000, 'a refusal takes nothing');
  const beside = await opened(homeRoom('west-2', 'b'.repeat(16)), kept);
  const his = await beside.join(tokens['Ben'] ?? '', 20_000);
  await beside.host.heard(his, JSON.stringify({ buy: true }));
  assert.deepEqual(beside.last(his), { done: 'buy' }, 'his own home behind the same door');
  assert.deepEqual([(await homeOf(database, 'b'.repeat(16)))?.key, aurem(beside.room, his)], ['west-2', 8_000]);
  const elsewhere = await opened(home('east-1'), kept);
  const again = await elsewhere.join(tokens['Ada'] ?? '', 20_000);
  await elsewhere.host.heard(again, JSON.stringify({ buy: true }));
  assert.deepEqual(elsewhere.last(again), { said: 'You own a home already.' });
  assert.equal(aurem(elsewhere.room, again), 20_000, 'given back whole');
  assert.equal(await homeOf(database, homeId('east-1')), null);
  const third = await opened(home('east-2'), kept);
  const poor = await third.join(tokens['Cy'] ?? '', 100);
  await third.host.heard(poor, JSON.stringify({ buy: true }));
  assert.deepEqual(third.last(poor), { said: 'This home costs 12,000 Aurem.' });
  assert.equal(await homeOf(database, homeId('east-2')), null);
});

test("the owner's batch is settled and kept whole, a refused one changes nothing, and none but the owner decorates", async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-4', ids['Ada'] ?? '', 'open');
  const { room, host, join, last } = await opened(home('west-4'), kept);
  const ada = await join(tokens['Ada'] ?? '', 1_000, { bed: 1, chair: 1 }, ['lightning-rod-lamp']);
  const bed = { id: 'ownedbed', piece: 'bed', x: 5, y: 4, z: 0, turn: 90, size: 1 };
  const lamp = (id: string, x: number) => ({ id, piece: 'lightning-rod-lamp', x, y: 2, z: 0, turn: 0, size: 1 });
  await host.heard(ada, JSON.stringify({ decor: [{ put: chair }, { put: bed }] }));
  assert.deepEqual(last(ada), { done: 'decor' });
  assert.equal(aurem(room, ada), 1_000, 'nothing paid at placement');
  assert.deepEqual(room.dwellingPurse(ada)?.furniture, {}, 'the chair and the bed taken from what she holds');
  assert.deepEqual(await keptIds(database, home('west-4')), ['chair001', 'ownedbed']);
  await host.heard(ada, JSON.stringify({ decor: [{ put: chair }] }));
  assert.deepEqual(last(ada), { done: 'decor' }, 'one moved takes nothing more');
  await host.heard(ada, JSON.stringify({ decor: [{ put: lamp('lampone1', 2) }, { put: lamp('lamptwo2', 6) }] }));
  assert.deepEqual(last(ada), { done: 'decor' }, 'a unique piece found, placed twice');
  const banner = { ...lamp('banner01', 4), piece: 'squall-banner' };
  await host.heard(ada, JSON.stringify({ decor: [{ put: banner }] }));
  assert.deepEqual(last(ada), { said: 'You have not found that piece.' });
  const blocking = { ...chair, id: 'blocking', x: 4, y: 0.5 };
  await host.heard(ada, JSON.stringify({ decor: [{ drop: 'chair001' }, { put: blocking }] }));
  assert.deepEqual(last(ada), { said: 'Keep the way clear.' });
  assert.equal((await keptIds(database, home('west-4'))).length, 4, 'nothing kept changed');
  const all = ['chair001', 'ownedbed', 'lampone1', 'lamptwo2'];
  await host.heard(ada, JSON.stringify({ decor: all.map((id) => ({ drop: id })) }));
  assert.deepEqual(last(ada), { done: 'decor' });
  assert.equal(aurem(room, ada), 1_000, 'nothing given back in Aurem');
  assert.deepEqual(room.dwellingPurse(ada)?.furniture, { bed: 1, chair: 1 }, 'her bed and chair back to her');
  assert.deepEqual(room.dwellingPurse(ada)?.uniques, ['lightning-rod-lamp'], 'the lamp still found, never counted');
  const ben = await join(tokens['Ben'] ?? '', 1_000);
  await host.heard(ben, JSON.stringify({ decor: [{ put: { ...chair, id: 'benchair' } }] }));
  assert.deepEqual(last(ben), { said: 'Only its owner may change it.' });
  await host.heard(ada, '{"decor":[{"drop":"x","put":null}]}');
  assert.deepEqual(last(ada), { said: 'That could not be read.' }, 'every ask answered, one that does not read too');
});

test("a home's id in another house's room is not that home: its owner neither furnishes nor sells it there", async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-4', ids['Ada'] ?? '');
  const { host, join, last, view } = await opened(homeRoom('villa-4', homeId('west-4')), kept);
  const ada = await join(tokens['Ada'] ?? '', 1_000, { chair: 1 });
  assert.equal((view(ada) as { mine: boolean }).mine, false, 'not hers in the dearer house, though its id is');
  await host.heard(ada, JSON.stringify({ decor: [{ put: chair }] }));
  assert.deepEqual(last(ada), { said: 'No one owns this home.' });
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.deepEqual(last(ada), { said: 'No one owns this home.' });
  assert.equal((await homeOf(database, homeId('west-4')))?.key, 'west-4', 'hers still, where she bought it');
});

test('a home sells back for 85% only bare and never past the most Aurem held, its refund and its row kept as one', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'east-3', ids['Ada'] ?? '', 'open');
  const { room, host, join, last } = await opened(home('east-3'), kept);
  const rich = await join(tokens['Ada'] ?? '', 95_000);
  await host.heard(rich, JSON.stringify({ sell: true }));
  assert.deepEqual(last(rich), { said: 'That would be more Aurem than you may hold.' });
  assert.equal((await homeOf(database, homeId('east-3')))?.entry, 'open', 'still hers, let in as she set it');
  assert.equal(aurem(room, rich), 95_000);
  const ada = await join(tokens['Ada'] ?? '', 1_000);
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.deepEqual(last(ada), { done: 'sell' });
  assert.equal(aurem(room, ada), 1_000 + 10_200);
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 1_000 + 10_200);
  assert.equal(await homeOf(database, homeId('east-3')), null);
});

test('a second tab that takes the character on while a sale is kept takes it as saved: no Aurem minted', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'east-5', ids['Ada'] ?? '');
  const { room, host, keeper, asked, join } = await opened(home('east-5'), kept);
  const ada = await join(tokens['Ada'] ?? '', 1_000);
  assert.ok(await keeper.saveNow(ada), 'saved holding 1,000');
  let second = -1;
  asked.before = async () => {
    asked.before = async () => {};
    second = room.join();
    assert.ok(room.restoreJoined(second, room.kitted(), null));
    assert.ok(
      await keeper.signIn(
        second,
        tokens['Ada'] ?? '',
        () => 0,
        () => true,
      ),
      'the second tab takes it',
    );
  };
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.equal((await homeOf(database, homeId('east-5')))?.account, ids['Ada'], 'still hers: the sale was not kept');
  assert.equal(aurem(room, second), 1_000, 'the second tab holds what was saved, not the refund');
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 1_000);
});

test('accounts that never answer a change send its asker away unsaved, the change kept whole or not at all', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-6', ids['Ada'] ?? '');
  const { host, keeper, asked, sent, join } = await opened(home('west-6'), kept);
  const ada = await join(tokens['Ada'] ?? '', 1_000);
  assert.ok(await keeper.saveNow(ada), 'saved holding 1,000');
  asked.failing = true;
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.deepEqual(sent, [[ada, ACCOUNTS_TROUBLE]], 'sent away, to come back as kept');
  assert.equal((await homeOf(database, homeId('west-6')))?.account, ids['Ada'], 'neither the home lost');
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 1_000, 'nor the refund saved');
});

test('a change whose call failed but whose batch lands after the room first looked is found kept, never undone', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-8', ids['Ada'] ?? '');
  const { room, host, keeper, asked, sent, join, last } = await opened(home('west-8'), kept);
  const ada = await join(tokens['Ada'] ?? '', 1_000);
  assert.ok(await keeper.saveNow(ada));
  asked.late = true;
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.deepEqual(last(ada), { done: 'sell' }, 'a first look that misses it refuses nothing');
  assert.deepEqual(sent, []);
  assert.equal(await homeOf(database, homeId('west-8')), null, 'the batch landed');
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 11_200, 'with its refund, once');
  assert.equal(aurem(room, ada), 11_200, 'and the room holds what was saved');
});

test('a take-down whose answer was lost is found kept by its id: its piece given back once, gone once', async () => {
  const { database, ids, tokens, kept } = await people();
  const cabin = `cabin-${(ids['Ben'] ?? '').replaceAll('-', '')}`;
  const { room, host, asked, join, last } = await opened(cabin, kept);
  const ben = await join(tokens['Ben'] ?? '', 500, { chair: 1 });
  await host.heard(ben, JSON.stringify({ decor: [{ put: { ...chair, x: 3, y: 1.5 } }] }));
  assert.deepEqual(last(ben), { done: 'decor' });
  assert.deepEqual(room.dwellingPurse(ben)?.furniture, {});
  asked.lostAnswer = true;
  await host.heard(ben, JSON.stringify({ decor: [{ drop: 'chair001' }] }));
  assert.deepEqual(last(ben), { done: 'decor' }, 'kept, though its answer was lost');
  assert.deepEqual(await keptIds(database, cabin), []);
  assert.deepEqual(room.dwellingPurse(ben)?.furniture, { chair: 1 }, 'the chair back once');
  asked.lostAnswer = false;
  await host.heard(ben, JSON.stringify({ decor: [{ drop: 'chair001' }] }));
  assert.deepEqual(last(ben), { said: 'That piece is gone already.' }, 'never taken down twice');
  assert.deepEqual(room.dwellingPurse(ben)?.furniture, { chair: 1 });
  assert.equal(await savedAurem(database, ids['Ben'] ?? ''), 500, 'no Aurem moved');
});

test('a buy the accounts refuse gives its price back whole, though Aurem came in while it was asked', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-2', ids['Ada'] ?? '');
  const { room, host, asked, sent, join, last } = await opened(home('east-1'), kept);
  const ada = await join(tokens['Ada'] ?? '', 99_000);
  // Items dismantled while the buy is asked: 1,200 Aurem in.
  asked.before = async () => assert.equal(room.dwellingSettle(ada, { pay: 0, back: 1_200, takes: {}, gives: {} }), 0);
  await host.heard(ada, JSON.stringify({ buy: true }));
  assert.deepEqual(last(ada), { said: 'You own a home already.' });
  assert.equal(aurem(room, ada), 100_000, 'the price given back, what came in held up to the most as any gain');
  assert.deepEqual(sent, [], 'and she plays on');
});

test('a batch the accounts refuse gives back the piece it took, and its unique piece placed takes nothing back', async () => {
  const { database, ids, tokens, kept } = await people();
  const cabin = `cabin-${(ids['Ben'] ?? '').replaceAll('-', '')}`;
  const { room, host, asked, join, last } = await opened(cabin, kept);
  const ben = await join(tokens['Ben'] ?? '', 500, { chair: 1 }, ['lightning-rod-lamp']);
  // Another change kept first, so the accounts refuse this one.
  asked.before = async () => {
    await database.prepare(`INSERT INTO dwellings (space, txn) VALUES ('${cabin}', 'another')`).run();
  };
  const lamp = { ...chair, id: 'lampone1', piece: 'lightning-rod-lamp', x: -2, y: 1.5 };
  await host.heard(ben, JSON.stringify({ decor: [{ put: { ...chair, x: 3, y: 1.5 } }, { put: lamp }] }));
  assert.deepEqual(last(ben), { said: 'That could not be done. Try again.' });
  assert.deepEqual(room.dwellingPurse(ben)?.furniture, { chair: 1 }, 'the chair given back whole');
  assert.deepEqual(room.dwellingPurse(ben)?.uniques, ['lightning-rod-lamp'], 'the lamp still found');
  assert.equal(room.dwellingPurse(ben)?.aurem, 500, 'no Aurem moved');
  assert.deepEqual(await keptIds(database, cabin), []);
});

test('a refused sale whose refund was spent meanwhile sends its seller away unsaved: no Aurem minted', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'east-7', ids['Ada'] ?? '');
  const { room, host, keeper, asked, sent, join } = await opened(home('east-7'), kept);
  const ada = await join(tokens['Ada'] ?? '', 1_000);
  assert.ok(await keeper.saveNow(ada), 'saved holding 1,000');
  asked.before = async () => {
    // Another change kept first, so the accounts refuse the sale; its refund spent meanwhile.
    await database.prepare(`INSERT INTO dwellings (space, txn) VALUES ('${home('east-7')}', 'another')`).run();
    assert.equal(room.dwellingSettle(ada, { pay: 11_000, back: 0, takes: {}, gives: {} }), 0);
  };
  await host.heard(ada, JSON.stringify({ sell: true }));
  assert.equal((await homeOf(database, homeId('east-7')))?.account, ids['Ada'], 'still hers');
  assert.deepEqual(sent, [[ada, ACCOUNTS_TROUBLE]], 'sent away, to come back as kept');
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 1_000);
});

test('a tab closed while its buy is asked saves its character only once the refusal gave the price back', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-2', ids['Ada'] ?? '');
  const { room, host, keeper, asked, join } = await opened(home('east-2'), kept);
  const ada = await join(tokens['Ada'] ?? '', 20_000);
  let leaving: Promise<void> | null = null;
  const leaves = { leave: (player: number) => (leaving = keeper.leave(player)) };
  // The socket closes while the buy is asked, as the room's host lets its player go (`worker.ts`).
  asked.before = async () =>
    partWhenSettled({ outpost: null, dwelling: host }, ada, () => partFrom(room, leaves, ada, (call) => call()));
  await host.heard(ada, JSON.stringify({ buy: true }));
  await host.settled(ada);
  assert.ok(leaving, 'let go once its ask was answered');
  await leaving;
  assert.equal(await savedAurem(database, ids['Ada'] ?? ''), 20_000, 'saved with the price given back');
});

test('a change kept though its answer was lost is read again before the door next lets anyone in', async () => {
  const { database, ids, tokens, kept } = await people();
  await owns(database, 'west-3', ids['Ada'] ?? '', 'open');
  const { host, asked, join, view } = await opened(home('west-3'), kept);
  const ada = await join(tokens['Ada'] ?? '', 0);
  [asked.lostAnswer, asked.blind] = [true, true];
  await host.heard(ada, JSON.stringify({ entry: 'private' }));
  assert.equal((await homeOf(database, homeId('west-3')))?.entry, 'private', 'the batch landed');
  [asked.lostAnswer, asked.blind] = [false, false];
  assert.equal(await host.gate(ids['Cy'] ?? ''), 'Only its owner comes in here.', 'shut as kept');
  const again = await join(tokens['Ada'] ?? '', 0);
  assert.equal((view(again) as { entry: string }).entry, 'private', 'and its owner shown it as kept');
});

test("a dwelling's room sends away one whose gate the accounts never answer, and a cabin is come into from the sea", async () => {
  const { tokens, kept } = await people();
  const sent: [number, string | undefined][] = [];
  const room = roomOf();
  room.held.set(1, '{"starting":true}');
  const keeper = new Keeper(kept, room, home('west-7'), (player, why) => void sent.push([player, why]));
  keeper.behindGate(() => Promise.reject(new Error('accounts down')));
  assert.equal(
    await keeper.signIn(
      1,
      tokens['Ada'] ?? '',
      () => 0,
      () => true,
    ),
    false,
  );
  assert.deepEqual(sent, [[1, ACCOUNTS_TROUBLE]], 'never kept unjudged');
  const arrives = cabinArrives('cabin-0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5');
  assert.equal(arrives('sea'), true, 'from the deck of her ship');
  assert.equal(arrives('cabin-0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5'), true, 'back into it');
  for (const from of [
    null,
    'sea--elite',
    'node-overlook-social',
    'node-krakens-grotto--dungeon',
    'cabin-ffffffffffffffffffffffffffffffff',
  ])
    assert.equal(arrives(from), false, String(from));
});

test("a home's door lets in its owner, and others as its owner lets them: their company, their guild, or anyone", async () => {
  const { database, ids, tokens, kept } = await people();
  const [ada = '', ben = '', newcomer = ''] = [ids['Ada'], ids['Ben'], ids['Cy']];
  const unowned = await opened(home('west-9'), kept);
  assert.equal(await unowned.host.gate(newcomer), '', 'anyone comes into a home for sale');
  await owns(database, 'west-9', ada);
  const { host } = await opened(home('west-9'), kept);
  assert.equal(await host.gate(ada), '');
  assert.equal(await host.gate(ben), 'Only its owner comes in here.');
  await database.prepare("UPDATE homes_owned SET entry = 'company'").run();
  const company = await opened(home('west-9'), kept);
  assert.equal(await company.host.gate(ben), '', 'Ben is in her company');
  assert.equal(await company.host.gate(newcomer), "Only its owner's company comes in here.");
  await database.prepare("UPDATE homes_owned SET entry = 'open'").run();
  assert.equal(await (await opened(home('west-9'), kept)).host.gate(newcomer), '');
  const cabin = await opened(`cabin-${ada.replaceAll('-', '')}`, kept);
  assert.equal(accountOfKey(ada.replaceAll('-', '')), ada, "a cabin's owner from its name");
  assert.equal(await cabin.host.gate(ada), '');
  assert.equal(await cabin.host.gate(ben), 'Only its owner comes in here.');
  const owner = await cabin.join(tokens['Ada'] ?? '', 0);
  await cabin.host.heard(owner, JSON.stringify({ entry: 'company' }));
  assert.deepEqual(cabin.last(owner), { done: 'entry' });
  assert.equal(await cabin.host.gate(ben), '', 'its entry kept');
  assert.equal(await (await opened(`cabin-${ada.replaceAll('-', '')}`, kept)).host.gate(ben), '', 'and read again');
  assert.ok(host instanceof DwellingHost);
});

test('a home is no Test Ground: a grant asked there changes nothing, and a newcomer joins as a starting character', async () => {
  const { kept, tokens } = await people();
  const { room, join } = await opened(home('west-3'), kept);
  const ada = await join(tokens['Ada'] ?? '', 300);
  const grant = inputBytes(1, {
    intent: intentOf({ forward: 0 }),
    look: { anim: 'idle', frame: 0, facing: 0 },
    arms: 0,
    seen: 0n,
    ask: { kind: ASKS.grantNamed, named: 'lanternfall' },
  });
  room.input(ada, grant);
  for (let tick = 0; tick < 24; tick += 1) room.tick();
  const gear = readFromRoom(room.gear(ada));
  assert.ok(gear?.kind === 'gear', 'its gear sent');
  assert.ok(!gear.items.some((item) => item.named === 'lanternfall'), 'nothing granted in a home');
  const newcomer = room.join();
  room.tick();
  const first = readFromRoom(room.gear(newcomer));
  assert.ok(first?.kind === 'gear' && !first.items.some((item) => item.named), 'no Test Ground kit');
});
