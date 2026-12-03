import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Happening } from '../flow.ts';
import { socialNode } from '../nodes.ts';
import type { HomeDoor, NodeInfo } from '../worldData.ts';
import { drawn } from '../menuForTests.ts';
import { CONFIRM_WITHIN_MS, DOOR_IDS, doorSeen, homeDoorPage, homeUseAt, homesChanged } from './homeDoors.ts';
import { keepGuild } from '../guild/guildHeld.ts';
import type { AccountLink, HouseDoor } from '../../network/accounts.ts';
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

/** The gear window as the door's page opens and shuts it. */
const openings: unknown[] = [];
Object.assign(globalThis, {
  dispatchEvent: (event: CustomEvent) => (openings.push(event.detail), true),
});

/** Homes' own ids, as the page mints them. */
const [ADA, OWN] = ['ada0000000000000', 'abc0000000000000'];
const VILLA: HomeDoor = { key: 'villa-1', door: [200, 50], stand: [201.2, 50], facing: -Math.PI / 2 };

test("a house's door offers a home bought for its price where the player owns none, and a second press soon after buys it, as DFO's two-press did", () => {
  doorSeen('west-2', { own: null, homes: [] });
  const entered: [string, string, boolean, string][] = [];
  const enter = (door: HomeDoor, home: string, buy: boolean, name: string) => entered.push([door.key, home, buy, name]);
  assert.equal(homeUseAt(NODE, 110, 50, enter, 0), null, 'away from every door');
  const first = homeUseAt(NODE, 101, 50.3, enter, 1_000);
  assert.equal(first?.words, 'Buy a home here · 12,000 Aurem');
  assert.deepEqual(first?.at, DOOR.door, 'on a phone a tap on the door uses it');
  assert.ok(tapsOn(first, [DOOR.door[0], DOOR.door[1]], [101, 50.3]).thing);
  first?.run();
  const second = homeUseAt(NODE, 101, 50.3, enter, Date.now());
  assert.equal(second?.words, 'Press again to buy a home here for 12,000 Aurem');
  assert.equal(homeUseAt(NODE, 101, 58, enter, Date.now())?.words, 'Buy a home here · 12,000 Aurem', 'another door');
  assert.equal(
    homeUseAt(NODE, 101, 50.3, enter, Date.now() + CONFIRM_WITHIN_MS + 1)?.words,
    'Buy a home here · 12,000 Aurem',
    'a first press forgotten after a while',
  );
  second?.run();
  assert.deepEqual(
    entered.map(([key, , buy, name]) => [key, buy, name]),
    [['west-2', true, 'your new home']],
  );
  assert.match(entered[0]?.[1] ?? '', /^[0-9a-f]{16}$/, 'a home of its own minted behind the door');
  doorSeen('villa-1', { own: null, homes: [] });
  const villa = homeUseAt({ homes: [VILLA] }, 201, 50, enter);
  assert.equal(villa?.words, 'Buy a home here · 48,563 Aurem', "a house of Underbough's for its floors");
});

test("one's own home is entered by its door, and one owned behind another door is named at this", () => {
  doorSeen('west-2', { own: { key: 'west-2', id: OWN }, homes: [] });
  doorSeen('west-3', { own: { key: 'west-2', id: OWN }, homes: [] });
  const entered: string[] = [];
  const enter = (door: HomeDoor, home: string, buy: boolean, name: string) =>
    entered.push(`${door.key} ${home} ${buy} ${name}`);
  homeUseAt(NODE, 101, 50, enter)?.run();
  const elsewhere = homeUseAt(NODE, 101, 58, enter);
  assert.deepEqual([elsewhere?.words, elsewhere?.idle], ['You own a home already', true]);
  elsewhere?.run();
  assert.deepEqual(entered, [`west-2 ${OWN} false your home`]);
});

test("where others' homes behind a door let the player in, its page lists them to choose from, their own and a buy with them", () => {
  doorSeen('west-2', {
    own: null,
    homes: [
      { id: ADA, owner: 'Ada' },
      { id: 'bbb0000000000000', owner: null },
    ],
  });
  const entered: string[] = [];
  const enter = (door: HomeDoor, home: string, buy: boolean, name: string) =>
    entered.push(`${door.key} ${home} ${buy} ${name}`);
  const choose = homeUseAt(NODE, 101, 50, enter);
  assert.equal(choose?.words, 'Choose a home to enter');
  openings.length = 0;
  choose?.run();
  assert.deepEqual(openings, [{ view: 'door' }], "the door's page opened");
  const page = drawn(homeDoorPage);
  page.frame();
  assert.equal(page.shows(), "HOMES HERE | Enter Ada's home | Enter Someone's home | Buy a home here · 12,000 Aurem");
  page.click(DOOR_IDS.home(ADA));
  assert.deepEqual(entered, [`west-2 ${ADA} false Ada's home`]);
  assert.deepEqual(openings.at(-1), { view: 'door', toggle: true }, 'and shut as they go');
  page.click(DOOR_IDS.buy);
  assert.ok(page.shows().includes('Press again to buy a home here for 12,000 Aurem'), page.shows());
  page.click(DOOR_IDS.buy);
  assert.match(entered.at(-1) ?? '', /^west-2 [0-9a-f]{16} true your new home$/);
  doorSeen('west-2', { own: { key: 'west-2', id: OWN }, homes: [{ id: ADA, owner: 'Ada' }] });
  homeUseAt(NODE, 101, 50, enter)?.run();
  page.frame();
  assert.equal(page.shows(), "HOMES HERE | Enter your home | Enter Ada's home", 'their own first, and no buy');
  page.click(DOOR_IDS.home(OWN));
  assert.equal(entered.at(-1), `west-2 ${OWN} false your home`);
  doorSeen('west-2', { own: { key: 'east-1', id: OWN }, homes: [{ id: ADA, owner: 'Ada' }] });
  homeUseAt(NODE, 101, 50, enter)?.run();
  page.frame();
  assert.equal(page.shows(), "HOMES HERE | Enter Ada's home | You own a home already.", 'theirs elsewhere');
});

test('into a home by its door and back out before it, the social space standing the player where they left it', async () => {
  const [travelled, into, onto]: [Happening[], unknown[], unknown[]] = [[], [], []];
  const trips = dwellingTrips({
    travel: (happening, work) => void (travelled.push(happening), work()),
    intoDwelling: (going) => Promise.resolve(void into.push(going)),
    ontoPatrol: (...asked) => Promise.resolve(void onto.push(asked)),
    ontoSea: () => Promise.resolve(void onto.push('sea')),
  });
  doorSeen('west-2', { own: null, homes: [] });
  const overlook = { id: 'overlook-social', kind: 'social', homes: [DOOR] } as unknown as NodeInfo;
  trips.homeUse(overlook, 101, 50)?.run();
  trips.homeUse(overlook, 101, 50)?.run();
  const going = into[0] as ConstructorParameters<typeof DwellingHere>[0];
  assert.match(going.room, /^home-west-2-[0-9a-f]{16}$/, 'a home of its own behind the door');
  assert.deepEqual(travelled, [{ kind: 'enter', node: going.room, name: 'your new home' }]);
  assert.deepEqual(
    [going.key, going.buy, going.back],
    ['west-2', true, { node: overlook, stand: DOOR.stand, facing: DOOR.facing + Math.PI }],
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

// Last, as it holds an accounts link for the rest of this file.
test('signed in, a door offers no buy until the accounts answer, and forgets the home in it once one is bought or sold', async () => {
  const answers: ((door: HouseDoor | string) => void)[] = [];
  const link = { guild: () => Promise.resolve('away'), homesAt: () => new Promise((done) => answers.push(done)) };
  Object.assign(globalThis, { addEventListener: () => undefined });
  await keepGuild(link as unknown as AccountLink);
  const bought: boolean[] = [];
  const enter = (_door: HomeDoor, _home: string, buy: boolean) => bought.push(buy);
  const east = { homes: [{ ...DOOR, key: 'east-1' }] };
  const use = (now: number) => homeUseAt(east, 101, 50, enter, now);
  const settled = () => new Promise((done) => setTimeout(done, 0));
  for (const now of [0, 1, 2]) use(now)?.run();
  assert.deepEqual([use(3)?.words, use(3)?.idle, bought], ['Loading…', true, []], 'not read yet: no buy');
  answers.shift()?.('The accounts are away.');
  await settled();
  assert.equal(use(4)?.words, 'Loading…', 'a read that failed offers no buy either');
  use(30_000);
  answers.shift()?.({ own: { key: 'east-1', id: OWN }, homes: [] });
  await settled();
  assert.equal(use(30_001)?.words, 'Enter your home');
  homesChanged();
  assert.equal(use(30_002)?.words, 'Loading…', 'sold: its home no longer offered');
  homesChanged();
  answers.shift()?.({ own: { key: 'east-1', id: OWN }, homes: [] });
  await settled();
  assert.equal(use(30_003)?.words, 'Loading…', 'nor by a read begun before it was sold');
});
