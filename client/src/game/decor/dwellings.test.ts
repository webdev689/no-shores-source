import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placedRefusal } from './decorLaw.ts';
import { AUREM_MOST, CABIN, HOME, HOME_PRICE, cabinRoom, dwellingOf, homeRoom, saleBack } from './dwellings.ts';
import ships from '../../../../content/ships/ships.json' with { type: 'json' };

test('a home costs 250 Aurem a square metre of its floor, within what may be held, and sells back for 85%', () => {
  assert.equal(HOME_PRICE, 12_000, 'its 48 m²');
  assert.ok(HOME_PRICE <= AUREM_MOST, 'never more than the most Aurem held');
  assert.equal(saleBack(HOME_PRICE), 10_200);
  assert.equal(saleBack(-5), 0);
});

test("a dwelling's room is named by its home's key or its owner's account, and nothing else reads as one", () => {
  assert.equal(homeRoom('west-3'), 'home-west-3');
  assert.deepEqual(dwellingOf('home-west-3'), { kind: 'home', key: 'west-3' });
  assert.deepEqual(dwellingOf('home-east-9'), { kind: 'home', key: 'east-9' });
  const account = '0f8e0c3a-1d2b-4c5d-8e9f-a0b1c2d3e4f5';
  assert.equal(cabinRoom(account), 'cabin-0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5');
  assert.deepEqual(dwellingOf(cabinRoom(account)), { kind: 'cabin', key: '0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5' });
  for (const other of ['home-west-0', 'home-north-1', 'home-west-10', 'cabin-1234', 'node-overlook-social', 'home-'])
    assert.equal(dwellingOf(other), null, other);
});

test("each dwelling's way in and out is kept clear by its own floor's clear rects, and its middle stands open", () => {
  for (const [name, dwelling] of [
    ['home', HOME],
    ['cabin', CABIN],
  ] as const) {
    const [west, north, east, south] = dwelling.space.floor;
    for (const [rectWest, rectNorth, rectEast, rectSouth] of dwelling.space.clear)
      assert.ok(rectWest >= west && rectNorth >= north && rectEast <= east && rectSouth <= south, `${name} inside`);
    const [x, y] = dwelling.arrive;
    assert.ok(x > west && x < east && y > north && y < south, `${name}'s arrival on its floor`);
    const within = ([atX, atY]: readonly number[], [rectWest, rectNorth, rectEast, rectSouth]: readonly number[]) =>
      (atX ?? 0) > (rectWest ?? 0) &&
      (atX ?? 0) < (rectEast ?? 0) &&
      (atY ?? 0) > (rectNorth ?? 0) &&
      (atY ?? 0) < (rectSouth ?? 0);
    for (const [way, spot] of [
      ['arrival', dwelling.arrive],
      ['door', dwelling.door],
    ] as const) {
      assert.ok(
        dwelling.space.clear.some((rect) => within(spot, rect)),
        `${name}'s ${way} is kept clear of furnishing`,
      );
      assert.ok(!dwelling.solids.some((solid) => within(spot, solid)), `${name}'s ${way} is not in what is built`);
    }
    const chair = { id: 'aaaaaaaa', piece: 'chair', x: 0, y: 0, z: 0, turn: 0, size: 1 };
    let open = 0;
    for (let atX = west + 0.5; atX < east; atX += 1)
      for (let atY = north + 0.5; atY < south; atY += 1)
        if (placedRefusal(dwelling.space, { ...chair, x: atX, y: atY }) === null) open += 1;
    assert.ok(open >= 20, `${name}: ${open} square metres a chair stands on`);
  }
  assert.equal(
    placedRefusal(CABIN.space, { id: 'aaaaaaaa', piece: 'crate', x: 3, y: 0, z: 0, turn: 0, size: 1 }),
    'Keep the way clear.',
    'the stairs',
  );
  assert.equal(
    placedRefusal(HOME.space, { id: 'aaaaaaaa', piece: 'crate', x: 4, y: 0.6, z: 0, turn: 0, size: 1 }),
    'Keep the way clear.',
    'the door',
  );
});

test("the cabin's way in and out stand where its published mesh's markers do (content/ships/ships.json)", () => {
  // The markers are in the cabin's own frame (x toward the bow, y to port); the room's y runs to starboard.
  const [inside, exit] = [ships.cabin.inside, ships.cabin.exit];
  assert.deepEqual(CABIN.arrive.slice(0, 2), [inside[0], -(inside[1] ?? 0)], 'Cabin.Inside');
  assert.deepEqual(CABIN.door, [exit[0], -(exit[1] ?? 0)], 'Cabin.Exit');
});
