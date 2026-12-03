import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ForestTract } from '../../rules/forestRules.ts';
import { forestRoom, forestRoomName } from '../rooms.ts';
import {
  HOME_HOLD_S,
  RIDE_REACH_M,
  TURNED,
  WAY_REACH_M,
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
  assert.deepEqual(wayOffer('on', 3, 'The Glade', UNDERBOUGH, false), { words: 'Go on', press: 'on' });
  assert.deepEqual(wayOffer('in', 3, 'The Glade', UNDERBOUGH, false), {
    words: 'Back to The Glade',
    under: 'Hold to go home to Underbough',
    press: 'back',
    hold: 'home',
  });
  assert.deepEqual(wayOffer('in', 1, null, UNDERBOUGH, false), { words: 'Home to Underbough', press: 'home' });
  assert.deepEqual(wayOffer('on', 3, 'The Glade', UNDERBOUGH, true), { words: TURNED, press: null }, 'week turned');
  assert.deepEqual(wayOffer('in', 3, 'The Glade', UNDERBOUGH, true), { words: 'Home to Underbough', press: 'home' });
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
  const arrived = blockPlace(TRACT, room, HUB, false);
  assert.deepEqual([arrived.node.spawns, arrived.facing], [[[-110, 0]], Math.PI / 2]);
  assert.deepEqual([arrived.node.id, arrived.node.name, arrived.node.continent], [room, 'The Stand', 'continent-1']);
  const back = blockPlace(TRACT, room, HUB, true);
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
