import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seaDungeonRoom } from '../../../server/roomNames.ts';
import type { SeenDerelict } from '../network/seaHarbour.ts';
import { derelictOf } from '../ships/derelictHulls.ts';
import { BOARDING_M, derelictLies, derelictNear, derelictRoomName } from './seaDerelicts.ts';

const SEEN: SeenDerelict = {
  id: 2 ** 31,
  seed: '18446744073709551615',
  at: [10_000, 20_000],
  continent: 3,
  found: false,
};

test("a derelict's hold is named as the sea names it, and the server reads its name as the hold's", () => {
  // crates/room/src/sea_derelicts_tests.rs folds the same seeds to the same eight digits.
  assert.equal(derelictRoomName('255', 'continent-2'), 'sea-derelict-continent-2-000000ff');
  assert.equal(
    derelictRoomName(BigInt('0x123456789abcdef0').toString(), 'continent-7'),
    'sea-derelict-continent-7-88888888',
  );
  assert.equal(derelictRoomName('255', 'continent-2', 'abyss'), 'sea-derelict-continent-2-000000ff--abyss');
  assert.deepEqual(seaDungeonRoom('sea-derelict-continent-2-000000ff'), {
    continent: 'continent-2',
    style: 'hold',
    seed: 255,
    seas: 0,
    run: null,
  });
});

test('a derelict drifts a few metres round where the room keeps it, slowly, and lies in its own hull and look', () => {
  let farthest = 0;
  let moved = 0;
  let last = derelictLies(SEEN, 0);
  for (let second = 1; second <= 600; second++) {
    const now = derelictLies(SEEN, second);
    farthest = Math.max(farthest, Math.hypot(now.lies.x - SEEN.at[0], now.lies.y - SEEN.at[1]));
    moved = Math.max(moved, Math.hypot(now.lies.x - last.lies.x, now.lies.y - last.lies.y));
    assert.equal(now.lies.underWay, false);
    last = now;
  }
  assert.ok(farthest > 2 && farthest <= 6.01, `${farthest} m from its place, well within boarding`);
  assert.ok(moved < 0.5, `${moved} m a second at most: adrift, never sailing`);
  assert.deepEqual(derelictOf(last.hull), { was: 3, look: 1, name: 'frigate-2' }, 'its seed the last of each');
  assert.equal(last.who, `derelict-${SEEN.id}`);
});

test('the derelict a ship lies by is the nearest within reach', () => {
  const other = { ...SEEN, id: SEEN.id + 1, at: [10_030, 20_000] as const };
  assert.equal(derelictNear([SEEN, other], [10_020, 20_000], BOARDING_M)?.id, other.id);
  assert.equal(derelictNear([SEEN, other], [10_000, 20_100], BOARDING_M), null);
});
