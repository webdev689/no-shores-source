import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portCities } from './worldData.ts';
import { SeaWord, linesOf, washedUpWords } from './seaWord.ts';

const FACTS = {
  engageM: 750,
  holdReachM: 1_642.8,
  repairReachM: 3_000,
  homeReachM: 10_000,
  travelShortM: 400,
  shipNames: [],
};

test('the sea’s word becomes the player’s lines: washing up, a piece that gave nothing, a ship joining, its colours struck', () => {
  const kinds = new Map([[8, 'chest']]);
  const names = new Map([
    [1, 'Tithe Brig'],
    [2, 'Overlook Brig'],
  ]);
  const boardable = (ship: number) => ship === 1;
  const lines = linesOf(
    [
      [20, 100, 1, 1],
      [21, 101, 7, 3, 1, 0],
      [21, 101, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      [22, 102, 0, 1, 3, 1],
      [22, 103, 4, 0, 0, 0],
    ],
    [
      { kind: 'Struck', tick: 99, ship: 1 },
      { kind: 'Boarding', tick: 100, ship: 1 },
      { kind: 'Struck', tick: 100, ship: 2 },
    ],
    { kinds, ports: ['Overlook', 'Sunspire', 'Rimeholt'], nameOf: (ship) => names.get(ship) ?? null, boardable },
  );
  assert.deepEqual(lines, [
    'The Tithe Brig gives up. Come alongside and press E to board.',
    'Boarders away to the Tithe Brig.',
    'The Overlook Brig gives up.',
    'Your ship went down. Washed up at Sunspire. Your ship lies in its roadstead.',
    'Gathered a chest: nothing fit.',
    'The Tithe Schooner joined the fight.',
    'Player 4 joined the fight.',
  ]);
});

test('a piece gathered that held anything is left to the feed, which tells it from the gear', () => {
  const words = { kinds: new Map(), ports: [], nameOf: () => null, boardable: () => false };
  for (const held of [
    [21, 1, 7, 5, 0, 0, 0, 0, 0, 0, 0],
    [21, 1, 7, 0, 0, 0, 4, 0, 0, 0, 0],
    [21, 1, 7, 0, 0, 0, 0, 0, 0, 0, 1],
  ])
    assert.deepEqual(linesOf([held], [], words), [], `${held.join(',')}`);
});

test('the ship’s repair reads its time left, whole, or how to have it, by the rules’ reach', () => {
  const word = new SeaWord([], FACTS);
  assert.equal(word.repairWords({ whole: false, left: 12.2 }), 'Repairing · 13 s');
  assert.equal(word.repairWords({ whole: true, left: 0 }), 'The ship is whole');
  assert.equal(word.repairWords({ whole: false, left: 0 }), 'Repair: free, at rest within 3 km of a port city');
  assert.equal(word.repairWords(null), 'Repair at sea, near a port city');
  assert.match(new SeaWord([], { ...FACTS, repairReachM: 1_500 }).repairWords({ whole: false, left: 0 }), /1\.5 km/);
});

test('washed up, the player walks into the social space of the port city they washed up at once its landmass is open', () => {
  const ports = portCities(
    [
      { id: 'overlook', name: 'Overlook', continent: 'continent-1' },
      { id: 'saltmarsh', name: 'Saltmarsh', continent: 'continent-2' },
      { id: 'sunspire', name: 'Sunspire', continent: 'continent-3' },
    ],
    ['overlook', 'sunspire', 'rimeholt'],
  );
  const word = new SeaWord(ports, FACTS);
  const room = {
    flotsam: [],
    takeTold: () => ({ naval: [], told: [[20, 5, 1, 1]] }),
    shipNamed: () => null,
  } as unknown as Parameters<SeaWord['step']>[0];
  word.step(room);
  const nodes = [{ id: 'sunspire-social' }, { id: 'sunspire-docks' }];
  assert.equal(word.ashore({ id: 'continent-1', nodes }), null, 'that port’s landmass is not open yet');
  const ashore = word.ashore({ id: 'continent-3', nodes });
  assert.deepEqual(ashore, {
    node: { id: 'sunspire-social' },
    washUp: { kind: 'wash-up', node: 'sunspire-social', words: washedUpWords('Sunspire') },
  });
  assert.equal(washedUpWords('Sunspire'), 'Washed up at Sunspire. Your ship lies in its roadstead.');
  assert.equal(word.ashore({ id: 'continent-3', nodes }), null, 'taken once');
});

test('washed up on a found island, the player is told so and walks ashore there, taken once', () => {
  const lines = linesOf([[20, 100, -1, 1, 9]], [], {
    kinds: new Map(),
    ports: ['Overlook'],
    nameOf: () => null,
    boardable: () => false,
  });
  assert.deepEqual(lines, [`Your ship went down. ${washedUpWords('an island you found', true)}`]);
  const word = new SeaWord([], FACTS);
  const room = {
    flotsam: [],
    takeTold: () => ({ naval: [], told: [[20, 100, -1, 1, 9]] }),
    shipNamed: () => null,
  } as unknown as Parameters<SeaWord['step']>[0];
  word.step(room);
  assert.equal(word.takeWashedIsle(), 9);
  assert.equal(word.takeWashedIsle(), null);
});

test('each line of the sea’s word stands as a notice for a while, as DFO’s toasts do, several at once', () => {
  const told = [[[22, 1, 0, 1, 3, 1]], [[22, 2, 4, 0, 0, 0]], []];
  const room = {
    flotsam: [],
    takeTold: () => ({ naval: [], told: told.shift() ?? [] }),
    shipNamed: () => null,
  } as unknown as Parameters<SeaWord['step']>[0];
  const word = new SeaWord([], FACTS);
  assert.deepEqual(word.notices(room, 0), ['The Tithe Schooner joined the fight.']);
  assert.deepEqual(word.notices(room, 1), ['The Tithe Schooner joined the fight.', 'Player 4 joined the fight.']);
  assert.deepEqual(word.notices(room, 6.5), ['Player 4 joined the fight.'], 'each stands its own while');
  assert.deepEqual(word.notices(null, 8), []);
});

test('a line the sea says again stands newest, once', () => {
  const told = [[[22, 1, 4, 0, 0, 0]], [[22, 2, 5, 0, 0, 0]], [[22, 3, 4, 0, 0, 0]]];
  const room = {
    flotsam: [],
    takeTold: () => ({ naval: [], told: told.shift() ?? [] }),
    shipNamed: () => null,
  } as unknown as Parameters<SeaWord['step']>[0];
  const word = new SeaWord([], FACTS);
  word.notices(room, 0);
  word.notices(room, 1);
  assert.deepEqual(word.notices(room, 2), ['Player 5 joined the fight.', 'Player 4 joined the fight.']);
});
