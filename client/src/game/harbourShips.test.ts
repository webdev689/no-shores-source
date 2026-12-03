import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { QuestState } from '../network/questMessages.ts';
import { HULL_NAMES } from '../ships/hulls.ts';
import { AWAY, HarbourShips, gettingAway } from './harbourShips.ts';
import { QUESTS } from './quests/questBook.ts';

/** A harbour's moorings as its layout writes them: the berth beside its quay, its bow east along the quay with the sea
 *  to the north, and two ships at anchor off it. */
const MOORINGS = [
  [100, 200, Math.PI / 2],
  [150, -100, 1.8],
  [60, -150, 1.4],
] as const;
const LAYOUTS = [{ id: 'tollhaven', moorings: MOORINGS }];
const HARBOUR = { id: 'tollhaven' };
const STILL = { swell: undefined };

const TOLLHAVEN = QUESTS.findIndex((quest) => quest.id === 'tollhaven') + 1;
const taskOf = (id: string) => QUESTS[TOLLHAVEN - 1]?.tasks.findIndex((task) => task.id === id) ?? -1;
const lane = (task: string): QuestState => ({
  quest: TOLLHAVEN,
  task: taskOf(task),
  counts: [],
  done: [],
  choices: [],
  at: null,
});
const [AT_CALDER, CALDER_BEATEN] = [lane('portreeve-calder'), lane('set-sail')];

test("a harbour's moorings are the Grey Tithe's ships, a frigate at the berth and others at anchor, crews aboard", () => {
  const ships = new HarbourShips().lying(HARBOUR, LAYOUTS, AT_CALDER, 0, 0, STILL);
  assert.deepEqual(
    ships.map(({ x, y, heading, hull }) => [x, y, heading, HULL_NAMES[hull]]),
    [
      [100, 200, Math.PI / 2, 'frigate'],
      [150, -100, 1.8, 'brig'],
      [60, -150, 1.4, 'schooner'],
    ],
  );
  assert.ok(ships.every((ship) => ship.look?.side === 'tithe' && ship.crew?.faction === 1));
  assert.deepEqual(new HarbourShips().lying({ id: 'saltgrass-downs' }, LAYOUTS, AT_CALDER, 0, 0, STILL), []);
});

test('once Calder is beaten the ship at the berth sets her sails, sails out to sea and is gone; those at anchor stay', () => {
  const harbour = new HarbourShips();
  harbour.lying(HARBOUR, LAYOUTS, AT_CALDER, 0, 0, STILL);
  const frame = (clock: number) => harbour.lying(HARBOUR, LAYOUTS, CALDER_BEATEN, 0.5, clock, STILL);
  const setting = frame(10)[0];
  assert.deepEqual([setting?.x, setting?.y, setting?.way], [100, 200, 0], 'her sails set where she lies');
  assert.ok(setting?.rig, 'a rig of her own');
  const out = frame(10 + AWAY.setS + 30)[0];
  assert.ok(out && out.y < 200 - AWAY.turnM - 100, `out to the north, to sea: ${out?.y}`);
  assert.ok(out && Math.abs(out.heading) < 1e-9, 'heading out to sea');
  assert.ok((out?.way ?? 0) > 0);
  const gone = frame(10 + 600);
  assert.deepEqual(
    gone.map((ship) => [ship.x, ship.y]),
    [
      [150, -100],
      [60, -150],
    ],
  );
  assert.equal(frame(10 + 601).length, 2, 'and she never comes back');
});

test('a harbour first seen with Calder already beaten has no ship at the berth, nor one before the story is heard', () => {
  assert.equal(new HarbourShips().lying(HARBOUR, LAYOUTS, CALDER_BEATEN, 0, 0, STILL).length, 2, 'gone already');
  assert.equal(new HarbourShips().lying(HARBOUR, LAYOUTS, undefined, 0, 0, STILL).length, 2, 'not yet known');
});

test('getting away, she sails ahead along her bearing, turns to port onto the channel and keeps on down it', () => {
  const berth = [0, 0, Math.PI / 2] as const;
  assert.deepEqual(gettingAway(berth, AWAY.setS / 2), { x: 0, y: 0, heading: Math.PI / 2, way: 0 });
  const turning = gettingAway(berth, AWAY.setS + 5);
  assert.ok(turning && turning.x > 0 && turning.y < 0, 'ahead and out at once');
  assert.ok(turning && turning.heading < Math.PI / 2 && turning.heading > 0, 'turning to port');
  const straight = gettingAway(berth, AWAY.setS + 25);
  assert.ok(straight && Math.abs(straight.x - AWAY.turnM) < 1e-6, 'down the channel, square to the quay');
  assert.equal(gettingAway(berth, 10_000), null, 'gone');
});
