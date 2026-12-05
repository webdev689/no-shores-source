import { builtFile } from './builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { courseBytes } from '../client/src/network/courseMessages.ts';
import { startRoomDoor } from './roomDoor.ts';
import { type IslandsStorage, type KeptSea, SeaKept } from './seaKept.ts';

const compiled = new WebAssembly.Module(
  await readFile(builtFile(new URL('../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url))),
);

/** An object's storage, each value put, and whether a put fails. */
function storage(held: Record<string, string> = {}) {
  const puts: string[] = [];
  let failing = false;
  const kept: IslandsStorage = {
    get: <T>(key: string) => Promise.resolve(held[key] as T | undefined),
    put: (key, value) => {
      if (failing) return Promise.reject(new Error('storage down'));
      held[key] = value;
      puts.push(value);
      return Promise.resolve();
    },
  };
  return { kept, puts, fail: (now: boolean) => (failing = now) };
}

/** A sea whose kept islands are `now`, raising those given. */
function seaOf(now: string) {
  const raised: string[] = [];
  const sea = { now, raised } as { now: string; raised: string[] } & KeptSea;
  sea.seaIslandsKept = () => sea.now;
  sea.raiseSeaIslands = (kept) => raised.push(kept) > 0;
  return sea;
}

test('the sea raises the islands stored as it opens, and stores them as they change, once each change', async () => {
  const { kept, puts } = storage({ 'sea-islands': 'before' });
  const sea = seaOf('before');
  const keeping = new SeaKept(kept, sea);
  keeping.keep();
  assert.deepEqual(puts, [], 'a room that is not the sea stores nothing');
  assert.equal(await keeping.raise(), true);
  assert.deepEqual(sea.raised, ['before']);
  keeping.keep();
  assert.deepEqual(puts, [], 'raised as stored, nothing new');
  sea.now = 'rolled';
  keeping.keep();
  keeping.keep();
  assert.deepEqual(puts, ['rolled']);
});

test('a sea with nothing stored raises nothing, and a put that fails is tried again at the next look', async () => {
  const { kept, puts, fail } = storage();
  const sea = seaOf('');
  const keeping = new SeaKept(kept, sea);
  await keeping.raise();
  assert.deepEqual(sea.raised, []);
  sea.now = 'rolled';
  fail(true);
  keeping.keep();
  await Promise.resolve();
  fail(false);
  keeping.keep();
  assert.deepEqual(puts, ['rolled']);
});

/** A sea round one square continent 100 km a side, its north-west corner 100 km from the frame's, the Grey Tithe's
 *  water round it. */
const SQUARE_SEA = JSON.stringify({
  continents: [
    {
      id: 'continent-4',
      climate: 'desert',
      outline: [
        [100_000, 100_000],
        [200_000, 100_000],
        [200_000, 200_000],
        [100_000, 200_000],
      ],
    },
  ],
  isles: [],
});

test('the room module keeps a sea’s islands as JSON and a sea opened again raises them behind the same doors', () => {
  const door = startRoomDoor(compiled);
  assert.equal(door.seaIslandsKept(), '', 'no sea open');
  assert.equal(door.openSea(SQUARE_SEA, 7), true);
  const player = door.join();
  assert.equal(door.input(player, courseBytes([[50_000, 50_000]], 10)), 'taken');
  let kept = '';
  for (let tick = 0; tick < 60 * 60 * 10 && !kept.includes('[['); tick++) {
    door.tick();
    kept = door.seaIslandsKept();
  }
  const [[id]] = (JSON.parse(kept) as { islands: [number, number, number[]][] }).islands;
  const word = door.seaIsland(id);
  assert.notEqual(word, '');
  const again = startRoomDoor(compiled);
  assert.equal(again.openSea(SQUARE_SEA, 8), true);
  assert.equal(again.seaIsland(id), '', 'a sea opened afresh holds none');
  assert.equal(again.raiseSeaIslands('not kept'), false);
  assert.equal(again.raiseSeaIslands(kept), true);
  assert.equal(again.seaIsland(id), word, 'the same island');
  assert.equal(again.seaIslandsKept(), kept);
});
