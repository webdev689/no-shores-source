import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import * as flatbuffers from 'flatbuffers';
import { Naval, Orders, Snapshot, Vessel } from '../../../generated/messages/ts/overlook/wire.ts';
import { commissionOf, fleetOf, ordersBytes } from './fleetMessages.ts';
import { readFromRoom } from './messages.ts';

const written = (name: string) =>
  readFile(new URL(`../../../target/protocol/${name}`, import.meta.url))
    .then((bytes) => new Uint8Array(bytes))
    .catch(() => {
      throw new Error(`protocol/${name} is not built: run \`cargo test -p protocol\``);
    });

test('a fleet snapshot the server wrote reads back as its ships and what happened', async () => {
  // crates/protocol/src/fleet_tests.rs writes this: two players' ships, 3 and 4, and captain 9, with an event of
  // every kind but a ball flown out of reckoning.
  const fleet = readFromRoom(await written('fleet.bin'));
  assert.equal(fleet?.kind, 'snapshot');
  if (fleet?.kind !== 'snapshot') return;
  assert.deepEqual(
    fleet.vessels.map((vessel) => [vessel.id, vessel.captain, vessel.acknowledged]),
    [
      [3, false, 12],
      [4, false, 0],
      [9, true, 0],
    ],
  );
  const [first] = fleet.vessels;
  assert.deepEqual(Array.from(first?.ship ?? []), [200_000, 300_000, 0.5, 1.5, -0.25, 3, 1, 2]);
  assert.deepEqual(first?.hurts, { hull: 240, maxHull: 240, sail: 96, maxSail: 96, crew: 10, maxCrew: 10 });
  assert.deepEqual([first?.state, first?.load, fleet.vessels[2]?.mode], ['afloat', 1, 'cruise']);
  assert.deepEqual(
    fleet.vessels.map((vessel) => [vessel.faction, vessel.rank]),
    [
      [0, 0],
      [0, 0],
      [1, 3],
    ],
    'players’ ships, then a Grey Tithe Elite',
  );
  assert.deepEqual(
    fleet.naval.map((event) => [event.tick, event.kind, event.ship, event.detail]),
    [
      [7n, 'muzzle', 3, 0],
      [8n, 'hit', 9, 1],
      [8n, 'splash', 9, 0],
      [9n, 'run-out', 9, 1],
      [9n, 'state', 9, 1],
      [10n, 'refused', 4, 3],
      [10n, 'no-sail', 4, 0],
      [10n, 'load', 3, 2],
      [11n, 'gone', 9, 0],
      [12n, 'ram', 9, 0],
      [13n, 'struck-at', 9, 1],
      [13n, 'sail-lost', 9, 2],
      [13n, 'mast-fell', 9, 1],
      [13n, 'struck', 9, 0],
      [14n, 'sinking', 9, 0],
      [15n, 'flotsam', 21, 2],
      [16n, 'gathered', 21, 0],
      [16n, 'boarding', 9, 0],
    ],
  );
  const ram = fleet.naval[9];
  assert.deepEqual([ram?.by, ram?.point, ram?.left], [4, [7, 8, 1], 27], 'a ram: who rammed, where, and what it took');
  const [muzzle, hit] = fleet.naval;
  assert.deepEqual([muzzle?.point, muzzle?.launch, hit?.by], [[1, 2, 3], [50, 2, 4], 3]);
  assert.deepEqual([fleet.naval[5]?.side, fleet.naval[5]?.left], [0, 2.5]);
  assert.deepEqual([fleet.tick, fleet.players, fleet.ships, fleet.fightClock], [77n, [], [], 0]);
});

test('orders are its helm, its look and its ray, the fire, the brace, a load, where it puts to sea and a call', () => {
  const ray = [200_001.5, 300_002, 6.5, 0.5, -0.25, -0.125];
  const bytes = ordersBytes(41, {
    steer: -0.75,
    climb: -1,
    look: { bearing: -97.5, range: 64.25, ray },
    fire: true,
    brace: false,
    load: 3,
    putToSea: [200_000, 300_000, 1.25],
    call: 'captain',
    captain: { faction: 1, rank: 4, level: 12, shipLevel: 9 },
  });
  const orders = Orders.getRootAsOrders(new flatbuffers.ByteBuffer(bytes));
  assert.deepEqual(
    [orders.sequence(), orders.steer(), orders.climb(), orders.fire(), orders.brace(), orders.load()],
    [41, -0.75, -1, true, false, 3],
  );
  assert.deepEqual(Array.from(orders.aimArray() ?? []), [-97.5, 64.25, ...ray]);
  assert.deepEqual([Array.from(orders.putToSeaArray() ?? []), orders.call()], [[200_000, 300_000, 1.25], 1]);
  assert.deepEqual([orders.callFaction(), orders.callRank()], [1, 4], 'a Miniboss of the Grey Tithe called');
  assert.deepEqual([orders.callLevel(), orders.shipLevel()], [12, 9], 'at level 12, the ship fitted at level 9');
  const plain = Orders.getRootAsOrders(
    new flatbuffers.ByteBuffer(
      ordersBytes(2, {
        steer: 0,
        climb: 0,
        look: null,
        fire: false,
        brace: false,
        load: 0,
        putToSea: null,
        call: 'send off',
      }),
    ),
  );
  assert.deepEqual([plain.aimLength(), plain.putToSeaLength(), plain.call()], [0, 0, 255]);
  assert.deepEqual([plain.callFaction(), plain.callRank()], [0, 0], 'no captain called, none named');
  assert.deepEqual([plain.callLevel(), plain.shipLevel()], [0, 0], 'and no levels');
});

test('orders never wrap a number past its field: its number, load and call are refused, and its rudder, rung and look are held within what the room takes', () => {
  const orders = {
    steer: 3,
    climb: 255,
    look: { bearing: 400, range: 2e6 },
    fire: false,
    brace: false,
    load: 0,
    putToSea: null,
    call: 'none',
  } as const;
  const held = Orders.getRootAsOrders(new flatbuffers.ByteBuffer(ordersBytes(1, orders)));
  assert.deepEqual([held.steer(), held.climb(), Array.from(held.aimArray() ?? [])], [1, 1, [180, 1e5]]);
  const under = { ...orders, steer: -3, climb: -255, look: { bearing: -400, range: -5 } };
  const low = Orders.getRootAsOrders(new flatbuffers.ByteBuffer(ordersBytes(1, under)));
  assert.deepEqual([low.steer(), low.climb(), Array.from(low.aimArray() ?? [])], [-1, -1, [-180, 0]]);
  assert.throws(() => ordersBytes(-1, orders), RangeError);
  assert.throws(() => ordersBytes(2 ** 32, orders), RangeError);
  assert.throws(() => ordersBytes(1, { ...orders, load: 5 }), RangeError);
  assert.throws(() => ordersBytes(1, { ...orders, steer: Number.NaN }), RangeError);
  assert.throws(() => ordersBytes(1, { ...orders, look: { bearing: 0, range: 5, ray: [Number.NaN] } }), RangeError);
  assert.throws(() => ordersBytes(1, { ...orders, putToSea: [Number.POSITIVE_INFINITY, 0, 0] }), RangeError);
  const calling = { ...orders, call: 'captain' } as const;
  assert.throws(() => ordersBytes(1, { ...calling, captain: { faction: 258, rank: 2 } }), RangeError);
  assert.throws(() => ordersBytes(1, { ...calling, captain: { faction: 1, rank: 6 } }), RangeError);
  assert.throws(() => ordersBytes(1, { ...calling, captain: { faction: 1, rank: 2, level: 31 } }), RangeError);
  assert.throws(() => ordersBytes(1, { ...calling, captain: { faction: 1, rank: 2, shipLevel: 31 } }), RangeError);
});

/** A fleet snapshot of one ship with `guns` (each battery's seconds left, then each one's share loaded) and 3 fire
 *  barrels, a barrel dropped and one bursting, and the fire barrels afloat as `afloat` says. */
function fleetSnapshot(guns: readonly number[], afloat: readonly number[]): Snapshot {
  const builder = new flatbuffers.Builder(256);
  const numbers = (values: readonly number[]) => Vessel.createShipVector(builder, [...values]);
  const [ship, pose, hurts, gunsAt] = [
    numbers([1, 2, 0, 0, 0, 0, 0, 2]),
    numbers([0, 0, 0, 0]),
    numbers([240, 240, 96, 96, 10, 10]),
    Vessel.createGunsVector(builder, [...guns]),
  ];
  Vessel.startVessel(builder);
  Vessel.addId(builder, 3);
  Vessel.addShip(builder, ship);
  Vessel.addPose(builder, pose);
  Vessel.addHurts(builder, hurts);
  Vessel.addGuns(builder, gunsAt);
  Vessel.addLoad(builder, 1);
  // Its port and bow guns run out.
  Vessel.addRunOut(builder, 5);
  Vessel.addBarrels(builder, 3);
  const vessel = Vessel.endVessel(builder);
  const event = (kind: number, striker: number, point: readonly number[]) => {
    const where = Naval.createPointVector(builder, [...point]);
    const launch = Naval.createLaunchVector(builder, [0, 0, 0]);
    return Naval.createNaval(builder, 9n, kind, 3, striker, 0, 3, where, launch, 0, kind === 20 ? 0 : 4);
  };
  const naval = Snapshot.createNavalVector(builder, [event(20, 0, [1, 12, 0]), event(21, 3, [40, 2, 0.4])]);
  const [vessels, barrels] = [
    Snapshot.createVesselsVector(builder, [vessel]),
    Snapshot.createBarrelsVector(builder, [...afloat]),
  ];
  Snapshot.startSnapshot(builder);
  Snapshot.addVessels(builder, vessels);
  Snapshot.addNaval(builder, naval);
  Snapshot.addBarrels(builder, barrels);
  builder.finish(Snapshot.endSnapshot(builder));
  return Snapshot.getRootAsSnapshot(new flatbuffers.ByteBuffer(builder.asUint8Array()));
}

test("a fleet's ship reads its four batteries and its fire barrels left; a barrel's drop and blast; the barrels afloat", () => {
  const fleet = fleetOf(fleetSnapshot([0, 1.5, 0, 4, 1, 0.5, 1, 0.2], [7, 10, 20, 0.1]));
  const [vessel] = fleet.vessels;
  assert.deepEqual(vessel?.guns, { left: [0, 1.5, 0, 4], progress: [1, 0.5, 1, 0.2] });
  assert.deepEqual([vessel?.barrels, vessel?.runOut], [3, 5], 'its port and bow guns run out');
  assert.deepEqual(
    fleet.naval.map((event) => [event.kind, event.ship, event.by, event.side, event.point, event.shot]),
    [
      ['barrel', 3, 0, 3, [1, 12, 0], 0],
      ['blast', 3, 3, 3, [40, 2, 0.4], 4],
    ],
    'each with its load as the room tells it',
  );
  assert.deepEqual(fleet.barrels, [[7, 10, 20, 0.1]]);
  assert.throws(() => fleetOf(fleetSnapshot([0, 0, 1, 1], [])), /not whole/, 'two sides are not four');
  assert.throws(() => fleetOf(fleetSnapshot([0, 0, 0, 0, 1, 1, 1, 1], [7, 10, 20])), /not whole/);
});

test('an older room’s captain, sent with no faction or rank, reads as a Major of the Grey Tithe', () => {
  assert.deepEqual(commissionOf(0, 0), { faction: 1, rank: 2 });
  assert.deepEqual(commissionOf(1, 3), { faction: 1, rank: 3 });
});
