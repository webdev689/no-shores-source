import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { dungeonTrips, type TripFoot, type TripGame } from './dungeonTrips.ts';
import type { Happening } from './flow.ts';
import type { Difficulty } from '../heldmap/heldMap.ts';
import type { NodeInfo } from './worldData.ts';
import { BEFORE_DOOR_M } from './entrances.ts';
import { askLayout } from './dungeonLayout.ts';
import { mouthOf, PER_PATROL } from './missions.ts';
import { activitiesAt } from './activities.ts';
import { WORLD_CLOCK, roomNow } from '../sky/worldClock.ts';
import type { AccountLink } from '../network/accounts.ts';
import { delveInstance } from '../../../server/roomNames.ts';
import { regionDungeons } from '../../../server/regionDungeons.ts';
import { delveLaid } from './guild/delveRoom.ts';
import { keepGuild } from './guild/guildHeld.ts';
import { weekOf } from './guild/guildLaw.ts';
import { groundOf, outOfGate } from './guild/outpostHere.ts';

const bytes = await readFile(
  builtFile(new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)),
);
const module = WebAssembly.compile(bytes);
const patrol = { id: 'saltgrass-downs', name: 'The Saltgrass Downs', kind: 'patrol' } as NodeInfo;

/** The landmass shown, by its id, and each landmass's nodes as it lays them. */
type Lands = { shown: string; readonly laid: Readonly<Record<string, readonly NodeInfo[]>> };

/** No landmass's nodes, for a game that goes into no mission's run on land. */
const NO_LAND: Pick<TripGame, 'intoLandRun' | 'intoForestRun' | 'landNodes' | 'onLand'> = {
  intoLandRun: async () => undefined,
  intoForestRun: async () => undefined,
  landNodes: () => [],
  onLand: (_continent, work) => work(),
};

/** A game whose trips are written down rather than taken, the player standing where `here` says (on the landmass
 *  `here.lands` shows) and their company playing in `places`; a run's instance and minute pinned unless `pinned` is
 *  false. A trip that fails is kept, and `settled` fails with it. */
function recorded(
  here: { foot: object | null; lands?: Lands },
  places: readonly (string | null)[] = [],
  pinned = true,
) {
  const [happenings, ways, travels] = [[] as Happening[], [] as unknown[][], [] as Promise<void>[]];
  const [shown, failed] = [[] as unknown[], [] as unknown[]];
  const game: TripGame = {
    foot: () => here.foot as TripFoot | null,
    travel: (happening, work) => {
      happenings.push(happening);
      travels.push(work().catch((error: unknown) => void failed.push(error)));
    },
    module,
    intoDungeon: async (outside, dungeon, layout, seas) => {
      ways.push(['into', outside.text, dungeon.room, layout.name, seas]);
      here.foot = { ...here.foot, dungeon: { patrol: outside.node, ...dungeon, layout }, seas };
    },
    intoLandRun: async (into) => {
      ways.push(['land run', into.land, into.room, into.zone.id]);
      here.foot = { ...here.foot, landRun: into };
    },
    intoForestRun: async (mission, room, zone) => {
      ways.push(['forest run', mission.id, room, zone.id]);
      here.foot = { ...here.foot, landRun: { mission: mission.id, room, zone } };
    },
    landNodes: () => (here.lands ? (here.lands.laid[here.lands.shown] ?? []) : []),
    onLand: async (continent, work) => {
      if (here.lands && here.lands.shown !== continent) {
        ways.push(['open', continent]);
        here.lands.shown = continent;
      }
      await work();
    },
    ontoPatrol: async (onto, facing, seas, arriving, guild) => {
      ways.push(['onto', onto.id, facing, seas, arriving, ...(guild === undefined ? [] : [guild])]);
    },
    ontoSea: async (back) => {
      ways.push(['sea', back]);
    },
    companyPlaces: async () => places,
    drawers: { props: null, show: (_layout, _outside, entrance) => void shown.push(entrance) },
  };
  const settled = async () => {
    await module;
    await new Promise((done) => setImmediate(done));
    await Promise.all(travels);
    if (failed.length > 0) throw failed[0];
  };
  const trips = pinned
    ? dungeonTrips(game, { instance: () => 'k3j4h5g6', minute: () => 29_919_420 })
    : dungeonTrips(game);
  return { trips, happenings, ways, shown, settled };
}

const elite = (id: string, name: string) => ({ id, name, kind: 'dungeon' }) as NodeInfo;
const standing = (node: NodeInfo, seas: Difficulty) => ({
  node,
  text: 'the node file',
  dungeon: null,
  seas,
  held: { entrances: { entrances: [] } },
});

test('a trip into a dungeon and out again keeps the seas of the room the player stands in', async () => {
  const onPatrol = { node: patrol, text: 'the node file', dungeon: null, seas: 'abyss' as Difficulty };
  const { trips, happenings, ways, settled } = recorded({
    foot: { ...onPatrol, held: { entrances: { entrances: [] } } },
  });
  trips.enter(1, 'Gloamford Bastion');
  await settled();
  trips.leave();
  await settled();
  assert.deepEqual(ways, [
    ['into', 'the node file', 'node-saltgrass-downs--abyss--dungeon-1--run-k3j4h5g6', 'Gloamford Bastion', 'abyss'],
    ['onto', 'saltgrass-downs', 0, 'abyss', undefined],
  ]);
  assert.deepEqual(
    happenings.map((happening) => happening.kind),
    ['enter', 'leave'],
  );
});

test('the veil stays until the dungeon is shown, its styles’ pieces come', async () => {
  const onPatrol = { node: patrol, text: '', dungeon: null, seas: 'normal' as Difficulty };
  const here = { foot: { ...onPatrol, held: { entrances: { entrances: [] } } } as object | null };
  let shown = () => undefined as void;
  const showing = new Promise<void>((done) => (shown = done));
  const travels: Promise<void>[] = [];
  const game: TripGame = {
    foot: () => here.foot as TripFoot | null,
    travel: (_happening, work) => travels.push(work()),
    module,
    intoDungeon: async () => undefined,
    ...NO_LAND,
    ontoPatrol: async () => undefined,
    ontoSea: async () => undefined,
    companyPlaces: async () => [],
    drawers: { props: null, show: () => showing },
  };
  dungeonTrips(game).enter(0, 'The Crypt');
  await module;
  let finished = false;
  const travelled = Promise.all(travels).then(() => (finished = true));
  await new Promise((done) => setImmediate(done));
  assert.equal(finished, false, 'still behind the veil');
  shown();
  await travelled;
  assert.equal(finished, true);
});

test("a company member in a patrol's dungeon is joined in that dungeon, at their seas, named on the veil", async () => {
  const { trips, happenings, ways, settled } = recorded({ foot: null });
  trips.join(patrol, 'node-saltgrass-downs--elite--dungeon-2--run-m9n8b7v6');
  await settled();
  const name = 'The Throat of Morwen';
  assert.deepEqual(happenings, [{ kind: 'join', node: 'saltgrass-downs--dungeon-2', name }]);
  assert.deepEqual(ways, [['into', '', 'node-saltgrass-downs--elite--dungeon-2--run-m9n8b7v6', name, 'elite']]);
});

test("a patrol's dungeon's run asked by its name is gone into with its patrol's file, as the room alone reads it", async () => {
  const { trips, happenings, ways, settled } = recorded({ foot: null });
  trips.intoRun(patrol, 'node-saltgrass-downs--elite--dungeon-2--run-qaqa0001');
  await settled();
  const name = 'The Throat of Morwen';
  const file = JSON.stringify({ id: 'saltgrass-downs', kind: 'patrol', name: 'The Saltgrass Downs' });
  assert.deepEqual(happenings, [{ kind: 'enter', node: 'saltgrass-downs--dungeon-2', name }]);
  assert.deepEqual(ways, [['into', file, 'node-saltgrass-downs--elite--dungeon-2--run-qaqa0001', name, 'elite']]);
});

test('a patrol’s dungeon at Abyss is a run of its own, or the company’s where it is in one', async () => {
  const alone = recorded({ foot: standing(patrol, 'abyss') });
  alone.trips.enter(1, 'Gloamford Bastion');
  await alone.settled();
  assert.deepEqual(alone.ways[0]?.slice(0, 3), [
    'into',
    'the node file',
    'node-saltgrass-downs--abyss--dungeon-1--run-k3j4h5g6',
  ]);
  const company = recorded({ foot: standing(patrol, 'abyss') }, [
    'node-saltgrass-downs--abyss--dungeon-1--run-m9n8b7v6',
  ]);
  company.trips.enter(1, 'Gloamford Bastion');
  await company.settled();
  assert.equal(company.ways[0]?.[2], 'node-saltgrass-downs--abyss--dungeon-1--run-m9n8b7v6');
  const shared = recorded({ foot: standing(patrol, 'normal') });
  shared.trips.enter(1, 'Gloamford Bastion');
  await shared.settled();
  assert.equal(shared.ways[0]?.[2], 'node-saltgrass-downs--dungeon-1', 'Normal stays shared');
});

test('an Elite Dungeon is entered from its node as its run, the week’s where it is, and left to its entrance', async () => {
  const grotto = recorded({ foot: standing(elite('krakens-grotto', 'Kraken’s Grotto'), 'abyss') });
  grotto.trips.enter(0, 'Kraken’s Grotto');
  await grotto.settled();
  assert.deepEqual(grotto.ways[0], [
    'into',
    'the node file',
    'node-krakens-grotto--run-k3j4h5g6',
    'Kraken’s Grotto',
    'normal',
  ]);
  grotto.trips.leave();
  await grotto.settled();
  assert.deepEqual(grotto.ways[1]?.slice(0, 4), ['onto', 'krakens-grotto', 0, 'normal'], 'at its run’s own seas');
  const warrens = recorded({ foot: standing(elite('saltworm-warrens', 'Saltworm Warrens'), 'abyss') });
  warrens.trips.enter(0, 'Saltworm Warrens');
  await warrens.settled();
  assert.deepEqual(warrens.ways[0]?.slice(2), [
    'node-saltworm-warrens--abyss--run-k3j4h5g6',
    'Saltworm Warrens',
    'abyss',
  ]);
  assert.deepEqual(warrens.happenings[0], {
    kind: 'enter',
    node: 'saltworm-warrens--dungeon',
    name: 'Saltworm Warrens, the Abyss Dungeon of the week',
  });
});

test("the week's Elite Dungeon is the week's by the rooms' clock, not a page clock that is wrong", async () => {
  const rules = await module;
  const minute = (moment: number) => Math.floor(moment / 60_000);
  // The rooms say it is a week (or more) later than the page thinks, so the week's Elite Dungeon differs.
  let weeks = 0;
  while (weeks < 20) {
    weeks++;
    WORLD_CLOCK.heard(WORLD_CLOCK.seconds() + 7 * 86_400);
    const [rooms, page] = [activitiesAt(rules, minute(roomNow())), activitiesAt(rules, minute(Date.now()))];
    if (rooms.weekElite.place !== page.weekElite.place) break;
  }
  const place = activitiesAt(rules, minute(roomNow())).weekElite.place;
  assert.notEqual(place, activitiesAt(rules, minute(Date.now())).weekElite.place, 'the two clocks disagree');
  const run = recorded({ foot: standing(elite(place, 'The Week’s'), 'elite') }, [], false);
  run.trips.enter(0, 'The Week’s');
  await run.settled();
  WORLD_CLOCK.heard(WORLD_CLOCK.seconds() - weeks * 7 * 86_400);
  assert.equal(run.ways[0]?.[4], 'elite', "entered as the rooms' week's Elite Dungeon");
});

test('a sea island’s dungeon is entered by its name and left back onto the island at its door', async () => {
  const back = { x: 1_250.5, y: -340.25, facing: Math.PI / 2 };
  const { trips, happenings, ways, settled } = recorded({ foot: null });
  trips.enterSeaDungeon({
    room: 'sea-dungeon-continent-4-caverns-0a1b2c3d--abyss',
    at: [back.x, back.y],
    facing: back.facing,
  });
  await settled();
  assert.deepEqual(ways[0]?.slice(2), [
    'sea-dungeon-continent-4-caverns-0a1b2c3d--abyss--run-k3j4h5g6',
    'Ashmere Sinkholes',
    'abyss',
  ]);
  trips.leave();
  await settled();
  assert.deepEqual(ways[1], ['sea', { ...back, x: 1_252 }], 'out before the door, facing the way out');
  assert.deepEqual(
    happenings.map((happening) => happening.kind),
    ['enter', 'surface'],
  );
  const shared = recorded({ foot: null });
  shared.trips.enterSeaDungeon({
    room: 'sea-dungeon-continent-1-crypt-00000000',
    at: [back.x, back.y],
    facing: back.facing,
  });
  await shared.settled();
  assert.deepEqual(shared.ways[0]?.slice(2), ['sea-dungeon-continent-1-crypt-00000000', 'Ashmoor Ossuary', 'normal']);
  const nowhere = recorded({ foot: null });
  nowhere.trips.enterSeaDungeon({
    room: 'sea-dungeon-continent-4-grotto-0a1b2c3d',
    at: [back.x, back.y],
    facing: back.facing,
  });
  await nowhere.settled();
  assert.deepEqual([nowhere.ways, nowhere.happenings], [[], []], 'no such style: no trip');
});

test('a company member is joined in the very room they are in', async () => {
  const { trips, happenings, ways, settled } = recorded({ foot: null });
  trips.join(patrol, 'node-saltgrass-downs--abyss--dungeon-2--run-m9n8b7v6');
  trips.join(elite('krakens-grotto', 'Kraken’s Grotto'), 'node-krakens-grotto--run-m9n8b7v6');
  await settled();
  assert.deepEqual(
    ways.map((way) => way.slice(2)),
    [
      ['node-saltgrass-downs--abyss--dungeon-2--run-m9n8b7v6', 'The Throat of Morwen', 'abyss'],
      ['node-krakens-grotto--run-m9n8b7v6', 'Kraken’s Grotto', 'normal'],
    ],
  );
  assert.equal(happenings[0]?.kind, 'join');
});

test('a company that falls is taken out by the way it came in, the veil saying it fell', async () => {
  const { trips, happenings, ways, settled } = recorded({ foot: standing(patrol, 'abyss') });
  trips.enter(1, 'Gloamford Bastion');
  await settled();
  trips.fell();
  await settled();
  assert.deepEqual(
    happenings.map((happening) => happening.kind),
    ['enter', 'wiped'],
  );
  assert.deepEqual(ways[1]?.slice(0, 2), ['onto', 'saltgrass-downs']);
  const sea = recorded({ foot: null });
  const back = { x: 1, y: 2, facing: 0 };
  sea.trips.enterSeaDungeon({
    room: 'sea-dungeon-continent-4-caverns-0a1b2c3d--abyss',
    at: [back.x, back.y],
    facing: back.facing,
  });
  await sea.settled();
  sea.trips.fell();
  await sea.settled();
  assert.deepEqual(sea.happenings[1], { kind: 'surface', name: 'Ashmere Sinkholes', fell: true });
  assert.deepEqual(sea.ways[1], ['sea', { x: 1, y: 0.5, facing: 0 }]);
});

test("a dungeon left leads nowhere from the next place under ground, a forest block's dungeon among them", async () => {
  const here = { foot: standing(patrol, 'normal') as object | null };
  const { trips, ways, settled } = recorded(here);
  trips.enter(1, 'Gloamford Bastion');
  await settled();
  trips.leave();
  await settled();
  assert.equal(ways.length, 2, 'in and out again');
  // Later, under ground in a forest block's dungeon, which the page went into by no trip of these.
  here.foot = { ...standing(patrol, 'normal'), dungeon: { room: 'forest-underbough-w2921-d3--dungeon' } };
  trips.leave();
  trips.fell();
  await settled();
  assert.equal(ways.length, 2, 'no way out of the dungeon left before');
  // A dungeon left by another road (its room shut, the player sent to their ship) leads nowhere either.
  here.foot = standing(patrol, 'normal');
  trips.enter(1, 'Gloamford Bastion');
  await settled();
  here.foot = { ...standing(patrol, 'normal'), dungeon: { room: 'forest-underbough-w2921-d3--dungeon' } };
  trips.fell();
  await settled();
  assert.equal(ways.length, 3, 'in, and no way out of it from the forest block');
});

test('a dungeon gone back into when the way out failed is left by its exit door again', async () => {
  const here = { foot: standing(patrol, 'normal') as object | null };
  const { trips, ways, settled } = recorded(here);
  trips.enter(1, 'Gloamford Bastion');
  await settled();
  trips.leave();
  await settled();
  // The patrol could not be reached: the way back stands the player in the same dungeon's room again, by no trip of
  // these, as a new place on foot.
  here.foot = { ...here.foot };
  trips.leave();
  await settled();
  assert.deepEqual(
    ways.map((way) => way[0]),
    ['into', 'onto', 'onto'],
  );
});

test('a dungeon is shown with the entrance gone in by, so its exit door wears that door', async () => {
  const entrance = { x: 10, y: 20, ground: 3, yaw: 0.5, model: 4 };
  for (const node of [patrol, elite('krakens-grotto', 'Kraken’s Grotto')]) {
    const foot = { ...standing(node, 'normal'), held: { entrances: { entrances: [entrance, entrance] } } };
    const { trips, shown, settled } = recorded({ foot });
    trips.enter(1, node.name);
    await settled();
    assert.deepEqual(shown, [entrance], node.id);
  }
});

test('a company leaves an Elite Dungeon’s run together, at the run’s own seas, however each came in', async () => {
  const grotto = elite('krakens-grotto', 'Kraken’s Grotto');
  const entered = recorded({ foot: standing(grotto, 'elite') });
  entered.trips.enter(0, 'Kraken’s Grotto');
  await entered.settled();
  entered.trips.leave();
  const joined = recorded({ foot: null });
  joined.trips.join(grotto, 'node-krakens-grotto--run-k3j4h5g6');
  await joined.settled();
  joined.trips.leave();
  await Promise.all([entered.settled(), joined.settled()]);
  const outTo = (ways: unknown[][]) => ways.find((way) => way[0] === 'onto')?.slice(1, 4);
  assert.deepEqual(outTo(entered.ways), ['krakens-grotto', 0, 'normal']);
  assert.deepEqual(outTo(joined.ways), outTo(entered.ways));
});

test('out of a sea island’s dungeon a player stands before its door, facing the way out of it', async () => {
  const { trips, ways, settled } = recorded({ foot: null });
  trips.enterSeaDungeon({ room: 'sea-dungeon-continent-4-caverns-0a1b2c3d', at: [10, 20], facing: Math.PI / 2 });
  await settled();
  trips.leave();
  await settled();
  assert.deepEqual(ways[1], ['sea', { x: 10 + BEFORE_DOOR_M, y: 20, facing: Math.PI / 2 }], 'a door facing east');
});

test('a run Find a Company found is entered by its own name, and one of another dungeon is not', async () => {
  const grotto = recorded({ foot: standing(elite('krakens-grotto', 'Kraken’s Grotto'), 'normal') });
  grotto.trips.enter(0, 'Kraken’s Grotto', 'node-krakens-grotto--run-m9n8b7v6');
  await grotto.settled();
  assert.equal(grotto.ways[0]?.[2], 'node-krakens-grotto--run-m9n8b7v6');
  for (const run of ['node-pearl-tomb--run-m9n8b7v6', 'node-krakens-grotto--run-m9n8', 'node-krakens-grotto']) {
    const wrong = recorded({ foot: standing(elite('krakens-grotto', 'Kraken’s Grotto'), 'normal') });
    wrong.trips.enter(0, 'Kraken’s Grotto', run);
    await wrong.settled();
    assert.deepEqual(wrong.happenings, [], `not this entrance’s run: ${run}`);
  }
});

test('a run the Playlist starts is entered from the sea by its name and left back onto the sea, as a member joins it', async () => {
  const { trips, happenings, ways, settled } = recorded({ foot: null });
  const coral = elite('coral-halls', 'Coral Halls');
  trips.intoRun(coral, 'node-coral-halls--abyss--playlist-28--run-m9n8b7v6');
  trips.intoRun(coral, 'node-pearl-tomb--abyss--playlist-28--run-m9n8b7v6');
  await settled();
  assert.deepEqual(ways[0]?.slice(2), ['node-coral-halls--abyss--playlist-28--run-m9n8b7v6', 'Coral Halls', 'abyss']);
  assert.equal(ways.length, 1, 'a run of another dungeon goes nowhere');
  trips.fell();
  await settled();
  assert.deepEqual(ways[1], ['sea', undefined], 'back onto the sea where the ship lies');
  const joined = recorded({ foot: null });
  joined.trips.join(coral, 'node-coral-halls--elite--playlist-17--run-m9n8b7v6');
  await joined.settled();
  joined.trips.leave();
  await joined.settled();
  assert.deepEqual(joined.ways[1], ['sea', undefined]);
  assert.deepEqual(
    [...happenings, ...joined.happenings].map((happening) => happening.kind),
    ['enter', 'surface', 'join', 'surface'],
  );
});

test('the guild dungeon is entered from an outpost as its company’s run at a tier and left before the Delve Gate', async () => {
  const key = '0a1b2c3d4e5f60718293a4b5c6d7e8f9';
  const outpost = { id: 'tern-strand-outpost', name: 'Tern Strand', kind: 'outpost' } as NodeInfo;
  const gate = { x: 410.5, y: -220.25, facing: Math.PI };
  const { trips, happenings, ways, settled } = recorded({ foot: standing(outpost, 'normal') });
  trips.enterDelve(key, 1, gate);
  await settled();
  // The pinned minute's week, 2ag in base 36, before the rest of the instance.
  assert.deepEqual(ways[0]?.slice(2, 3), [`node-tern-strand-outpost--guild-${key}--elite--run-2ag4h5g6`]);
  assert.equal(ways[0]?.[4], 'elite');
  trips.leave();
  await settled();
  assert.deepEqual(
    ways[1],
    ['onto', outpost.id, Math.PI, 'normal', { number: 0, ...gate }, key],
    'out before the gate',
  );
  assert.deepEqual(
    happenings.map((happening) => happening.kind),
    ['enter', 'leave'],
  );
  const member = recorded({ foot: null }, [`node-tern-strand-outpost--guild-${key}--abyss--run-a1b2c3d4`]);
  member.trips.enterDelve(key, 2, gate);
  await member.settled();
  assert.deepEqual(member.ways, [], 'from nowhere on foot, no trip');
  const company = recorded({ foot: standing(outpost, 'normal') }, [
    `node-tern-strand-outpost--guild-${key}--abyss--run-a1b2c3d4`,
  ]);
  company.trips.enterDelve(key, 2, gate);
  await company.settled();
  assert.equal(
    company.ways[0]?.[2],
    `node-tern-strand-outpost--guild-${key}--abyss--run-a1b2c3d4`,
    'the company’s run',
  );
  const patrolled = recorded({ foot: standing(patrol, 'normal') });
  patrolled.trips.enterDelve(key, 0, gate);
  await patrolled.settled();
  assert.deepEqual(patrolled.ways, [], 'only from an outpost');
});

test("a companion joining a guild dungeon's run lays the run's own week and comes out before its gate", async () => {
  Object.assign(globalThis, { addEventListener: () => undefined });
  const key = '0a1b2c3d4e5f60718293a4b5c6d7e8f9';
  const outpost = { id: 'tern-strand-outpost', name: 'Tern Strand', kind: 'outpost', centre: [100, 200] };
  const node = { ...outpost, spawns: [[5, 5]] } as unknown as NodeInfo;
  const gate = { id: 2, kind: 'gate', tier: 1, building: 0, x: 6, y: 12, turn: 0, spent: 0, delivered: {} };
  const seen = { guild: key, name: 'Salt Kings', banner: '{}', site: node.id, plot: { structures: [gate], decor: [] } };
  const read: string[] = [];
  keepGuild({
    guild: () => Promise.resolve({ guild: null }),
    outpost: (room: string) => {
      read.push(room);
      return Promise.resolve({ outpost: seen });
    },
  } as unknown as AccountLink);
  const [asks, ways, travels] = [[] as unknown[], [] as unknown[][], [] as Promise<void>[]];
  const here = { foot: null as object | null };
  const game: TripGame = {
    foot: () => here.foot as TripFoot | null,
    travel: (_happening, work) => void travels.push(work()),
    module,
    intoDungeon: async (outside, dungeon, layout) => {
      asks.push(dungeon.ask);
      here.foot = { node: outside.node, dungeon: { patrol: outside.node, ...dungeon, layout } };
    },
    ...NO_LAND,
    ontoPatrol: async (onto, facing, seas, arriving, guild) => void ways.push([onto.id, seas, arriving, guild]),
    ontoSea: async () => undefined,
    companyPlaces: async () => [],
    drawers: { props: null, show: () => undefined },
  };
  const trips = dungeonTrips(game);
  const lastWeek = weekOf(roomNow()) - 1;
  trips.join(node, `node-${node.id}--guild-${key}--elite--run-${delveInstance(lastWeek, 'abcdefgh')}`);
  await new Promise((done) => setImmediate(done));
  await Promise.all(travels);
  const { seed, style } = delveLaid(key, lastWeek);
  assert.deepEqual(asks, [{ seed, style, name: 'Tern Strand' }], 'laid as the room lays it, not this week');
  trips.leave();
  await new Promise((done) => setImmediate(done));
  await Promise.all(travels);
  const out = outOfGate(
    seen,
    groundOf(node, () => 0),
  );
  assert.ok(out);
  assert.deepEqual(ways, [[node.id, 'normal', { number: 0, ...out }, key]], "before the gate, in the guild's room");
  assert.deepEqual(read, [`node-${node.id}--guild-${key}`]);
});

test("a region's dungeon of the day is gone into from the sea at its tier, the company's run first, and left to the sea", async () => {
  const dungeon = regionDungeons('continent-1', 2, 20_420)[1];
  assert.ok(dungeon);
  const base = 'region-dungeon-continent-1-r2-d20420-n1--elite';
  const alone = recorded({ foot: null });
  alone.trips.fromRegion(dungeon, 1);
  await alone.settled();
  assert.deepEqual(
    alone.ways[0]?.slice(2),
    [`${base}--run-k3j4h5g6`, 'Crowgate Prison', 'elite'],
    'as the rooms name it',
  );
  alone.trips.leave();
  await alone.settled();
  assert.deepEqual(alone.ways[1], ['sea', undefined], 'back onto the sea, where the ship lies');
  assert.deepEqual(
    alone.happenings.map((happening) => happening.kind),
    ['enter', 'surface'],
  );
  const joined = recorded({ foot: null }, [`${base}--run-zzzzzzzz`]);
  joined.trips.fromRegion(dungeon, 1);
  await joined.settled();
  assert.equal(joined.ways[0]?.[2], `${base}--run-zzzzzzzz`, "the company's own run of it");
  const normal = recorded({ foot: null });
  normal.trips.fromRegion(dungeon, 0);
  await normal.settled();
  assert.equal(normal.ways[0]?.[2], 'region-dungeon-continent-1-r2-d20420-n1--run-k3j4h5g6', 'a run at Normal too');
  const member = recorded({ foot: null });
  member.trips.joinRegion(`${base}--run-zzzzzzzz`);
  await member.settled();
  assert.deepEqual(
    member.ways[0]?.slice(2),
    [`${base}--run-zzzzzzzz`, 'Crowgate Prison', 'elite'],
    'joined by the Roster',
  );
  assert.equal(member.happenings[0]?.kind, 'join');
});

test("a patrol's dungeon gone into at the harder tier its card drew is a run at it, left to the patrol's own seas", async () => {
  const onPatrol = { node: patrol, text: 'the node file', dungeon: null, seas: 'normal' as Difficulty };
  const { trips, ways, settled } = recorded({ foot: { ...onPatrol, held: { entrances: { entrances: [] } } } });
  trips.enter(1, 'Gloamford Bastion', undefined, 'abyss');
  await settled();
  assert.deepEqual(ways[0]?.slice(2), [
    'node-saltgrass-downs--abyss--dungeon-1--run-k3j4h5g6',
    'Gloamford Bastion',
    'abyss',
  ]);
  trips.leave();
  await settled();
  assert.deepEqual(ways[1]?.slice(0, 2), ['onto', 'saltgrass-downs']);
  assert.equal(ways[1]?.[3], 'normal', 'back on the seas the player went in from');
});

/** Underbough, which the story's missions are begun from at its Pathway Gate, the town lying due west of the arch. */
const UNDERBOUGH = {
  ...{ id: 'underbough', name: 'Underbough', kind: 'social', continent: 'continent-1' },
  pathway: [150, 12, -Math.PI / 2],
} as unknown as NodeInfo;
const inTown = () => ({
  node: UNDERBOUGH,
  text: 'the node file',
  dungeon: null,
  seas: 'normal',
  held: { entrances: { entrances: [] } },
});

test('a mission begun at Underbough’s gate goes into its run, the company’s or a new one, at Normal, and back out under the gate', async () => {
  const { trips, happenings, ways, settled } = recorded({ foot: inTown() });
  trips.enter(PER_PATROL, 'Under the Downs');
  await settled();
  trips.leave();
  await settled();
  const under = { number: PER_PATROL, x: 150 - BEFORE_DOOR_M, y: 12, facing: -Math.PI / 2 };
  assert.deepEqual(ways[0], [
    'into',
    'the node file',
    'node-underbough--mission-1--run-k3j4h5g6',
    'Under the Downs',
    'normal',
  ]);
  const [kind, id, facing, seas, arriving] = ways[1] ?? [];
  assert.deepEqual([kind, id, facing, seas], ['onto', 'underbough', -Math.PI / 2, 'normal']);
  const out = arriving as typeof under;
  assert.ok(out.number === under.number && Math.abs(out.x - under.x) < 1e-9 && Math.abs(out.y - under.y) < 1e-9);
  assert.deepEqual(
    happenings.map((happening) => [happening.kind, 'node' in happening ? happening.node : null]),
    [
      ['enter', 'underbough--mission-1'],
      ['leave', 'underbough'],
    ],
  );
  // A company member's run is the one gone into, and is joined by its name from anywhere, left under the gate too.
  const member = 'node-underbough--mission-1--run-m9n8b7v6';
  const company = recorded({ foot: inTown() }, [member]);
  company.trips.enter(PER_PATROL, 'Under the Downs');
  await company.settled();
  assert.equal(company.ways[0]?.[2], member);
  const joining = recorded({ foot: null });
  joining.trips.join(UNDERBOUGH, member);
  await joining.settled();
  assert.deepEqual(joining.ways, [['into', '', member, 'Under the Downs', 'normal']]);
  joining.trips.leave();
  await joining.settled();
  assert.equal((joining.ways[1]?.[4] as unknown as typeof under | undefined)?.number, PER_PATROL, 'out under its gate');
});

/** Tollhaven as Saltmere's landmass lays it, with the places its layout names, which the world's edits never hold. */
const HARBOUR = {
  ...{ id: 'tollhaven', kind: 'mission', name: 'Tollhaven', continent: 'continent-1', spawns: [[5, 6]] },
  places: [{ name: 'The Tally Yard', at: [9, 9], radius: 20 }],
} as unknown as NodeInfo;

test('a harbour mission begun at the gate goes into its run on its node as the landmass lays it, and out of it back aboard', async () => {
  const lands = { shown: 'continent-1', laid: { 'continent-1': [UNDERBOUGH, HARBOUR] } };
  const { trips, happenings, ways, settled } = recorded({ foot: inTown(), lands });
  trips.enter(PER_PATROL + 1, 'Tollhaven');
  await settled();
  trips.leave();
  await settled();
  assert.deepEqual(ways, [
    ['land run', HARBOUR, 'node-underbough--mission-2--run-k3j4h5g6', 'underbough'],
    ['sea', undefined],
  ]);
  assert.deepEqual(happenings, [
    { kind: 'enter', node: 'underbough--mission-2', name: 'Tollhaven' },
    { kind: 'surface', name: 'Tollhaven', fell: false },
  ]);
  const fallen = recorded({ foot: inTown(), lands: { ...lands, shown: 'continent-1' } });
  fallen.trips.enter(PER_PATROL + 1, 'Tollhaven');
  await fallen.settled();
  fallen.trips.fell();
  await fallen.settled();
  assert.deepEqual(fallen.ways.at(-1), ['sea', undefined], 'a company that fell is taken back aboard too');
  assert.deepEqual(fallen.happenings.at(-1), { kind: 'surface', name: 'Tollhaven', fell: true });
});

test('a harbour run joined from another island, or asked by its name, opens Saltmere first and stands on it as laid', async () => {
  const member = 'node-underbough--mission-2--run-m9n8b7v6';
  const away = () => ({ shown: 'continent-4', laid: { 'continent-1': [UNDERBOUGH, HARBOUR], 'continent-4': [] } });
  const joining = recorded({ foot: null, lands: away() });
  joining.trips.join(UNDERBOUGH, member);
  await joining.settled();
  assert.deepEqual(joining.ways, [
    ['open', 'continent-1'],
    ['land run', HARBOUR, member, 'underbough'],
  ]);
  const asked = recorded({ foot: null, lands: away() });
  asked.trips.intoRun(UNDERBOUGH, member);
  await asked.settled();
  assert.deepEqual(asked.ways, joining.ways, 'the Test Room’s entry and `&run=` alike');
});

test('a house’s mission out in the forest goes into its run on its block, joined by its name too, and out under the gate', async () => {
  const mouth = mouthOf('underbough', 'stormcallers-2') ?? NaN;
  const { trips, happenings, ways, settled } = recorded({ foot: inTown() });
  trips.enter(mouth, 'The Tally Riders');
  await settled();
  trips.fell();
  await settled();
  const room = 'node-underbough--stormcallers-2--run-k3j4h5g6';
  assert.deepEqual(ways[0], ['forest run', 'stormcallers-2', room, 'underbough'], 'on its block, never a cave');
  const [kind, id, , seas, arriving] = ways[1] ?? [];
  assert.deepEqual([kind, id, seas], ['onto', 'underbough', 'normal']);
  assert.equal((arriving as { number: number } | undefined)?.number, mouth, 'out under the gate, by its mouth');
  assert.deepEqual(happenings, [
    { kind: 'enter', node: 'underbough--stormcallers-2', name: 'The Tally Riders' },
    { kind: 'wiped', node: 'underbough', name: 'The Tally Riders' },
  ]);
  const member = 'node-underbough--stormcallers-2--run-m9n8b7v6';
  const joining = recorded({ foot: null });
  joining.trips.join(UNDERBOUGH, member);
  await joining.settled();
  assert.deepEqual(joining.ways, [['forest run', 'stormcallers-2', member, 'underbough']]);
  const asked = recorded({ foot: null });
  asked.trips.intoRun(UNDERBOUGH, member);
  await asked.settled();
  assert.deepEqual(asked.ways, joining.ways, 'the Test Room’s entry and `&run=` alike');
});

test('a harbour run whose node its landmass does not lay is refused and said, never laid as a cave', async () => {
  const bare = recorded({ foot: inTown(), lands: { shown: 'continent-1', laid: { 'continent-1': [UNDERBOUGH] } } });
  bare.trips.enter(PER_PATROL + 1, 'Tollhaven');
  await assert.rejects(bare.settled(), /Tollhaven is not on its landmass/);
  assert.deepEqual(bare.ways, [], 'nothing gone into');
});

test('the page counts a patrol zone’s dungeons as the rules lay them, so its missions’ mouths come after', async () => {
  const laying = await module;
  const ask = (number: number) => ({ patrol: patrol.id, name: patrol.name, number });
  assert.ok(askLayout(laying, ask(PER_PATROL - 1)).name, 'its last dungeon');
  assert.throws(() => askLayout(laying, ask(PER_PATROL)), 'no dungeon past them: the first mouth is a mission’s');
});

test('a company member’s Worm’s Throat is joined by its name at Elite, and left back to the Warrens before its door', async () => {
  const warrens = elite('saltworm-warrens', 'The Saltworm Warrens');
  const joined = recorded({ foot: null });
  joined.trips.join(warrens, 'node-saltworm-warrens--worms-throat--run-k3j4h5g6');
  await joined.settled();
  const [room, name, seas] = joined.ways[0]?.slice(2) ?? [];
  assert.deepEqual(
    [room, name, seas],
    ['node-saltworm-warrens--worms-throat--run-k3j4h5g6', "The Worm's Throat", 'elite'],
  );
  joined.trips.leave();
  await joined.settled();
  assert.deepEqual(joined.ways.find((way) => way[0] === 'onto')?.slice(1, 4), ['saltworm-warrens', 0, 'elite']);
});
