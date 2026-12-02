import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Happening } from '../flow.ts';
import { socialNode } from '../nodes.ts';
import type { HomeDoor, NodeInfo } from '../worldData.ts';
import { CONFIRM_WITHIN_MS, homeUseAt, homesSeen } from './homeDoors.ts';
import { dwellingTrips } from './dwellingTrips.ts';
import { DwellingHere, standIn } from './dwellingHere.ts';
import { decoratedIn } from './decorated.ts';
import { tapsOn } from '../phoneRig.test.ts';

const DOOR: HomeDoor = { key: 'west-2', door: [100, 50], stand: [101.2, 50], facing: -Math.PI / 2 };
const OTHER: HomeDoor = { key: 'west-3', door: [100, 58], stand: [101.2, 58], facing: -Math.PI / 2 };
const NODE = { homes: [DOOR, OTHER] };

test("Overlook's plan hands its homes' doors to its social space as a node", () => {
  const social = {
    bounds: [0, 0, 10, 10],
    level: 0,
    ring: [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
    spawns: [[1, 1]],
    homes: [DOOR],
  } as const;
  const plan = {
    id: 'overlook',
    name: 'Overlook',
    motif: '',
    centre: [0, 0],
    harbour: null,
    social,
    pads: [],
  } as const;
  assert.deepEqual(socialNode(plan as unknown as Parameters<typeof socialNode>[0], 'continent-1').homes, [DOOR]);
});

test("a home's door offers it bought for its price, and a second press soon after buys it, as DFO's two-press did", () => {
  homesSeen([]);
  const entered: [string, boolean, string][] = [];
  const enter = (door: HomeDoor, buy: boolean, name: string) => entered.push([door.key, buy, name]);
  assert.equal(homeUseAt(NODE, 110, 50, enter, 0), null, 'away from every door');
  const first = homeUseAt(NODE, 101, 50.3, enter, 1_000);
  assert.equal(first?.words, 'Buy this home · 12,000 Aurem');
  assert.deepEqual(first?.at, DOOR.door, 'on a phone a tap on the door uses it');
  assert.ok(tapsOn(first, [DOOR.door[0], DOOR.door[1]], [101, 50.3]).thing);
  first?.run();
  const second = homeUseAt(NODE, 101, 50.3, enter, Date.now());
  assert.equal(second?.words, 'Press again to buy this home for 12,000 Aurem');
  assert.equal(homeUseAt(NODE, 101, 58, enter, Date.now())?.words, 'Buy this home · 12,000 Aurem', 'another door');
  assert.equal(
    homeUseAt(NODE, 101, 50.3, enter, Date.now() + CONFIRM_WITHIN_MS + 1)?.words,
    'Buy this home · 12,000 Aurem',
    'a first press forgotten after a while',
  );
  second?.run();
  assert.deepEqual(entered, [['west-2', true, 'your new home']]);
});

test('an owned home is entered by its owner, by whom its owner lets in, and named but shut to the rest', () => {
  homesSeen([
    { key: 'west-2', owner: 'Ada', entry: 'private', mine: true },
    { key: 'west-3', owner: 'Ben', entry: 'private', mine: false },
  ]);
  const entered: string[] = [];
  const enter = (door: HomeDoor, _buy: boolean, name: string) => entered.push(`${door.key} ${name}`);
  homeUseAt(NODE, 101, 50, enter)?.run();
  const shut = homeUseAt(NODE, 101, 58, enter);
  assert.deepEqual([shut?.words, shut?.idle], ["Ben's home", true]);
  shut?.run();
  homesSeen([{ key: 'west-3', owner: 'Ben', entry: 'company', mine: false }]);
  homeUseAt(NODE, 101, 58, enter)?.run();
  assert.deepEqual(entered, ['west-2 your home', "west-3 Ben's home"]);
});

test('into a home by its door and back out before it, the social space standing the player where they left it', async () => {
  const [travelled, into, onto]: [Happening[], unknown[], unknown[]] = [[], [], []];
  const trips = dwellingTrips({
    travel: (happening, work) => void (travelled.push(happening), work()),
    intoDwelling: (going) => Promise.resolve(void into.push(going)),
    ontoPatrol: (...asked) => Promise.resolve(void onto.push(asked)),
    ontoSea: () => Promise.resolve(void onto.push('sea')),
  });
  homesSeen([]);
  const overlook = { id: 'overlook-social', kind: 'social', homes: [DOOR] } as unknown as NodeInfo;
  trips.homeUse(overlook, 101, 50)?.run();
  trips.homeUse(overlook, 101, 50)?.run();
  assert.deepEqual(travelled, [{ kind: 'enter', node: 'home-west-2', name: 'your new home' }]);
  const going = into[0] as ConstructorParameters<typeof DwellingHere>[0];
  assert.deepEqual(
    [going.room, going.buy, going.back],
    ['home-west-2', true, { node: overlook, stand: DOOR.stand, facing: DOOR.facing + Math.PI }],
  );
  const foot = { outpost: null };
  const here = new DwellingHere(going, {
    say: () => undefined,
    course: () => undefined,
    tell: () => undefined,
    leave: () => trips.leaveDwelling(),
  });
  standIn(foot, here);
  decoratedIn(foot);
  assert.equal(trips.dwellingUse(4, 0.5)?.words, 'Leave');
  trips.dwellingUse(4, 0.5)?.run();
  assert.deepEqual(travelled.at(-1), { kind: 'leave', node: 'overlook-social', name: 'your new home' });
  const [node, facing, seas, arriving] = onto[0] as [NodeInfo, number, string, string];
  assert.deepEqual(
    [node.landings?.[0]?.at, node.landedAt, facing, seas, arriving],
    [DOOR.stand, 0, DOOR.facing + Math.PI, 'normal', 'relog'],
  );
});

test("into the player's own cabin from her deck, by their account's room, and back to the sea", async () => {
  const [travelled, into, onto]: [Happening[], unknown[], unknown[]] = [[], [], []];
  const trips = dwellingTrips({
    travel: (happening, work) => void (travelled.push(happening), work()),
    intoDwelling: (going) => Promise.resolve(void into.push(going)),
    ontoPatrol: () => Promise.resolve(),
    ontoSea: () => Promise.resolve(void onto.push('sea')),
  });
  trips.enterCabin('0f8e0c3a-1d2b-4c5d-8e9f-a0b1c2d3e4f5');
  const going = into[0] as ConstructorParameters<typeof DwellingHere>[0];
  assert.deepEqual(
    [going.kind, going.room, going.back],
    ['cabin', 'cabin-0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5', { sea: true }],
  );
  const foot = { outpost: null };
  standIn(
    foot,
    new DwellingHere(going, {
      say: () => undefined,
      course: () => undefined,
      tell: () => undefined,
      leave: () => undefined,
    }),
  );
  decoratedIn(foot);
  const { comingUpBy } = await import('./dwellingTrips.ts');
  comingUpBy(() => onto.push('on deck'));
  trips.leaveDwelling();
  assert.deepEqual(travelled.at(-1), { kind: 'surface', name: 'your cabin', fell: false });
  await new Promise((done) => setTimeout(done, 0));
  assert.deepEqual(onto, ['sea', 'on deck'], "back at sea, then onto her deck at the cabin's doors");
});

test('a player who owns a home is told so at the doors of the rest, and is not taken in to buy one', () => {
  homesSeen([{ key: 'west-3', owner: 'Ada', entry: 'private', mine: true }]);
  const entered: string[] = [];
  const door = homeUseAt(NODE, 101, 50, (each) => entered.push(each.key));
  assert.deepEqual([door?.words, door?.idle], ['You own a home already', true]);
  door?.run();
  assert.deepEqual(entered, []);
});
