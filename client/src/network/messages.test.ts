import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import shipDress from '../../../content/gear/ship_dress.json' with { type: 'json' };
import * as flatbuffers from 'flatbuffers';
import { Course, FromRoom, Input, Snapshot } from '../../../generated/messages/ts/overlook/wire.ts';
import { PROTOCOL } from '../../../generated/messages/ts/version.ts';
import type { FightOrders } from '../rules/fightRules.ts';
import { fighterView, glanceView, statusesOf } from '../rules/fighters.ts';
import { floatsOf, startMovementRules } from '../rules/movementRules.ts';
import { courseBytes, ordersBytes, walkBytes } from './courseMessages.ts';
import { inputBytes, readFromRoom } from './messages.ts';
import { fightViewOf, ordersNumbers } from './seaFight.ts';
import { HEROIC, MARK, PUBLIC_KIND, PUBLIC_PHASE } from './publicMessages.ts';

const target = (path: string) => new URL(`../../../target/${path}`, import.meta.url);
const built = (path: string, how: string) =>
  readFile(target(path)).catch(() => {
    throw new Error(`${path} is not built: ${how}`);
  });
const written = async (name: string) => new Uint8Array(await built(`protocol/${name}`, 'run `cargo test -p protocol`'));

test("the room's word on how many messages it took reads back as the server wrote it", async () => {
  assert.deepEqual(readFromRoom(await written('taken.bin')), { kind: 'taken', messages: 4_294_967_290 });
});

test('a welcome and a snapshot the server wrote read back to the bit', async () => {
  // protocol_tests.rs writes these messages: a welcome into Overlook's social space, in the protocol both were built
  // from; one player standing inside, one after half a second's walk, swinging and warned; and the first's dress.
  const dressed = [{ player: 7, dress: '{"body":"male"}' }];
  // Everyone's plate: a named player at level 20, their Prestige, a menu open and Saltwarden worn, and a guest,
  // nameless.
  const plates = [
    { player: 7, name: 'Wooden_Osprey', level: 24, menu: true, tag: 'SALT', title: 'saltwarden' },
    { player: 9, name: '', level: 6, menu: false, tag: '', title: '' },
  ];
  const node = { id: 'overlook-social', bounds: [2_808_986, 1_201_139, 2_809_442, 1_201_455.5] };
  assert.deepEqual(readFromRoom(await written('joined.bin')), {
    kind: 'joined',
    player: 7,
    dressed,
    plates,
    node,
    protocol: PROTOCOL,
    epoch: 1_234_567.25,
  });
  const snapshot = readFromRoom(await written('snapshot.bin'));
  assert.equal(snapshot?.kind, 'snapshot');
  if (snapshot?.kind !== 'snapshot') return;
  const rules = await startMovementRules(
    await built('wasm32-unknown-unknown/release/movement_wasm.wasm', 'run `npm run wasm`'),
  );
  rules.setCourse([]);
  let walked = rules.standing(1.5, -2.25);
  const walk = { forward: 1, sideways: 0, yaw: 0.3, run: false, jump: false, crouch: false, mounted: false };
  for (let tick = 0; tick < 30; tick++) walked = rules.step(walked, walk);
  assert.equal(snapshot.tick, 1234n);
  const read = snapshot.players.map(({ player, acknowledged, body, anim, frame, facing, standing, work }) => ({
    seen: [player, acknowledged, anim, frame, facing, standing, work],
    body: floatsOf(body),
  }));
  assert.deepEqual(
    read.map((each) => each.seen),
    [
      [7, 0, '', 0, 0, { kind: 'inside' }, undefined],
      [9, 30, 'attack_sword', 4, 0.75, { kind: 'warned', ticks: 432 }, 1],
    ],
    'player 9 at a quarrying',
  );
  // The snapshot is player 9's: theirs crosses whole, and player 7's packed, each number within half a thousandth.
  assert.deepEqual(read[1]?.body, floatsOf(walked));
  const stood = floatsOf(rules.standing(1.5, -2.25));
  assert.ok(read[0]?.body.every((number, index) => Math.abs(number - (stood[index] ?? 0)) <= 0.0005 + 1e-9));
  assert.deepEqual([snapshot.dressed, snapshot.plates, snapshot.ships], [dressed, plates, []]);
  // The second player's fighter: a sword drawn, its lock on foe 12, some Grace worn.
  const fighting = fighterView(snapshot.players[1]?.fighter ?? []);
  assert.deepEqual([fighting.target, fighting.grace, fighting.health, fighting.side], [12, 88, 100, 'players']);
  assert.equal(fighting.x, walked.x);
  // The brute, staggered by a parry, 40 of its 130 health gone, its lock on the player; let down from airship 3 at
  // tick 1230, landing at 1290.
  const [foe] = snapshot.foes;
  assert.deepEqual(foe?.arrival, { kind: 1, from: 3, drops: 1230, lands: 1290 });
  assert.equal(snapshot.foes[1]?.arrival, null, 'one landed crosses with none');
  const brute = glanceView(foe?.glance ?? []);
  assert.deepEqual(
    [foe?.id, foe?.kind, brute.health, brute.healthMax, brute.target, brute.side],
    [12, 3, 90, 130, 9, 'foes'],
  );
  // A hostile brute of the Elite rank in its first phase, alert.
  assert.deepEqual([foe?.type, foe?.rank, foe?.faction, foe?.phase, foe?.alert], [4, 3, 1, 1, 2]);
  assert.deepEqual(brute.action, { kind: 'staggered', left: 30, cause: 'parried' });
  // The brute Exposed for 200 ticks and immune to a Charge for 90; the second player Veiled for 150 and Hasted for 30.
  assert.deepEqual(foe?.statuses, { expose: 200, charge: 0, chargeImmune: 90 });
  assert.equal(foe?.name, 'The Warden of the Fissure', 'the name it stands under');
  // A heroic Fissure in its second stage, eleven of fourteen shards set, the fissure and a shard carried by player 9.
  const event = snapshot.public;
  assert.deepEqual(
    [event?.kind, event?.phase, event?.ticksLeft, event?.nextKind, event?.nextTicks, event?.ground],
    [PUBLIC_KIND.fissure, PUBLIC_PHASE.running, 12_000, PUBLIC_KIND.raid, 25_200, [10, -20.5, 3.25]],
  );
  assert.deepEqual(
    [event?.stage, event?.stages, event?.progress, event?.needed, event?.heroic, event?.bonus, event?.nextWaveTicks],
    [2, 2, 11, 14, HEROIC.met, true, 1_500],
  );
  assert.deepEqual([event?.radius, event?.nextGround, event?.heroicTicks], [27.5, [140, 60, 4.5], 1_234]);
  // An Elite Dungeon's encounters (crates/protocol/src/encounter_wire_tests.rs ENCOUNTER): its Litany broken, its
  // Weighing running with the first of two plates held, its Ascent waiting; its Boss warded at one third.
  assert.deepEqual(snapshot.encounter, {
    seals: [
      { kind: 1, state: 2, progress: 1, marks: [2, 2, 2, 2, 2], relic: 1 },
      { kind: 2, state: 1, progress: 0.45, marks: [1, 0], relic: 1 },
      { kind: 3, state: 0, progress: 0, marks: [0, 2], relic: 1 },
      { kind: 4, state: 1, progress: 0.12, marks: [1], relic: 0.64 },
    ],
    woken: true,
    boss: 31,
    ward: 2,
    wardsBroken: 1,
    anchors: [1, 0.333, 0],
    reckoningTicks: 300,
    reckoningAt: 1,
    fury: 4,
    furyTicks: 3_600,
    slamTicks: 90,
  });
  assert.deepEqual(event?.marks, [
    { kind: MARK.fissure, id: 0, at: [10, -20.5, 3.25], health: 0.25, state: 0 },
    { kind: MARK.carried, id: 9, at: [12, -18, 3.5], health: 1, state: 0 },
  ]);
  // A foe is no one's companion; the officer ashore beside player 9 is, named by their names' places.
  assert.equal(foe?.companion, null);
  assert.deepEqual(snapshot.foes[1]?.companion, { leader: 9, given: 2, family: 5, post: 4 });
  const own = {
    crit: 0,
    expose: 0,
    charge: 0,
    haste: 30,
    linked: 0,
    veiled: 150,
    tempest: 0,
    lashes: 0,
    chargeImmune: 0,
  };
  assert.deepEqual(statusesOf(snapshot.players[1]?.fighter ?? []), own);
  assert.deepEqual(
    snapshot.events.map((event) => [
      event.tick,
      event.kind,
      event.how,
      event.striker,
      event.defender,
      event.amount,
      event.stroke,
      event.crit,
      event.element,
      event.from,
    ]),
    [
      [1233n, 3, 1, 12, 9, 0, 0, false, 0, 0],
      [1234n, 1, 8, 9, 12, 35, 3, true, 2, 14],
      // An Elite Dungeon's moments, numbered as the room's judging numbers them (the page's `EVENT`, cues.test.ts).
      ...[26, 27, 28, 29, 30, 31, 32, 33, 34].map((kind) => [1235n, kind, 0, 0, 9, 1, 0, false, 0, 0]),
    ],
  );
  const [arrow] = snapshot.shots;
  assert.deepEqual([arrow?.owner, arrow?.ranged], [12, 1]);
  const flat = Math.cos(0.1);
  const along = [Math.sin(0.5) * flat, -Math.cos(0.5) * flat, Math.sin(0.1)];
  arrow?.at.forEach((value, axis) =>
    assert.ok(Math.abs(value - ([3, -6, 1.1][axis] ?? 0) - (along[axis] ?? 0) * 0.4) < 1e-12),
  );
  assert.equal(arrow?.muzzle, null, 'a shot still flying carries no muzzle');
  // Foe 12's ball, stopped half a metre into its seventh tick out from (4, -6, 1.1): its last segment and its muzzle.
  const ball = snapshot.shots[1];
  assert.deepEqual([ball?.ranged, ball?.age, ball?.at], [3, 6, [10, -6, 1.1]]);
  assert.ok(Math.abs((ball?.velocity[0] ?? 0) / 60 - 0.5) < 1e-12, 'to where it stopped');
  ball?.muzzle?.forEach((value, axis) => assert.ok(Math.abs(value - ([4, -6, 1.1][axis] ?? 0)) < 1e-12, `${value}`));
  assert.ok(ball?.muzzle);
});

test('the sea’s snapshot the server wrote reads back the traffic ids its room took, its friendly ships, its chart and its marks', async () => {
  const sea = readFromRoom(await written('sea.bin'));
  assert.equal(sea?.kind, 'snapshot');
  if (sea?.kind !== 'snapshot') return;
  assert.deepEqual(sea.taken, [2_605, 777]);
  assert.deepEqual(sea.friendlies, [{ traffic: 2_605, x: 1_500.5, y: 2_200.25, heading: 0.75, hull: 1, dark: true }]);
  assert.deepEqual(sea.charted, [
    { player: 4, at: [4_000_000.5, 90_000.25], name: 'Wren' },
    { player: 9, at: [-5, 7], name: '' },
  ]);
  assert.deepEqual(sea.chartMarks, [
    { at: [12_000.5, 34_000.25], kind: 'hostile' },
    { at: [-3, 8], kind: 'ruin' },
  ]);
});

/** The dresses every ship is built in, by their numbers, in the parts' order. */
const BUILT = ['bare_timber', 'unbanded', 'plain_canvas', 'overlook_flag', 'ships_iron'].map((id) =>
  shipDress.dress.findIndex((entry) => entry.id === id),
);

test('the sea’s snapshot the server wrote reads back as its ships, its hostiles, its fights and its walkers on deck', async () => {
  const sea = readFromRoom(await written('sea.bin'));
  const walker = sea?.kind === 'snapshot' ? sea.players[0] : undefined;
  assert.deepEqual(
    [walker?.player, walker?.acknowledged, walker?.body.x, walker?.body.y, walker?.body.z],
    [3, 41, 0.25, 2.5, 0.8],
  );
  assert.equal(walker?.fighter, null, 'a walker on deck crosses as their body alone, with no fighter');
  assert.deepEqual(sea?.kind === 'snapshot' ? [sea.tick, sea.ships] : null, [
    77n,
    [
      // The pace it sailed at, held down near a hostile: 5 where 60 was asked; and as each player keeps it: a dressed
      // and named Brig, and one the room knows no look of, the Sloop as built.
      {
        player: 3,
        x: 50_000,
        y: 149_880.25,
        heading: 0,
        pace: 5,
        hull: 2,
        dress: [1, 11, 21, 31, 45],
        name: [255, 3],
        emblem: 4,
      },
      {
        player: 4,
        x: 61_000,
        y: 149_000,
        heading: Math.PI / 2,
        pace: 0,
        hull: 0,
        dress: BUILT,
        name: [255, 255],
        emblem: 0,
      },
    ],
  ]);
  assert.deepEqual(sea?.kind === 'snapshot' ? sea.hostiles : null, [
    {
      id: 4,
      x: 1_000.5,
      y: 2_000.25,
      heading: 1.5,
      faction: 1,
      rank: 3,
      hull: 1,
      level: 23,
      sight: 25_920,
      way: 2.4 * 1.1,
    },
  ]);
  const fights = sea?.kind === 'snapshot' ? sea.fights : [];
  assert.deepEqual([fights[0]?.player, fights[0]?.faction, fights[0]?.rank, fights[0]?.hull], [2, 1, 4, 2]);
  assert.deepEqual([fights[0]?.mayBoard, fights[1]?.mayBoard], [true, false], 'whether each may board, the sea’s word');
  assert.deepEqual([fights[0]?.lesson, fights[1]?.lesson], [false, true], 'whether each is the lesson’s hulk');
  assert.deepEqual([fights[0]?.cut, fights[1]?.cut], [[], [1]], 'its captains whose colours were cut');
  const named = { name: 'Tithe Sloop', faction: fights[0]?.faction ?? 0, rank: fights[0]?.rank ?? 0 };
  const fight = fightViewOf(fights[0]?.view ?? [], named);
  assert.deepEqual([fight.captain.name, fight.captain.faction, fight.captain.rank], ['Tithe Sloop', 1, 4]);
  assert.equal(fightViewOf(fights[0]?.view ?? []).captain.name, 'Tithe Sloop', 'unnamed, a Major of the Grey Tithe');
  assert.deepEqual(
    [fight.clock, fight.over, fight.player.ship.slice(0, 3), fight.captain.ship.slice(0, 3)],
    [0, null, [0, 0, 0], [0, -700, 3]],
  );
  assert.deepEqual([fight.player.state, fight.captain.mode, fight.player.guns.load], ['afloat', 'cruise', 'round']);
  const other = fightViewOf(fights[0]?.view ?? [], named, (faction) => `of ${faction}`).others?.[0];
  assert.deepEqual(
    [other?.name, other?.faction, other?.rank, other?.ship.slice(0, 3), other?.mode],
    ['of 0', 0, 2, [400, -700, 0.5], 'cruise'],
    'a friendly Major fights too, beside the player',
  );
  // The same fight without it, as a room from before other captains sends any fight: no others, the rest alike.
  const alone = fightViewOf(fights[1]?.view ?? [], named);
  assert.deepEqual([fights[1]?.player, alone.others], [5, []]);
  assert.deepEqual({ ...alone, others: fight.others }, fight);
  assert.deepEqual([fight.lay?.side, fight.lay?.launches.length, fight.lay?.ends.length], ['starboard', 3, 3]);
  assert.ok((fight.lay?.radius ?? 0) > 0, 'the landing zone has a size');
  assert.ok(
    fight.lay?.ends.every((end) => end !== null && end.water && end.strike === null),
    'laid 80 m out with it 700 m off, each ball splashes',
  );
  assert.deepEqual(fight.events, [
    { kind: 'run-out', side: 'port' },
    { kind: 'ram', ship: 1, by: 0, point: [1, 2, 3], dealt: 4.5 },
  ]);
});

test('a fighting ship’s orders cross as the naval crate’s numbers', () => {
  const helm = { steer: -0.5, climb: 1 } as const;
  const aim = { bearing: 85, range: 120, ray: [4, 2.5, 6, 0.2, 1, -0.1] };
  const orders: FightOrders = { helm, aim, fire: true, brace: false, load: 'chain', boost: true };
  assert.deepEqual(ordersNumbers(orders), [-0.5, 1, 1, 1, 85, 120, 1, 4, 2.5, 6, 0.2, 1, -0.1, 1, 0, 3]);
  const rayless = { ...orders, aim: { bearing: 85, range: 120 } };
  assert.deepEqual(ordersNumbers(rayless), [-0.5, 1, 1, 1, 85, 120, 0, 0, 0, 0, 0, 0, 0, 1, 0, 3]);
  const course = Course.getRootAsCourse(new flatbuffers.ByteBuffer(ordersBytes(ordersNumbers(orders))));
  assert.deepEqual([Array.from(course.ordersArray() ?? []), course.pointsLength()], [ordersNumbers(orders), 0]);
});

test('an input is its number, its controls and fight buttons in the combat crate’s order, its look, its arms, the tick seen, a foe asked for, a dress if given, and a respawn', () => {
  const intent = new Float64Array([1, -0.5, 0.3, 1, 0, 1, 0, 1, 6, 1, 0, 1, -0.2]);
  const look = { anim: 'ride_gallop', frame: 3, facing: -1.5 };
  const parts = { intent, look, arms: 0x10002, seen: 977n, spawn: { type: 12, rank: 5 } };
  const input = Input.getRootAsInput(
    new flatbuffers.ByteBuffer(inputBytes(42, { ...parts, dress: '{"body":"female"}', respawn: true })),
  );
  assert.equal(input.sequence(), 42);
  assert.deepEqual(Array.from(input.controlsArray() ?? []), [1, -0.5, 0.3, 1, 0, 1, 0, 1]);
  assert.deepEqual(Array.from(input.combatArray() ?? []), [6, 1, 0, 1, -0.2]);
  assert.deepEqual(
    [input.anim(), input.frame(), input.facing(), input.dress(), input.arms(), input.seen(), input.spawn()],
    ['ride_gallop', 3, -1.5, '{"body":"female"}', 0x10002, 977n, 0],
  );
  assert.deepEqual([input.spawnType(), input.spawnRank(), input.respawn()], [12, 5, true]);
  const plain = Input.getRootAsInput(new flatbuffers.ByteBuffer(inputBytes(1, { ...parts, spawn: undefined })));
  assert.deepEqual([plain.dress(), plain.respawn(), plain.spawn(), plain.spawnType()], [null, false, 0, 0]);
  const reviving = Input.getRootAsInput(new flatbuffers.ByteBuffer(inputBytes(3, { ...parts, revive: true })));
  assert.deepEqual([reviving.revive(), plain.revive()], [true, false], 'Use held to revive, and not');
  const clearing = Input.getRootAsInput(new flatbuffers.ByteBuffer(inputBytes(2, { ...parts, spawn: 'clear' })));
  assert.deepEqual([clearing.spawn(), clearing.spawnType()], [255, 0]);
});

test('a room’s darkness and a revive under way the server wrote read back, its share from per mille', async () => {
  // protocol_tests.rs writes it: a darkness zone, player 3 fallen and player 7 reviving them, 425 per mille done.
  const read = readFromRoom(await written('reviving.bin'));
  assert.equal(read?.kind, 'snapshot');
  if (read?.kind !== 'snapshot') return;
  assert.deepEqual([read.darkness, read.reviving], [true, [{ fallen: 3, reviver: 7, progress: 0.425 }]]);
});

test('a boss’s ring the server wrote reads back, its middle and radius; none while it is down', async () => {
  // protocol_tests.rs writes it: a ring of 28 m round the Maw of the Shallows' arena.
  const read = readFromRoom(await written('boss-ring.bin'));
  assert.equal(read?.kind, 'snapshot');
  if (read?.kind !== 'snapshot') return;
  assert.deepEqual(read.bossRing, [2332758.5, 1815885.25, 28]);
  const plain = readFromRoom(await written('reviving.bin'));
  assert.equal(plain?.kind === 'snapshot' ? plain.bossRing : 'not a snapshot', null);
});

test('the Warrens’ hollow wall the server wrote reads back, its foot, facing and opening; none elsewhere', async () => {
  // protocol_tests.rs writes it: a wall given way.
  const read = readFromRoom(await written('hollow.bin'));
  assert.equal(read?.kind, 'snapshot');
  if (read?.kind !== 'snapshot') return;
  assert.deepEqual(read.hollow, { at: [12.5, 40.25, -8], facing: 1.5, open: true });
  const plain = readFromRoom(await written('reviving.bin'));
  assert.equal(plain?.kind === 'snapshot' ? plain.hollow : 'not a snapshot', null);
});

test('every horse the server wrote reads back whole, standing or galloping; none while none stands', async () => {
  // horse_wire_tests.rs writes it: player 7's horse standing called, player 9's galloping.
  const read = readFromRoom(await written('horses.bin'));
  assert.equal(read?.kind, 'snapshot');
  if (read?.kind !== 'snapshot') return;
  assert.deepEqual(read.horses, [
    { player: 7, at: [2332758.5, 1815885.25, 28.5], facing: 1.25, galloping: false, called: true },
    { player: 9, at: [2332700, 1815890, 27], facing: -2.5, galloping: true, called: false },
  ]);
  const plain = readFromRoom(await written('reviving.bin'));
  assert.deepEqual(plain?.kind === 'snapshot' ? plain.horses : 'not a snapshot', []);
});

test('every airship and crown the server wrote reads back whole', async () => {
  // arrival_wire_tests.rs writes it: airship 3 and crown 4, over the same ground.
  const read = readFromRoom(await written('arrivals.bin'));
  assert.equal(read?.kind, 'snapshot');
  if (read?.kind !== 'snapshot') return;
  const ship = {
    id: 3,
    kind: 1,
    at: [12.5, -40.25, 9.75],
    heading: 1.25,
    high: 24,
    began: 1000,
    hangs: 1480,
    leaves: 1800,
    gone: 2340,
  };
  assert.deepEqual(read.arrivals, [ship, { ...ship, id: 4, kind: 2, heading: 2.5, high: 0 }]);
});

test('a course is its points, x then y, and its pace', () => {
  const bytes = courseBytes(
    [
      [50_000, 150_000.5],
      [51_000, 149_000],
    ],
    20,
  );
  const course = Course.getRootAsCourse(new flatbuffers.ByteBuffer(bytes));
  assert.deepEqual([Array.from(course.pointsArray() ?? []), course.pace()], [[50_000, 150_000.5, 51_000, 149_000], 20]);
});

test('bytes that hold no message read as nothing', () => {
  assert.equal(readFromRoom(new Uint8Array()), null);
  assert.equal(readFromRoom(new Uint8Array([1, 2, 3])), null);
});

test('an input never wraps a number past its field: its number, arms and a foe’s type are refused, and its frame, the tick seen and a foe’s rank are held within range', () => {
  const look = { anim: 'idle', frame: 70_000, facing: 0 };
  const parts = { intent: new Float64Array(12), look, arms: 0, seen: 2n ** 70n, spawn: { type: 12, rank: 9 } };
  const high = Input.getRootAsInput(new flatbuffers.ByteBuffer(inputBytes(1, parts)));
  assert.deepEqual([high.frame(), high.seen(), high.spawnRank()], [0xffff, 2n ** 64n - 1n, 5]);
  const under = { ...parts, look: { ...look, frame: -3 }, seen: -1n, spawn: { type: 12, rank: 0 } };
  const low = Input.getRootAsInput(new flatbuffers.ByteBuffer(inputBytes(1, under)));
  assert.deepEqual([low.frame(), low.seen(), low.spawnRank()], [0, 0n, 1]);
  assert.throws(() => inputBytes(2 ** 32, parts), RangeError);
  assert.throws(() => inputBytes(1.5, parts), RangeError);
  assert.throws(() => inputBytes(1, { ...parts, arms: -1 }), RangeError);
  assert.throws(() => inputBytes(1, { ...parts, spawn: { type: 257, rank: 2 } }), RangeError);
  assert.throws(() => inputBytes(1, { ...parts, look: { ...look, frame: Number.NaN } }), RangeError);
  assert.throws(() => courseBytes([], 70_000), RangeError);
  assert.throws(() => walkBytes(-1, [0, 0, 0, 0, 0, 0, 0]), RangeError);
});

test("a snapshot carries how many plots its outpost's room has stood, which the page reads the plot again by", () => {
  const builder = new flatbuffers.Builder(64);
  Snapshot.startSnapshot(builder);
  Snapshot.addTick(builder, 7n);
  Snapshot.addOutpost(builder, 3);
  const snapshot = Snapshot.endSnapshot(builder);
  FromRoom.startFromRoom(builder);
  FromRoom.addSnapshot(builder, snapshot);
  builder.finish(FromRoom.endFromRoom(builder));
  const read = readFromRoom(builder.asUint8Array());
  assert.equal(read?.kind === 'snapshot' ? read.outpost : null, 3);
});
