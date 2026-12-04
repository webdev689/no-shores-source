import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weekOf } from '../client/src/game/guild/guildLaw.ts';
import { type Passages, type Reach, arrives, fillsAmmo, stoodIn } from './arrival.ts';
import { tripOf } from './forestArrival.ts';
import { openForestRoom } from './passageHost.ts';
import {
  FOREST_COPIES,
  FOREST_FULL,
  FOREST_MOST,
  RUN_MOST,
  forestAsk,
  forestDungeonBase,
  forestRoom,
  forestRoomName,
  privateRun,
  roomFull,
  runFull,
  runMost,
  socketsMost,
} from './roomNames.ts';

/** Underbough's forest in a week, and a minute in that week. */
const [HUB, WEEK, MINUTE] = ['underbough', 2900, 29_230_000];
const HOME = `node-${HUB}`;
const block = (depth: number, after: number | string = 1, week = WEEK) => forestRoomName(HUB, week, depth, after);

/** A kept character's body on a trip in the block at `depth` come from `from`, as gear keeps it, judged at `minute`. */
function trekking(depth: number, from: number, trip: Record<string, unknown> = {}, minute = MINUTE): Passages {
  const body = JSON.stringify({ trek: { hub: HUB, week: WEEK, depth, from, ...trip } });
  return { body, week: weekOf(minute * 60_000), web: () => null };
}

test('a block of a forest’s room is named by its hub town, week and depth, a public copy or a company, by one spelling each', () => {
  assert.deepEqual(forestRoom('forest-underbough-w2900-d12'), {
    hub: HUB,
    week: WEEK,
    depth: 12,
    copy: 1,
    run: null,
    dungeon: false,
  });
  assert.equal(forestRoom(`forest-underbough-w2900-d1--${FOREST_COPIES}`)?.copy, FOREST_COPIES, 'the last copy');
  assert.equal(forestRoom('forest-underbough-w2900-d7--run-ab12cd34')?.run, 'ab12cd34');
  for (const name of [
    'forest-underbough-w2900-d0',
    'forest-underbough-w2900-d012',
    'forest-underbough-w02900-d1',
    'forest-underbough-w2900-d1--1',
    `forest-underbough-w2900-d1--${FOREST_COPIES + 1}`,
    'forest-underbough-w2900-d1--2--run-ab12cd34',
    'forest-underbough-w2900-d1--run-short',
    'forest-underbough-w2900-d1--dungeon',
    'forest-underbough-w2900-d1--2--dungeon--run-ab12cd34',
    'forest-under-bough-w2900-d1',
    'forest-underbough-w2900',
    'passage-underbough-w2900-d1',
    null,
  ])
    assert.equal(forestRoom(name), null, String(name));
  for (const name of [block(4), block(4, 2), block(4, 'ab12cd34')])
    assert.equal(forestRoomName(HUB, WEEK, 4, forestRoom(name)?.run ?? forestRoom(name)?.copy), name);
});

test('a public block holds eight accounts and a company’s its whole company', () => {
  assert.equal(privateRun(block(4)), false);
  assert.equal(privateRun(block(4, 'ab12cd34')), true);
  assert.equal(socketsMost(block(4, 2)), FOREST_MOST * 2);
  assert.equal(socketsMost(block(4, 'ab12cd34')), 16);
  assert.equal(runFull(block(4), FOREST_MOST), null);
  assert.equal(runFull(block(4), FOREST_MOST + 1), FOREST_FULL);
  assert.equal(runFull(block(4, 'ab12cd34'), 8), null, 'more than a dungeon’s run');
  assert.equal(runFull(block(4, 'ab12cd34'), 9), 'Run full.');
  assert.ok(RUN_MOST < 8);
  assert.equal(
    roomFull(block(4, 2)),
    FOREST_FULL,
    'at its most sockets, a public block is full: its next copy is tried',
  );
});

test('a block opens for this week alone, and says why it opens none', () => {
  assert.deepEqual(JSON.parse((forestAsk(block(3, 'ab12cd34'), MINUTE) as { ask: string }).ask), {
    hub: HUB,
    week: WEEK,
    depth: 3,
    route: 'company',
    minute: MINUTE,
  });
  assert.deepEqual(forestAsk(block(3), MINUTE + 7 * 24 * 60), { why: 'The forest has changed' });
  assert.ok('why' in forestAsk(block(3), MINUTE + 14 * 24 * 60), 'two weeks on');
  assert.ok('why' in forestAsk(block(3), MINUTE - 7 * 24 * 60), 'next week’s');
  let asked = '';
  const room = { openForest: (ask: string) => ((asked = ask), true) };
  assert.equal(openForestRoom(room, block(3), MINUTE), '');
  assert.equal(JSON.parse(asked).depth, 3);
  assert.equal(openForestRoom({ openForest: () => false }, block(3), MINUTE), 'No such forest.');
  assert.equal(openForestRoom(room, 'forest-nowhere', MINUTE), 'No such forest.');
});

test('a trip comes into the first block from its hub town, and on or back a block from the block it took the way of', () => {
  assert.equal(arrives(block(1), HOME, null, null, trekking(1, 0)), true, 'set out from the ride’s end');
  assert.equal(arrives(block(1, 'ab12cd34'), HOME, null, null, trekking(1, 0)), true, 'a company’s');
  assert.equal(arrives(block(2), HOME, null, null, trekking(2, 0)), false, 'only the first from the hub town');
  assert.equal(arrives(block(1), `${HOME}--elite`, null, null, trekking(1, 0)), false);
  assert.equal(arrives(block(1), 'node-overlook', null, null, trekking(1, 0)), false, 'another hub town');
  assert.equal(arrives(block(1), HOME, null, null, trekking(1, 0, { hub: 'overlook' })), false, 'another’s trip');
  assert.equal(arrives(block(3), block(2), null, null, trekking(3, 2)), true, 'on');
  assert.equal(arrives(block(3, 2), block(2, 'ab12cd34'), null, null, trekking(3, 2)), true, 'any room of either');
  assert.equal(arrives(block(1), block(2), null, null, trekking(1, 2)), true, 'back');
  assert.equal(arrives(block(4), block(2), null, null, trekking(4, 2)), false, 'no way leads two blocks on');
  assert.equal(arrives(block(3), block(2), null, null, trekking(3, 1)), false, 'not the way it came');
  assert.equal(arrives(block(3), block(2, 1, WEEK - 1), null, null, trekking(3, 2)), false, 'another week’s forest');
  for (const from of ['sea', null, 'node-tidewall', 'passage-continent-1-w2900-z1'])
    assert.equal(arrives(block(1), from, null, null, trekking(1, 0)), false, String(from));
  assert.equal(arrives(block(1), HOME, null, null, trekking(1, 0, {}, MINUTE + 7 * 24 * 60)), false, 'week turned');
  assert.equal(arrives(block(1), HOME, null, null, { body: '{}', week: WEEK, web: () => null }), false, 'no trip');
  assert.equal(arrives(block(1), HOME, null, null, null), false, 'nothing to judge by');
});

test('a trip rejoins its own block, a copy of it, or the block its failed way left, and comes home from its way in', () => {
  assert.equal(arrives(block(2), block(2), null, null, trekking(2, 1)), true, 'a rejoin');
  assert.equal(arrives(block(2, 2), block(2), null, null, trekking(2, 1)), true, 'on to the next copy, one full');
  assert.equal(arrives(block(2), block(2), null, null, trekking(3, 2)), true, 'its way on failed');
  assert.equal(arrives(block(2), block(2), null, null, trekking(0, 2)), true, 'its way home failed');
  assert.equal(arrives(block(2), block(2), null, null, trekking(3, 1)), false, 'not of this block');
  assert.equal(arrives(HOME, block(2), null, null, trekking(0, 2)), true, 'home');
  assert.equal(arrives(HOME, block(2), null, null, trekking(0, 2, {}, MINUTE + 7 * 24 * 60)), true, 'week turned');
  assert.equal(arrives(HOME, block(2), null, null, trekking(3, 2)), false, 'went on, not home');
  assert.equal(arrives(HOME, block(3), null, null, trekking(0, 2)), false, 'home from another block');
  assert.equal(arrives('node-tidewall', block(2), null, null, trekking(0, 2)), false, 'home is its own hub town');
});

test('a reload mid-trip, in a block or its dungeon, this week or the next, logs back in at the hub town last stood in', () => {
  const cave = `${forestDungeonBase(HUB, WEEK, 3)}--run-ab12cd34`;
  const kept = (trip: Record<string, unknown>, minute = MINUTE): Passages => {
    const body = JSON.stringify({
      trek: { hub: HUB, week: WEEK, depth: 3, from: 2, ...trip },
      last: { kind: 'social', node: HUB, at: [0, 0, 0], facing: 0 },
    });
    return { body, week: weekOf(minute * 60_000), web: () => null };
  };
  // The hub town's node file reads it as a social space, which a kept body comes back to where it last stood.
  const hub: Reach = { continent: 'continent-1', coast: [], gatedFrom: [], locked: false, ports: [], social: true };
  const relog = (from: string, passages: Passages) => arrives(HOME, from, null, hub, passages, stoodIn(passages.body));
  const nextWeek = MINUTE + 7 * 24 * 60;
  assert.equal(relog(block(3), kept({})), true, 'from a block');
  assert.equal(relog(block(3), kept({}, nextWeek)), true, 'the week turned');
  assert.equal(relog(cave, kept({ dungeon: true }, nextWeek)), true, 'from its dungeon, the week turned');
  assert.equal(arrives(HOME, block(3), null, null, kept({})), false, "never by the forest's own way, gone on");
});

test('a trip is read from a kept body leniently', () => {
  const bare = { hub: HUB, week: WEEK, depth: 0, from: 0, dungeon: false };
  assert.deepEqual(tripOf('{"trek":{"hub":"underbough","week":2900}}'), bare);
  for (const body of [null, '', 'not json', '{}', '{"trek":null}', '{"trek":{"hub":1,"week":2900}}'])
    assert.equal(tripOf(body), null, String(body));
});

test('a block’s dungeon is a company’s run of four, opened from its block’s ask, gone into by its door and out into its block', () => {
  const cave = `${forestDungeonBase(HUB, WEEK, 3)}--run-ab12cd34`;
  assert.deepEqual(forestRoom(cave), { hub: HUB, week: WEEK, depth: 3, copy: 1, run: 'ab12cd34', dungeon: true });
  assert.ok(privateRun(cave), 'a run');
  const asked = JSON.parse((forestAsk(cave, MINUTE) as { ask: string }).ask) as Record<string, unknown>;
  assert.deepEqual(asked, { hub: HUB, week: WEEK, depth: 3, route: 'company', minute: MINUTE, dungeon: true });
  const gone = (depth: number) => trekking(depth, depth - 1, { dungeon: true });
  assert.equal(arrives(cave, block(3), null, null, gone(3)), true, 'in by its door');
  assert.equal(arrives(cave, block(3, 'ab12cd34'), null, null, gone(3)), true, 'from a company’s block');
  assert.equal(arrives(cave, block(3), null, null, trekking(3, 2)), false, 'not gone in by the door');
  assert.equal(arrives(cave, block(2), null, null, gone(2)), false, 'from another block');
  assert.equal(arrives(cave, HOME, null, null, gone(3)), false, 'from its hub town');
  assert.equal(arrives(cave, cave, null, null, gone(3)), true, 'a rejoin');
  assert.equal(arrives(block(3), cave, null, null, gone(3)), true, 'out into its block');
  assert.equal(arrives(block(4), cave, null, null, gone(4)), false, 'out into another block');
  assert.equal(arrives(HOME, cave, null, null, gone(3)), false, 'home from it');
  assert.equal(fillsAmmo(cave, block(3)), false, 'its door kept the ammunition, as a dungeon’s does');
  assert.equal(fillsAmmo(block(3), cave), false, 'and back out');
  assert.equal(fillsAmmo(block(4), block(3)), true, 'a block on');
  for (const copy of [block(3, 2), block(3, 'ab12cd34')]) assert.equal(fillsAmmo(copy, block(3)), false, copy);
  assert.equal(runMost(cave), RUN_MOST, 'it holds a regular dungeon’s run');
});
