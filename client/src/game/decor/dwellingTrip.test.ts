import assert from 'node:assert/strict';
import { test } from 'node:test';
import props from '../../../../content/forged/props.json' with { type: 'json' };

// The page's fetch, answering as the pages do: the forged models' table, failed once where asked.
const asked: string[] = [];
let failing = 0;
Object.assign(globalThis, {
  fetch: (url: string) => {
    asked.push(url);
    if (failing > 0) {
      failing -= 1;
      return Promise.resolve(new Response('', { status: 503 }));
    }
    return Promise.resolve(new Response(JSON.stringify(props)));
  },
});
const { aloneHost, alonePurse, coded, dwellingNode } = await import('./dwellingTrip.ts');

test("a home's way in reads the forged models' table again after a read that failed, never the cabin's mesh", async () => {
  failing = 1;
  await assert.rejects(coded('/', 'home'), 'the first read fails');
  await coded('/', 'home');
  await coded('/', 'home');
  assert.deepEqual(asked, ['/world/forged/props.json', '/world/forged/props.json'], 'read again once, then kept');
});

test('played alone, the cabin settles a batch as the room does: an owned piece taken down pays for one put', () => {
  const told: string[] = [];
  const host = aloneHost(
    { kind: 'cabin', key: 'a'.repeat(32), room: `cabin-${'a'.repeat(32)}`, name: 'your cabin', back: { sea: true } },
    (words) => told.push(words),
  );
  const chair = (id: string, y: number) => ({ id, piece: 'chair', x: 2, y, z: 0, turn: 0, size: 1, owned: true });
  const last = () => JSON.parse(told.at(-2) ?? '{}') as { done?: string; said?: string };
  host(JSON.stringify({ decor: [{ put: chair('chairone', 2) }, { put: chair('chairtwo', -2) }] }));
  assert.deepEqual(last(), { done: 'decor' }, 'both owned chairs placed, none left held');
  host(JSON.stringify({ decor: [{ drop: 'chairone' }, { put: chair('chairthr', 1.2) }] }));
  assert.deepEqual(last(), { done: 'decor' }, 'one taken down gives the one put');
  alonePurse.furniture['chair'] = 99;
  host(JSON.stringify({ decor: [{ drop: 'chairtwo' }] }));
  assert.deepEqual(last(), { said: 'You keep as many of that piece as you may.' }, 'never more than 99 kept');
});

test("a home or a cabin has no land's map: no Map on the strip, M opens none, no land's ground kept near", async () => {
  const { Foot } = await import('../foot.ts');
  const mapless = Object.getOwnPropertyDescriptor(Foot.prototype, 'mapless')?.get;
  for (const kind of ['home', 'cabin'] as const) {
    const node = dwellingNode({ kind, key: 'west-3', room: 'home-west-3', name: 'a room', back: { sea: true } });
    assert.equal(mapless?.call({ dungeon: null, run: null, node }), true, kind);
  }
});
