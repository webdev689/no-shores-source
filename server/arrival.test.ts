import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MISSIONS } from '../client/src/game/missions.ts';
import { SIDE, coastDistance } from '../client/src/overworld/islandView.ts';
import { accounts } from './accounts/accountsForTests.ts';
import { characters } from './accounts/characters.ts';
import {
  DOCK_AT_PORT,
  FIRST_ROOM,
  LANDFALL_M,
  NO_WAY_HERE,
  PORT_REACH_M,
  type Reach,
  arrives,
  cameOutOf,
  crossingAsked,
  fillsAmmo,
  crossingsOf,
  islandReach,
  joinPlace,
  joinPlacesOf,
  landingAsked,
  landingsOf,
  reachOf,
  shipOf,
  stoodIn,
  toCoast,
} from './arrival.ts';
import { Keeper, type KeptRoom } from './keeping.ts';
import layout from '../content/world/layout.json' with { type: 'json' };
import regions from '../content/world/regions.json' with { type: 'json' };
import saltmere from '../content/world/land/continent-1.json' with { type: 'json' };

/** An island 100 km square, its coast at x and y from 1,000 km to 1,100 km. */
const COAST: [number, number][] = [
  [1_000_000, 1_000_000],
  [1_100_000, 1_000_000],
  [1_100_000, 1_100_000],
  [1_000_000, 1_100_000],
];
/** A living port city's centre, on another island 1,000 km east, and a ship docked at its pier 3 km off it. */
const [PORT, AT_PORT]: [number, number][] = [
  [2_000_000, 1_000_000],
  [2_000_000, 1_003_000],
];
const reach = (gatedFrom: string[] = []): Reach => ({
  continent: 'continent-1',
  coast: COAST,
  gatedFrom,
  locked: false,
  ports: [PORT],
  social: false,
});
const [OFF_COAST, FAR_OFF]: [number, number][] = [
  [1_050_000, 1_120_000],
  [1_050_000, 1_200_000],
];

test('Overlook’s social space takes anyone, a room takes back whoever it held last, and no other room is judged', () => {
  assert.equal(arrives(FIRST_ROOM, null, null, null), true, 'every session begins there');
  assert.equal(arrives(FIRST_ROOM, 'node-tidewall--abyss', null, null), true);
  assert.equal(arrives('node-tidewall', 'node-tidewall', null, reach()), true, 'a rejoin');
  assert.equal(arrives('node-tidewall', null, OFF_COAST, reach()), false, 'held nowhere before');
  for (const room of ['sea', 'sea--abyss', 'isle-7-00000000000000ff', 'fleet-a', 'course'])
    assert.equal(arrives(room, 'node-tidewall', null, null), true, room);
  // A sea island's room and its dungeon's, at any tier, take whom the sea says is landed on the island, and their own
  // gate turns away a level the tier's seas shut, as the voyage's card does (server/isle.test.ts).
  for (const room of ['isle-7-00000000000000ff--elite', 'sea-dungeon-continent-1-crypt-0000002a--abyss--run-k3j4h5g6'])
    assert.equal(arrives(room, 'sea', null, null), true, room);
});

test('a node is landed at from the sea at any tier the voyage set out at, its ship lying off the node’s island', () => {
  assert.equal(arrives('node-tidewall', 'sea', OFF_COAST, reach()), true);
  assert.equal(arrives('node-tidewall--elite', 'sea', OFF_COAST, reach()), true, 'the one sea sails at Normal');
  assert.equal(arrives('node-tidewall--abyss', 'sea', OFF_COAST, reach()), true);
  assert.equal(arrives('node-tidewall', 'sea', FAR_OFF, reach()), false, 'a voyage skipped');
  assert.equal(arrives('node-tidewall', 'sea', null, reach()), false, 'no ship the sea kept');
  assert.equal(arrives('node-tidewall', 'sea', OFF_COAST, { ...reach(), locked: true }), false, 'an island not named');
  assert.equal(arrives('node-tidewall', 'sea--abyss', OFF_COAST, reach()), false, 'no sea sails at Abyss');
  assert.equal(arrives('node-tidewall', 'node-saltgrass-downs', OFF_COAST, reach()), false, 'not from the sea');
  assert.equal(arrives('node-tidewall', 'sea', OFF_COAST, null), false, 'a node the index does not list');
  assert.equal(arrives('node-sunspire-social', 'sea', OFF_COAST, reach()), true, 'one room each tier');
  assert.equal(arrives('node-sunspire-social', 'sea', FAR_OFF, reach()), false);
  const plot = 'node-gull-cove-outpost--guild-0a1b2c3d4e5f60718293a4b5c6d7e8f9';
  assert.equal(arrives(plot, 'sea', OFF_COAST, reach()), true);
  // The page's own measure off a coast, and every landfall it offers within the room's reach.
  for (const ship of [OFF_COAST, FAR_OFF, [1_050_000, 1_050_000], [900_000, 1_250_000]] as const)
    assert.equal(toCoast(ship, COAST), coastDistance(ship, COAST), String(ship));
  assert.ok(LANDFALL_M > SIDE.coastReachM);
});

test('a gate takes a player into a node from a node whose gate leads there, at the same seas', () => {
  const gated = reach(['saltgrass-downs']);
  assert.equal(arrives('node-burned-mill', 'node-saltgrass-downs', null, gated), true);
  assert.equal(arrives('node-burned-mill--elite', 'node-saltgrass-downs--elite', null, gated), true);
  assert.equal(arrives('node-burned-mill--elite', 'node-saltgrass-downs', null, gated), false, 'at another tier');
  assert.equal(arrives('node-burned-mill', 'node-tidewall', null, gated), false, 'no gate leads from there');
  assert.equal(
    arrives('node-burned-mill', 'node-saltgrass-downs--dungeon-0', null, gated),
    false,
    'not from its dungeon',
  );
});

test('a dungeon or a run is entered from its node’s room, and left back into it at its seas', () => {
  assert.equal(arrives('node-saltgrass-downs--dungeon-1', 'node-saltgrass-downs', null, null), true);
  assert.equal(arrives('node-saltgrass-downs--dungeon-1', 'node-saltgrass-downs--elite', null, null), false);
  assert.equal(arrives('node-saltgrass-downs--dungeon-1', 'node-saltgrass-downs--dungeon-2', null, null), false);
  assert.equal(arrives('node-saltgrass-downs--dungeon-1', 'node-tidewall', null, null), false);
  assert.equal(arrives('node-saltgrass-downs--dungeon-1', 'sea', OFF_COAST, reach()), false);
  const run = 'node-saltgrass-downs--elite--dungeon-1--run-k3j4h5g6';
  assert.equal(arrives(run, 'node-saltgrass-downs--elite', null, null), true);
  // A patrol's dungeon at a harder tier than its patrol, as its card draws one for the character; never an easier.
  assert.equal(arrives(run, 'node-saltgrass-downs', null, null), true, 'from Normal seas into its Elite run');
  assert.equal(arrives(run, 'node-saltgrass-downs--abyss', null, null), false, 'never under the seas');
  assert.equal(arrives('node-saltgrass-downs--dungeon-1', 'node-saltgrass-downs--elite', null, null), false);
  // An Elite Dungeon's run, at Normal or the week's at its own tier, from its node at any seas: its tier is its own.
  assert.equal(arrives('node-krakens-grotto--run-k3j4h5g6', 'node-krakens-grotto--abyss', null, null), true);
  assert.equal(arrives('node-krakens-grotto--abyss--run-k3j4h5g6', 'node-krakens-grotto--abyss', null, null), true);
  assert.equal(arrives('node-krakens-grotto--abyss--run-k3j4h5g6', 'node-krakens-grotto', null, null), true);
  assert.equal(arrives('node-krakens-grotto--abyss--run-k3j4h5g6', 'node-saltgrass-downs', null, null), false);
  // Out again, at the seas the dungeon was gone into at.
  assert.equal(arrives('node-saltgrass-downs', 'node-saltgrass-downs--dungeon-1', null, reach()), true);
  assert.equal(arrives('node-saltgrass-downs--elite', run, null, reach()), true);
  assert.equal(arrives('node-saltgrass-downs', run, null, reach()), true, 'to the easier seas it came from');
  assert.equal(arrives('node-saltgrass-downs--abyss', run, null, reach()), false, 'never to harder seas');
  assert.equal(arrives('node-krakens-grotto', 'node-krakens-grotto--run-k3j4h5g6', null, reach()), true);
  assert.equal(arrives('node-burned-mill', 'node-saltgrass-downs--dungeon-1', null, reach(['saltgrass-downs'])), false);
});

test('a playlist’s run is launched from the sea, from beside any port, and left back to it', () => {
  const run = 'node-krakens-grotto--elite--playlist-17--run-k3j4h5g6';
  assert.equal(arrives(run, 'sea', null, null), true);
  assert.equal(arrives(run, 'node-krakens-grotto--elite', null, null), false, 'never through the dungeon’s door');
  assert.equal(arrives(run, 'node-overlook-social', null, null), false);
  assert.equal(arrives(run, null, null, null), false);
  assert.equal(arrives(run, run, null, null), true, 'a rejoin');
  assert.equal(cameOutOf('node-krakens-grotto--elite', run, 0), false, 'it leaves to the sea, not the door');
  assert.equal(arrives('node-krakens-grotto--elite', run, null, null), false, 'nor onto its dungeon’s island');
  // The week's run started from the Playlist is marked so, and goes back to the sea as a playlist's does.
  const week = 'node-saltworm-warrens--abyss--sea--run-k3j4h5g6';
  assert.equal(arrives(week, 'sea', AT_PORT, reach()), true);
  assert.equal(arrives(week, 'node-saltworm-warrens--abyss', AT_PORT, reach()), false, 'not by its door');
  assert.equal(arrives('node-saltworm-warrens--abyss', week, null, reach()), false, 'nor out onto its island');
  assert.equal(cameOutOf('node-saltworm-warrens--abyss', week, 0), false);
  // Unmarked, the week's run is its door's: it never takes a player from the sea onto the island it leaves to.
  assert.equal(arrives('node-saltworm-warrens--abyss--run-k3j4h5g6', 'sea', null, null), false);
  assert.equal(arrives('node-saltworm-warrens--abyss--run-k3j4h5g6', 'sea--abyss', null, null), false);
  assert.equal(
    arrives('node-krakens-grotto--run-k3j4h5g6', 'sea', null, null),
    false,
    'not an Elite Dungeon at Normal',
  );
  assert.equal(arrives('node-saltgrass-downs--elite--dungeon-1--run-k3j4h5g6', 'sea', null, null), false);
});

test('the week’s run launched from the Playlist is entered only with the ship docked at a port', () => {
  const week = 'node-krakens-grotto--elite--sea--run-k3j4h5g6';
  assert.equal(arrives(week, 'sea', AT_PORT, reach()), true, 'docked at a port');
  assert.equal(arrives(week, 'sea', [PORT[0], PORT[1] + PORT_REACH_M + 1], reach()), DOCK_AT_PORT, 'just past it');
  assert.equal(arrives(week, 'sea', OFF_COAST, reach()), DOCK_AT_PORT, 'off a coast with no port');
  assert.equal(arrives(week, 'sea', null, reach()), DOCK_AT_PORT, 'with no ship the sea kept');
  assert.equal(arrives(week, 'sea', AT_PORT, { ...reach(), ports: [] }), DOCK_AT_PORT, 'no living port known');
  assert.equal(arrives(week, 'sea', AT_PORT, null), DOCK_AT_PORT, 'nor where the node is unknown');
  assert.equal(arrives(week, 'node-tidewall', OFF_COAST, reach()), DOCK_AT_PORT, 'by no way, even to a companion');
  assert.equal(arrives(week, 'node-overlook-social', AT_PORT, reach()), false, 'docked: its company may bring one in');
  assert.equal(arrives(week, week, null, null), true, 'a rejoin');
  assert.equal(arrives('node-krakens-grotto--sea--run-k3j4h5g6', 'sea', OFF_COAST, reach()), true, 'one at Normal');
  assert.equal(arrives('node-krakens-grotto--elite--playlist-17--run-k3j4h5g6', 'sea', OFF_COAST, null), true);
});

test('an Elite Dungeon’s run at Normal started at sea is entered from the sea off its island alone, and left back to it', () => {
  const run = 'node-krakens-grotto--sea--run-k3j4h5g6';
  assert.equal(arrives(run, 'sea', OFF_COAST, reach()), true);
  assert.equal(arrives(run, 'sea', FAR_OFF, reach()), false, 'never from a ship far from its island');
  assert.equal(arrives(run, 'sea', null, reach()), false, 'nor from one the sea kept nowhere');
  assert.equal(arrives(run, 'sea', OFF_COAST, null), false, 'nor where its island is unknown');
  assert.equal(arrives(run, 'sea', OFF_COAST, { ...reach(), locked: true }), false, 'nor off an island not named');
  assert.equal(arrives(run, 'node-krakens-grotto', null, null), false, 'never through the dungeon’s door');
  assert.equal(arrives(run, 'node-overlook-social', null, null), false);
  assert.equal(arrives(run, null, null, null), false);
  assert.equal(arrives(run, run, null, null), true, 'a rejoin');
  assert.equal(cameOutOf('node-krakens-grotto', run, 0), false, 'it leaves to the sea, not the door');
  assert.equal(arrives('node-krakens-grotto', run, null, reach()), false, 'nor onto its dungeon’s island');
});

test('a player stands out of an entrance only as they come out of its dungeon or its run', () => {
  const patrol = 'node-saltgrass-downs--elite';
  assert.equal(cameOutOf(patrol, 'node-saltgrass-downs--elite--dungeon-2--run-k3j4h5g6', 2), true);
  assert.equal(cameOutOf(patrol, 'node-saltgrass-downs--elite--dungeon-2--run-k3j4h5g6', 1), false, 'another door');
  assert.equal(cameOutOf(patrol, 'node-saltgrass-downs--abyss--dungeon-2--run-k3j4h5g6', 2), true, 'a harder tier');
  assert.equal(cameOutOf(patrol, 'node-saltgrass-downs--dungeon-2', 2), false, 'an easier one');
  assert.equal(cameOutOf('node-saltgrass-downs', 'node-saltgrass-downs--dungeon-0', 0), true);
  assert.equal(cameOutOf('node-saltgrass-downs', 'node-saltgrass-downs', 0), false, 'a rejoin is an ordinary join');
  assert.equal(cameOutOf('node-saltgrass-downs', 'sea', 0), false);
  assert.equal(cameOutOf('node-saltgrass-downs', null, 0), false, 'a player not kept');
  assert.equal(cameOutOf('node-krakens-grotto', 'node-krakens-grotto--run-k3j4h5g6', 0), true, 'its one entrance');
  assert.equal(cameOutOf('node-saltgrass-downs--dungeon-0', 'node-saltgrass-downs', 0), false, 'no door inside');
});

test('a node’s reach reads from the bake’s index, and a ship’s place from the kept character', () => {
  const index = [
    { id: 'saltgrass-downs', kind: 'patrol', continent: 'continent-1', gates: ['burned-mill', 'broken-causeway'] },
    { id: 'burned-mill', kind: 'mission', continent: 'continent-1', gates: ['saltgrass-downs'] },
    { id: 'overlook-social', kind: 'social', continent: 'continent-1' },
  ];
  const continents = [{ id: 'continent-1', outline: COAST }];
  assert.deepEqual(reachOf(index, continents, 'burned-mill', [PORT]), {
    continent: 'continent-1',
    coast: COAST,
    gatedFrom: ['saltgrass-downs'],
    locked: false,
    ports: [PORT],
    social: false,
  });
  const sunspire = reachOf(
    [{ id: 'sunspire-social', kind: 'social', continent: 'continent-4' }],
    continents,
    'sunspire-social',
  );
  assert.equal(sunspire?.locked, true, 'an island not yet named has its sea locked');
  assert.equal(reachOf(index, continents, 'nowhere'), null);
  assert.deepEqual(shipOf('{"xp":1,"ship_at":[5000,6000]}'), [5000, 6000]);
  for (const body of [null, '{"xp":1}', '{"ship_at":null}', '{"ship_at":["a",1]}', 'not a character'])
    assert.equal(shipOf(body), null, String(body));
});

/** A room on land whose players' characters are plain strings, every gate open. */
function roomOf(): KeptRoom & { readonly held: Map<number, string> } {
  const held = new Map<number, string>();
  return {
    held,
    keptApart: (player) => {
      const body = held.get(player);
      return body === undefined ? null : { body, vault: '{}' };
    },
    judgedMoved: () => false,
    mailLying: () => undefined,
    restoreJoined: (player, kept) => held.has(player) && Boolean(held.set(player, kept)),
    own: (player) => held.has(player),
    name: (player) => held.has(player),
    tag: (player) => held.has(player),
    guild: (player) => held.has(player),
    shut: () => '',
  };
}

test('a node’s room lets go a character that came by no way leading there, unless one of its company plays there', async () => {
  const made = accounts();
  const tokens: Record<string, string> = {};
  for (const name of ['Ada', 'Ben']) {
    tokens[name] = (await made.ask('POST', '/v1/guest')).body['token'] as string;
    await made.ask('POST', '/v1/register', { username: name, password: 'long enough' }, tokens[name]);
  }
  const kept = characters(
    made.deps.database,
    () => made.clock.now,
    () => Promise.resolve(),
  );
  const [now, here] = [() => made.clock.now, () => true];
  const sent: [number, string | undefined][] = [];
  const keeperOf = (name: string, room: KeptRoom) =>
    new Keeper(kept, room, name, (player, why) => sent.push([player, why])).judgingArrivals((from, body) =>
      arrives(name, from, shipOf(body), reach()),
    );
  // Both begin in Overlook's social space, where every session does.
  const plaza = roomOf();
  for (const player of [1, 2]) plaza.held.set(player, '{"start":1}');
  const overlook = keeperOf(FIRST_ROOM, plaza);
  assert.equal(await overlook.signIn(1, tokens['Ada'] ?? '', now, here), true);
  assert.equal(await overlook.signIn(2, tokens['Ben'] ?? '', now, here), true);
  assert.equal(overlook.cameFrom(1), null, 'no room held it before');
  await overlook.leave(1);
  // Ada names a far node's room from there: refused, untouched, and her character still last in Overlook.
  const far = roomOf();
  for (const player of [1, 2, 3]) far.held.set(player, '{"start":2}');
  const tidewall = keeperOf('node-tidewall', far);
  assert.equal(await tidewall.signIn(1, tokens['Ada'] ?? '', now, here), false);
  assert.deepEqual(sent, [[1, NO_WAY_HERE]]);
  assert.equal(far.held.get(1), '{"start":2}', 'never given the kept character');
  assert.equal((await kept.look(tokens['Ada'] ?? ''))?.from, FIRST_ROOM, 'it was never there');
  // Ben goes there by sea, his ship lying off its island; then Ada joins him there, in his company.
  const sea = roomOf();
  sea.held.set(1, '{}');
  const atSea = new Keeper(kept, sea, 'sea', () => undefined);
  await overlook.leave(2);
  assert.equal(await atSea.signIn(1, tokens['Ben'] ?? '', now, here), true);
  sea.held.set(1, JSON.stringify({ ship_at: OFF_COAST }));
  await atSea.leave(1);
  assert.equal(await tidewall.signIn(2, tokens['Ben'] ?? '', now, here), true, 'landed from the sea');
  assert.equal(tidewall.cameFrom(2), 'sea');
  await made.ask('POST', '/v1/social/company/invite', { name: 'Ben' }, tokens['Ada']);
  await made.ask('POST', '/v1/social/company/accept', { name: 'Ada' }, tokens['Ben']);
  assert.equal(await tidewall.signIn(3, tokens['Ada'] ?? '', now, here), true, 'the Roster’s join');
  assert.equal(far.held.get(3), '{"start":1}', 'with her own character');
});

test('the week’s run turns away, saying why, one not docked at a port, though one of their company plays there', async () => {
  const made = accounts();
  const tokens: Record<string, string> = {};
  for (const name of ['Ada', 'Ben']) {
    tokens[name] = (await made.ask('POST', '/v1/guest')).body['token'] as string;
    await made.ask('POST', '/v1/register', { username: name, password: 'long enough' }, tokens[name]);
  }
  await made.ask('POST', '/v1/social/company/invite', { name: 'Ben' }, tokens['Ada']);
  await made.ask('POST', '/v1/social/company/accept', { name: 'Ada' }, tokens['Ben']);
  const kept = characters(
    made.deps.database,
    () => made.clock.now,
    () => Promise.resolve(),
  );
  const [now, here] = [() => made.clock.now, () => true];
  // Ben docks at a port and Ada lies off a coast with none, each at sea.
  const sea = roomOf();
  const atSea = new Keeper(kept, sea, 'sea', () => undefined);
  for (const [player, name, ship] of [
    [1, 'Ben', AT_PORT],
    [2, 'Ada', OFF_COAST],
  ] as const) {
    sea.held.set(player, '{}');
    assert.equal(await atSea.signIn(player, tokens[name] ?? '', now, here), true);
    sea.held.set(player, JSON.stringify({ ship_at: ship }));
    await atSea.leave(player);
  }
  const name = 'node-krakens-grotto--elite--sea--run-k3j4h5g6';
  const run = roomOf();
  for (const player of [1, 2]) run.held.set(player, '{}');
  const sent: [number, string | undefined][] = [];
  const keeper = new Keeper(kept, run, name, (player, why) => sent.push([player, why])).judgingArrivals((from, body) =>
    arrives(name, from, shipOf(body), reach()),
  );
  assert.equal(await keeper.signIn(1, tokens['Ben'] ?? '', now, here), true, 'docked at a port');
  assert.equal(await keeper.signIn(2, tokens['Ada'] ?? '', now, here), false, 'not through Ben');
  assert.deepEqual(sent, [[2, DOCK_AT_PORT]]);
});

test('a passage zone takes no one of a company playing there who is not on its dive', async () => {
  const made = accounts();
  const tokens: Record<string, string> = {};
  for (const name of ['Ada', 'Ben']) {
    tokens[name] = (await made.ask('POST', '/v1/guest')).body['token'] as string;
    await made.ask('POST', '/v1/register', { username: name, password: 'long enough' }, tokens[name]);
  }
  await made.ask('POST', '/v1/social/company/invite', { name: 'Ben' }, tokens['Ada']);
  await made.ask('POST', '/v1/social/company/accept', { name: 'Ada' }, tokens['Ben']);
  const kept = characters(
    made.deps.database,
    () => made.clock.now,
    () => Promise.resolve(),
  );
  const [now, here] = [() => made.clock.now, () => true];
  // Ben begins his dive elsewhere and comes in on it; the zone judges by the dive alone.
  const before = roomOf();
  before.held.set(1, '{"passage":1}');
  const patrol = new Keeper(kept, before, 'node-tidewall', () => undefined);
  assert.equal(await patrol.signIn(1, tokens['Ben'] ?? '', now, here), true);
  await patrol.leave(1);
  const name = 'passage-continent-1-w2900-z4';
  const zone = roomOf();
  for (const player of [1, 2]) zone.held.set(player, '{}');
  const sent: [number, string | undefined][] = [];
  const keeper = new Keeper(kept, zone, name, (player, why) => sent.push([player, why])).judgingArrivals(
    (_from, body) => body?.includes('passage') === true,
    true,
  );
  assert.equal(await keeper.signIn(1, tokens['Ben'] ?? '', now, here), true, 'on his dive');
  // Ada, of his company and on no dive, is not let in through him, as she would be into a node's room.
  assert.equal(await keeper.signIn(2, tokens['Ada'] ?? '', now, here), false);
  assert.deepEqual(sent, [[2, NO_WAY_HERE]]);
});

test('a player walks between an outpost site’s wild ground and a guild’s plot on it, and no farther', () => {
  const plot = 'node-oakfast-landing--guild-0a1b2c3d4e5f60718293a4b5c6d7e8f9';
  assert.equal(arrives(plot, 'node-oakfast-landing', null, reach()), true);
  assert.equal(arrives('node-oakfast-landing', plot, null, reach()), true);
  assert.equal(
    arrives(plot, 'node-oakfast-landing--guild-99999999999999999999999999999999', null, reach()),
    true,
    'another guild’s, then',
  );
  assert.equal(arrives(plot, 'node-tidewall', null, reach()), false, 'from another node');
  assert.equal(arrives(plot, 'node-oakfast-landing--elite', null, reach()), false, 'from another tier');
});

test('a guild dungeon’s run is entered from its guild’s outpost alone, and left back to it at the gate', () => {
  const key = '0a1b2c3d4e5f60718293a4b5c6d7e8f9';
  const plot = `node-oakfast-landing--guild-${key}`;
  for (const run of [`${plot}--run-a1b2c3d4`, `${plot}--elite--run-a1b2c3d4`, `${plot}--abyss--run-a1b2c3d4`]) {
    assert.equal(arrives(run, plot, null, reach()), true, `into ${run}`);
    assert.equal(arrives(plot, run, null, reach()), true, `out of ${run}`);
    assert.equal(cameOutOf(plot, run, 0), true, `before the gate out of ${run}`);
    assert.equal(cameOutOf(plot, run, 1), false, 'by no other entrance');
    assert.equal(arrives(run, 'node-oakfast-landing', null, reach()), false, 'never from the wild site');
    assert.equal(arrives('node-oakfast-landing', run, null, reach()), false, 'nor out onto it');
    const other = `node-oakfast-landing--guild-${'9'.repeat(32)}`;
    assert.equal(arrives(run, other, null, reach()), false, 'nor from another guild’s outpost');
    assert.equal(arrives(other, run, null, reach()), false, 'nor out to it');
    assert.equal(cameOutOf(other, run, 0), false);
    assert.equal(arrives(run, 'node-oakfast-landing--elite', null, reach()), false, 'nor from the site at a tier');
    assert.equal(arrives(run, 'sea', OFF_COAST, reach()), false, 'nor from the sea');
  }
  assert.equal(cameOutOf(plot, plot, 0), false, 'the outpost itself is no run');
});

test("a player lands at the landing zone they chose on the zone's map, and at the landing for one the zone has not", () => {
  // The bake writes the landing first, then the north's and the south's, each named for the place nearest it.
  const text = JSON.stringify({
    id: 'saltgrass-downs',
    landings: [
      { name: 'Shingle Landing', at: [10, 20], radius: 0 },
      { name: 'The Sunken Gate', at: [-300, -400], radius: 0 },
      { name: 'Hollow Coven', at: [-250, 300], radius: 0 },
    ],
  });
  const landings = landingsOf(text);
  assert.equal(landings.length, 3);
  assert.deepEqual(landingsOf('{"id":"tidewall"}'), [], 'a file with none');
  const asked = (query: string) =>
    landingAsked(new Request(`https://rooms/room/node-saltgrass-downs${query}`), landings);
  assert.deepEqual(asked('?landing=1'), { name: 'The Sunken Gate', at: [-300, -400] });
  assert.equal(asked('?landing=3'), null, 'no fourth zone');
  assert.equal(asked('?landing=north'), null);
  assert.equal(asked(''), null);
  // A gate crossed by is where a join stands before a landing zone; a dungeon's or a run's room has neither.
  const both = JSON.stringify({ ...JSON.parse(text), crossings: [{ name: 'tidewall', at: [5, 5], radius: 0 }] });
  const stood = (query: string, open = true) =>
    joinPlace(new Request(`https://rooms/room/node-saltgrass-downs${query}`), joinPlacesOf(both, open));
  assert.deepEqual(stood('?landing=2'), { at: [-250, 300], door: null }, 'through no door');
  assert.deepEqual(stood('?from=tidewall&landing=2'), { at: [5, 5], door: 'tidewall' }, 'the crossing first');
  assert.equal(stood('?landing=2', false), null, 'none in a dungeon');
});

test('a player crossing from a patrol zone joins the next at the gate toward the one left, once it keeps them so', () => {
  // Two patrol zones of one island, the glade and the grove, as the bake writes a crossing between them.
  const text = JSON.stringify({ id: 'glade', crossings: [{ name: 'grove', at: [40, -20], radius: 18 }] });
  const crossings = crossingsOf(text);
  assert.deepEqual(crossings, [{ name: 'grove', at: [40, -20] }]);
  assert.deepEqual(crossingsOf('{"id":"tidewall"}'), [], 'a file with none');
  assert.deepEqual(crossingsOf('not JSON'), []);
  const asked = (query: string) => crossingAsked(new Request(`https://rooms/room/node-glade${query}`), crossings);
  assert.deepEqual(asked('?from=grove'), { name: 'grove', at: [40, -20] });
  assert.equal(asked('?from=tidewall'), null, 'no gate leads there');
  assert.equal(asked(''), null);
  // Kept as come from that node at the same seas, the player stays at its gate; else the landing stands them.
  assert.equal(cameOutOf('node-glade', 'node-grove', 'grove'), true);
  assert.equal(cameOutOf('node-glade--elite', 'node-grove--elite', 'grove'), true);
  assert.equal(cameOutOf('node-glade', 'node-grove--elite', 'grove'), false, 'other seas');
  assert.equal(cameOutOf('node-glade', 'sea', 'grove'), false, 'landed from the sea');
  assert.equal(cameOutOf('node-glade', 'node-tidewall', 'grove'), false, 'from elsewhere');
  assert.equal(cameOutOf('node-glade', 'node-grove--dungeon-0', 'grove'), false);
});

test('from the anchorage leaving Saltmere’s one patrol zone puts the ship at, that zone is landed on again', () => {
  // The sea room puts the ship at the zone's region's anchorage (`came_from`): it lies off that region, and in landfall
  // reach of the island's coast. Saltmere's zone alone: every other island's sea is locked and lands no one from the
  // sea.
  const zones = saltmere.nodes.filter((node) => node.kind === 'patrol');
  assert.deepEqual(
    zones.map((zone) => zone.id),
    ['saltgrass-downs'],
  );
  const own = regions.find((each) => each.island === 'continent-1')?.regions ?? [];
  for (const { id, kind } of zones) {
    const region = own.find((each) => each.nodes.includes(id));
    assert.ok(region, id);
    const lying: [number, number] = [region.anchorage[0] ?? 0, region.anchorage[1] ?? 0];
    const there = reachOf([{ id, kind, continent: 'continent-1' }], layout.continents, id);
    assert.ok(there && toCoast(lying, there.coast) <= LANDFALL_M, `${id}: within ${LANDFALL_M} m of the coast`);
    assert.equal(arrives(`node-${id}`, 'sea', lying, there), true, id);
  }
});

test("from the sea a node a region lists is landed on only with the ship off that region; any other as the island's", () => {
  const anchorage = (name: string): [number, number] => {
    const [x = 0, y = 0] = regions[0]?.regions.find((region) => region.name === name)?.anchorage ?? [];
    return [x, y];
  };
  const [weirlands, beacon] = [anchorage('The Weirlands'), anchorage('The Beacon Shore')];
  const reachOfNode = (id: string, kind: string) =>
    reachOf([{ id, kind, continent: 'continent-1' }, ...gates], layout.continents, id);
  const gates = [{ id: 'saltgrass-downs', kind: 'patrol', continent: 'continent-1', gates: ['burned-mill'] }];
  const mill = reachOfNode('burned-mill', 'mission');
  assert.ok(mill && toCoast(weirlands, mill.coast) <= LANDFALL_M, 'off the Weirlands, in reach of the island');
  assert.equal(arrives('node-burned-mill', 'sea', beacon, mill), true, 'off the Beacon Shore');
  assert.equal(arrives('node-burned-mill', 'sea', weirlands, mill), false, 'off the Weirlands');
  assert.equal(arrives('node-burned-mill--elite', 'sea', weirlands, mill), false, 'at any tier');
  assert.equal(
    arrives('node-burned-mill', 'node-saltgrass-downs', weirlands, mill),
    true,
    'through a gate, from anywhere',
  );
  const mission = reachOfNode('shrine-tides', 'mission');
  assert.equal(arrives('node-shrine-tides', 'sea', beacon, mission), false, 'a mission of the Weirlands');
  assert.equal(arrives('node-shrine-tides', 'sea', weirlands, mission), true);
  // An outpost, landed on as a social space is, still holds to the region that lists it.
  const outpost = reachOfNode('tern-strand-outpost', 'outpost');
  assert.equal(arrives('node-tern-strand-outpost', 'sea', weirlands, outpost), false, 'off the Weirlands');
  assert.equal(arrives('node-tern-strand-outpost', 'sea', beacon, outpost), true, 'off the Beacon Shore');
  // A city's social space no region lists is landed on from anywhere in reach of its island, as before.
  const social = reachOfNode('overlook-social', 'social');
  assert.equal(arrives('node-overlook-social', 'sea', weirlands, social), true);
});

test("Underbough, the Beacon Shore's town, is landed at from the sea off its region alone, and through no gate", () => {
  const anchorage = (name: string): [number, number] => {
    const [x = 0, y = 0] = regions[0]?.regions.find((region) => region.name === name)?.anchorage ?? [];
    return [x, y];
  };
  const [beacon, weirlands] = [anchorage('The Beacon Shore'), anchorage('The Weirlands')];
  const town = reachOf(
    [{ id: 'underbough', kind: 'social', continent: 'continent-1' }],
    layout.continents,
    'underbough',
  );
  assert.ok(town && toCoast(weirlands, town.coast) <= LANDFALL_M, 'off the Weirlands, in reach of the island');
  assert.equal(arrives('node-underbough', 'sea', beacon, town), true, 'off the Beacon Shore');
  assert.equal(arrives('node-underbough', 'sea', weirlands, town), false, 'off the Weirlands');
  assert.equal(arrives('node-underbough', 'node-overlook-social', beacon, town), false, 'from Overlook, no way leads');
  // The Breach's gate stands in it: its run is gone into from the town and left back to it, wherever the ship lies.
  const run = 'node-underbough--breach-hard--run-k3j4h5g6';
  assert.equal(arrives(run, 'node-underbough', weirlands, town), true, 'into the Breach from its gate');
  assert.equal(arrives('node-underbough', run, weirlands, town), true, 'back to the gate from the Breach');
  assert.equal(arrives(run, 'sea', beacon, town), false, 'never from the sea');
});

test('a character comes back on foot to the social space it last stood in, from whatever room held it since', () => {
  const town = reachOf(
    [{ id: 'underbough', kind: 'social', continent: 'continent-1' }],
    layout.continents,
    'underbough',
  );
  // Gone from Underbough to one of its company in the Downs, then logged out there: it logs back in to Underbough.
  const downs = 'node-saltgrass-downs';
  assert.equal(arrives('node-underbough', downs, null, town, null, 'underbough'), true, 'where it last stood');
  assert.equal(
    arrives('node-underbough', downs, null, town, null, 'overlook-social'),
    false,
    'it last stood in Overlook',
  );
  assert.equal(arrives('node-underbough', downs, null, town), false, 'it never stood in a social space');
  assert.equal(arrives('node-underbough--elite', downs, null, town, null, 'underbough'), false, 'only its own room');
  // A guild outpost's site is no social space, though its room keeps where a body last stood as one does: it is
  // entered by its own ways alone.
  const outpost = reachOf(
    [{ id: 'tern-strand-outpost', kind: 'outpost', continent: 'continent-1' }],
    layout.continents,
    'tern-strand-outpost',
  );
  const grotto = 'node-krakens-grotto';
  const into = arrives('node-tern-strand-outpost', grotto, null, outpost, null, 'tern-strand-outpost');
  assert.equal(into, false, 'not into an outpost by where it last stood');
  // As its kept body says it.
  const kept = (last: unknown) => JSON.stringify({ ship_at: [1, 2], last });
  assert.equal(stoodIn(kept({ kind: 'social', node: 'underbough', at: [0, 0, 0], facing: 0 })), 'underbough');
  assert.equal(stoodIn(kept({ kind: 'sea' })), null);
  assert.equal(stoodIn(kept(null)), null);
  assert.equal(stoodIn('not a body'), null);
});

test("a region's dungeon's run is entered from the sea alone, its ship off that region of its island", () => {
  const anchorage = (name: string): [number, number] => {
    const [x = 0, y = 0] = regions[0]?.regions.find((region) => region.name === name)?.anchorage ?? [];
    return [x, y];
  };
  const [beacon, weirlands] = [anchorage('The Beacon Shore'), anchorage('The Weirlands')];
  const island = islandReach(layout.continents, 'continent-1');
  // The Beacon Shore is the island's first region, the Weirlands its second.
  const run = 'region-dungeon-continent-1-r0-d20420-n1--elite--run-k3j4h5g6';
  assert.equal(arrives(run, 'sea', beacon, island), true, 'off the Beacon Shore');
  assert.equal(arrives(run, 'sea', weirlands, island), false, 'off another region');
  assert.equal(arrives(run, 'sea', [beacon[0], beacon[1] - 200_000], island), false, 'out of reach of the island');
  assert.equal(arrives(run, 'node-saltgrass-downs', beacon, island), false, 'from a node');
  assert.equal(arrives(run, null, beacon, island), false, 'from nowhere');
  assert.equal(arrives(run, run, null, island), true, 'back into it');
  assert.equal(arrives(run, 'sea', beacon, { ...island, locked: true }), false, 'an island not yet named');
});

test('a story mission’s run is entered from the town it is begun from and left back under its gate alone', () => {
  const [town, run] = ['node-underbough', 'node-underbough--mission-1--run-k3j4h5g6'];
  assert.ok(MISSIONS.find((mission) => mission.id === 'mission-1')?.live, 'every player walks it');
  assert.equal(arrives(run, town, null, null), true, 'in from its town');
  assert.equal(arrives(town, run, null, null), true, 'out to it');
  assert.equal(arrives(run, 'node-saltgrass-downs', null, null), false, 'from no other place');
  assert.equal(arrives('node-saltgrass-downs--mission-1--run-k3j4h5g6', 'node-saltgrass-downs', null, null), false);
  const mouth = 6;
  assert.equal(cameOutOf(town, run, mouth), true, 'out under the gate, its mouth');
  assert.equal(cameOutOf(town, run, mouth + 1), false, 'not by the next mission’s');
  assert.equal(cameOutOf(town, run, 0), false, 'not before a dungeon’s door');
});

test('a character comes into each place with its ammunition full, but not by a dungeon’s door nor on a rejoin', () => {
  const patrol = 'node-saltgrass-downs';
  // In and out of a patrol's dungeon, at Normal and as a harder tier's run.
  for (const dungeon of [`${patrol}--dungeon-1`, `${patrol}--elite--dungeon-1--run-k3j4h5g6`]) {
    assert.equal(fillsAmmo(dungeon, patrol), false, `into ${dungeon}`);
    assert.equal(fillsAmmo(patrol, dungeon), false, `out of ${dungeon}`);
  }
  // A mission's run begun at its town's gate (its test run), an Elite Dungeon's door at Normal and at Elite, a guild's
  // Delve Gate, the Breach's gate in its town.
  const guild = 'node-oakfast-landing--guild-0a1b2c3d4e5f60718293a4b5c6d7e8f9';
  for (const [zone, run] of [
    ['node-underbough', 'node-underbough--mission-1--test-k3j4h5g6'],
    ['node-krakens-grotto', 'node-krakens-grotto--run-k3j4h5g6'],
    ['node-krakens-grotto--elite', 'node-krakens-grotto--elite--run-k3j4h5g6'],
    [guild, `${guild}--run-k3j4h5g6`],
    ['node-underbough', 'node-underbough--breach-normal--run-k3j4h5g6'],
  ]) {
    assert.equal(fillsAmmo(run, zone), false, `into ${run}`);
    assert.equal(fillsAmmo(zone, run), false, `out of ${run}`);
  }
  // A sea island's dungeon, by its island's door and out to the sea; another island's, as a company is joined in it.
  const [isle, cave] = ['isle-7-0123456789abcdef', 'sea-dungeon-continent-2-crypt-88888888'];
  assert.equal(fillsAmmo(cave, isle), false, 'in by its island’s door');
  assert.equal(fillsAmmo(`${cave}--elite--run-k3j4h5g6`, `${isle}--elite`), false, 'in by its door at Elite');
  assert.equal(fillsAmmo('sea', cave), false, 'out to the sea');
  assert.equal(fillsAmmo(cave, 'isle-8-0000000000000001'), true, 'in from another island');
  assert.equal(fillsAmmo(isle, 'sea'), true, 'ashore on the island');
  // Every other way is an arrival: a gate to the next zone, the sea, a passage zone and the next, home, the Throat.
  const [zone, next] = ['passage-continent-1-w2900-z4', 'passage-continent-1-w2900-z12'];
  assert.equal(fillsAmmo(patrol, 'node-highwater-fells'), true, 'through a gate');
  assert.equal(fillsAmmo(patrol, 'sea'), true, 'ashore');
  assert.equal(fillsAmmo('sea', patrol), true, 'to sea');
  assert.equal(fillsAmmo(zone, patrol), true, 'into the passages');
  assert.equal(fillsAmmo(next, zone), true, 'on to the next passage zone');
  assert.equal(fillsAmmo('passage-continent-1-w2901-z4', zone), true, 'that zone in another week');
  for (const copy of [`${zone}--2`, `${zone}--run-k3j4h5g6`]) assert.equal(fillsAmmo(copy, zone), false, copy);
  assert.equal(fillsAmmo(patrol, next), true, 'home');
  const throat = 'node-saltworm-warrens--worms-throat--run-k3j4h5g6';
  assert.equal(fillsAmmo(throat, 'node-saltworm-warrens--elite--run-k3j4h5g6'), true, 'through the wall');
  assert.equal(fillsAmmo('node-saltworm-warrens--elite--run-k3j4h5g6', 'sea'), true, 'a run begun at sea');
  assert.equal(fillsAmmo(patrol, null), true, 'a character no room held before');
  // A rejoin keeps it as it was.
  for (const room of [patrol, `${patrol}--dungeon-1`, 'sea', zone]) assert.equal(fillsAmmo(room, room), false, room);
});

test('the Worm’s Throat is come into from its Warrens’ run at Elite alone, and left back to the Warrens at Elite', () => {
  const throat = 'node-saltworm-warrens--worms-throat--run-k3j4h5g6';
  assert.equal(arrives(throat, 'node-saltworm-warrens--elite--run-k3j4h5g6', null, reach()), true, 'through the wall');
  assert.equal(arrives(throat, 'node-saltworm-warrens--elite--run-a1b2c3d4', null, reach()), false, "another run's");
  assert.equal(arrives(throat, 'node-saltworm-warrens--elite', null, reach()), false, 'never from outside');
  assert.equal(arrives(throat, 'node-saltworm-warrens--abyss--run-k3j4h5g6', null, reach()), false, 'nor at Abyss');
  assert.equal(arrives(throat, 'node-barrow-halls--elite--run-k3j4h5g6', null, reach()), false, 'nor elsewhere');
  assert.equal(arrives('node-saltworm-warrens--elite', throat, null, reach()), true, 'out to the Warrens');
  assert.equal(cameOutOf('node-saltworm-warrens--elite', throat, 0), true, 'before its entrance');
});
