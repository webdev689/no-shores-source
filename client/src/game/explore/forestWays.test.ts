import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { ForestDungeonDoor, ForestTract } from '../../rules/forestRules.ts';
import { answerText } from '../../player/gear.ts';
import { DOOR_WORDS } from '../isleLaw.ts';
import { forestRoom, forestRoomName } from '../rooms.ts';
import {
  BEFORE_DOOR_M,
  FALLEN,
  HOME_HOLD_S,
  INSIDE_WAY_M,
  REFUSED,
  RIDE_REACH_M,
  SHUT,
  TURNED,
  WAY_REACH_M,
  atDoor,
  atRide,
  blockAsk,
  blockPlace,
  heldTo,
  trekHeard,
  trekIn,
  veilWords,
  wayAt,
  wayOffer,
} from './forestWays.ts';

/** A tract in short: its way in at the west end of its trail, facing east into it, its way on at the east end facing
 *  west, its arrival just inside its way in. */
const TRACT = {
  stop: { depth: 3, kind: 'stand', name: 'The Stand' },
  climate: 'temperate',
  regionAt: [1000, 2000],
  ring: [
    [-150, -150],
    [150, -150],
    [150, 150],
    [-150, 150],
  ],
  sites: {
    arrive: [-110, 0],
    facing: Math.PI / 2,
    wayIn: { at: [-120, 0], facing: Math.PI / 2 },
    wayOn: { at: [120, 0], facing: -Math.PI / 2 },
  },
} as unknown as ForestTract;

const HUB = { continent: 'continent-1' };
const UNDERBOUGH = 'Underbough';

test('a block’s way on leads on, and its way in back a block, held home, and from the first block only home', () => {
  assert.equal(wayAt(TRACT.sites, 120 - WAY_REACH_M, 0), 'on');
  assert.equal(wayAt(TRACT.sites, -120, WAY_REACH_M), 'in');
  assert.equal(wayAt(TRACT.sites, 0, 0), null, 'between them, neither');
  const open = { turned: false, shut: false };
  assert.deepEqual(wayOffer('on', 3, 'The Glade', UNDERBOUGH, open), { words: 'Go on', press: 'on' });
  assert.deepEqual(wayOffer('in', 3, 'The Glade', UNDERBOUGH, open), {
    words: 'Back to The Glade',
    under: 'Hold to go home to Underbough',
    press: 'back',
    hold: 'home',
  });
  assert.deepEqual(wayOffer('in', 1, null, UNDERBOUGH, open), { words: 'Home to Underbough', press: 'home' });
  const turned = { turned: true, shut: false };
  assert.deepEqual(wayOffer('on', 3, 'The Glade', UNDERBOUGH, turned), { words: TURNED, press: null }, 'week turned');
  assert.deepEqual(wayOffer('in', 3, 'The Glade', UNDERBOUGH, turned), { words: 'Home to Underbough', press: 'home' });
  assert.ok(atRide([200, 0], 200 - RIDE_REACH_M, 0) && !atRide([200, 0], 200 - RIDE_REACH_M - 1, 0));
});

test('E let go of at a way in goes back, and held long enough home', () => {
  assert.equal(heldTo(0.2, true), null, 'held still');
  assert.equal(heldTo(0.2, false), 'back');
  assert.equal(heldTo(HOME_HOLD_S, true), 'home');
  assert.equal(heldTo(HOME_HOLD_S + 1, false), 'home');
});

test('a block stands the player at its arrival, or come back just inside its way on facing in, as its room does', () => {
  const room = forestRoomName('underbough', 2900, 3);
  const arrived = blockPlace(TRACT, room, HUB, 'in');
  assert.deepEqual([arrived.node.spawns, arrived.facing], [[[-110, 0]], Math.PI / 2]);
  assert.deepEqual([arrived.node.id, arrived.node.name, arrived.node.continent], [room, 'The Stand', 'continent-1']);
  const back = blockPlace(TRACT, room, HUB, 'back');
  const [[x = NaN, y = NaN] = []] = back.node.spawns;
  assert.ok(Math.abs(x - 112) < 1e-9 && Math.abs(y) < 1e-9, `8 m inside the way on: ${x}, ${y}`);
  assert.equal(back.facing, -Math.PI / 2);
  assert.equal(veilWords('The Stand', 3), 'The Stand · Depth 3');
  assert.deepEqual(JSON.parse(blockAsk('underbough', 2900, 3, 29_230_000)), {
    hub: 'underbough',
    week: 2900,
    depth: 3,
    route: 'public',
    minute: 29_230_000,
  });
});

test('an ask of the forest is heard as yes once the trip moves, refused in the forest’s own words, or unanswered', () => {
  const trek = { hub: 'underbough', week: 2900, depth: 2, from: 1 };
  const asked = { answered: 4, trek };
  assert.equal(trekHeard(asked, { answered: 5, answer: 0, trek: { ...trek, depth: 3, from: 2 } }, false), 'yes');
  assert.equal(trekHeard({ answered: 4, trek: null }, { answered: 5, answer: 0, trek }, false), 'yes', 'set out');
  assert.deepEqual(trekHeard(asked, { answered: 5, answer: 189, trek }, false), { refused: 189 }, 'come closer');
  assert.deepEqual(trekHeard(asked, { answered: 5, answer: 184, trek }, false), { refused: 184 }, 'fallen');
  assert.equal(trekHeard(asked, { answered: 5, answer: 16, trek }, false), null, 'another ask’s refusal');
  assert.equal(trekHeard(asked, { answered: 4, answer: 189, trek }, false), null, 'an answer heard before');
  assert.equal(trekHeard(asked, { answered: 4, answer: 0, trek }, true), 'unanswered');
});

test('a room took the player once the kept character’s trip is in that very block', () => {
  const trek = { hub: 'underbough', week: 2900, depth: 2, from: 1 };
  assert.ok(trekIn(forestRoom('forest-underbough-w2900-d2--3'), trek));
  assert.ok(!trekIn(forestRoom('forest-underbough-w2900-d3'), trek), 'another block');
  assert.ok(!trekIn(forestRoom('forest-underbough-w2901-d2'), trek), 'another week');
  assert.ok(!trekIn(forestRoom('forest-underbough-w2900-d2'), null), 'no trip yet');
  assert.ok(!trekIn(null, trek));
});

test('a barren block’s way on stays closed while its waves stand, and its ways back and home never do', () => {
  const shut = { turned: false, shut: true };
  assert.deepEqual(wayOffer('on', 3, 'The Glade', UNDERBOUGH, shut), { words: SHUT, press: null });
  assert.equal(wayOffer('in', 3, 'The Glade', UNDERBOUGH, shut).press, 'back');
  assert.equal(wayOffer('in', 3, 'The Glade', UNDERBOUGH, shut).hold, 'home');
  assert.equal(SHUT, 'The way on stays closed until the last wave is down');
  assert.equal(answerText(192), `${SHUT}.`, 'the room’s refusal says so');
  const trek = { hub: 'underbough', week: 2900, depth: 2, from: 1 };
  assert.deepEqual(trekHeard({ answered: 4, trek }, { answered: 5, answer: 192, trek }, false), { refused: 192 });
});

test('a block’s dungeon’s door is offered within reach, and one come out of it stands before it facing out', () => {
  const door: ForestDungeonDoor = {
    ...{ at: [40, 30], facing: Math.PI, module: null, blocks: [] },
    ...{ style: 'crypt', seed: 7, tier: 'elite' },
  };
  assert.ok(atDoor(door, 40, 30 + WAY_REACH_M) && !atDoor(door, 40, 31 + WAY_REACH_M));
  assert.equal(DOOR_WORDS[door.style], 'Descend into the crypt', 'its words a sea island’s door’s');
  const out = blockPlace({ ...TRACT, door }, forestRoomName('underbough', 2900, 3), HUB, 'dungeon');
  const [[x = NaN, y = NaN] = []] = out.node.spawns;
  assert.ok(Math.abs(x - 40) < 1e-9 && Math.abs(y - 31.5) < 1e-9, `1.5 m before the door: ${x}, ${y}`);
  assert.equal(out.facing, Math.PI);
  const trek = { hub: 'underbough', week: 2900, depth: 2, from: 1 };
  assert.equal(
    trekHeard({ answered: 4, trek }, { answered: 5, answer: 0, trek: { ...trek, dungeon: true } }, false),
    'yes',
  );
});

test('the page’s forest reaches, stands and refusals are the room’s', async () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs); the room answers a refusal as its number plus one.
  const written = await readFile(new URL('../../../../target/protocol/room-numbers.json', import.meta.url), 'utf8');
  const { forest } = JSON.parse(written) as { forest: Record<string, number> };
  assert.deepEqual(
    [WAY_REACH_M, RIDE_REACH_M, INSIDE_WAY_M, BEFORE_DOOR_M, FALLEN, REFUSED.first, REFUSED.last],
    [
      ...[forest.wayReachM, forest.rideReachM, forest.insideWayM, forest.beforeDoorM],
      ...[(forest.fallen ?? NaN) + 1, (forest.noTrek ?? NaN) + 1, (forest.wavesStanding ?? NaN) + 1],
    ],
  );
});
