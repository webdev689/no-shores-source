import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placedRefusal } from './decorLaw.ts';
import {
  AUREM_MOST,
  CABIN,
  type Dwelling,
  HOME,
  cabinRoom,
  dwellingIn,
  dwellingOf,
  homePrice,
  homeRoom,
  mintHome,
  saleBack,
} from './dwellings.ts';
import { VILLA_HOUSES } from './villaHouses.ts';
import ships from '../../../../content/ships/ships.json' with { type: 'json' };

const VILLAS = VILLA_HOUSES.map(
  (house, nth) => [`villa-${nth + 1}`, house, dwellingIn('home', `villa-${nth + 1}`)] as const,
);

test('a home costs 250 Aurem a square metre of its floor, every storey counted, within what may be held', () => {
  assert.equal(homePrice(HOME), 12_000, "Overlook's 48 m²");
  const prices = VILLAS.map(([, , villa]) => homePrice(villa));
  assert.equal(Math.min(...prices), 14_000, 'a cottage of 8 m by 7');
  assert.equal(Math.max(...prices), 65_000, 'a house of 13 m by 9.5, its upper storey 10.5 deep');
  assert.ok(
    prices.every((price) => price <= AUREM_MOST),
    'never more than the most Aurem held',
  );
  assert.equal(saleBack(homePrice(HOME)), 10_200);
  assert.equal(saleBack(-5), 0);
});

test("a home's room is named by its house's key and its own id, a cabin's by its owner's account, and nothing else", () => {
  const home = mintHome();
  assert.match(home, /^[0-9a-f]{16}$/);
  assert.notEqual(mintHome(), home, 'each its own');
  assert.equal(homeRoom('west-3', '0123456789abcdef'), 'home-west-3-0123456789abcdef');
  assert.deepEqual(dwellingOf('home-west-3-0123456789abcdef'), {
    kind: 'home',
    key: 'west-3',
    home: '0123456789abcdef',
  });
  assert.deepEqual(dwellingOf('home-villa-31-00000000000000ff'), {
    kind: 'home',
    key: 'villa-31',
    home: '00000000000000ff',
  });
  const account = '0f8e0c3a-1d2b-4c5d-8e9f-a0b1c2d3e4f5';
  assert.equal(cabinRoom(account), 'cabin-0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5');
  assert.deepEqual(dwellingOf(cabinRoom(account)), { kind: 'cabin', key: '0f8e0c3a1d2b4c5d8e9fa0b1c2d3e4f5' });
  for (const other of [
    'home-west-3',
    'home-west-0-0123456789abcdef',
    'home-villa-32-0123456789abcdef',
    'home-villa-01-0123456789abcdef',
    'home-west-3-0123456789ABCDEF',
    'home-west-3-0123',
    'cabin-1234',
    'node-overlook-social',
    'home-',
  ])
    assert.equal(dwellingOf(other), null, other);
});

test('a villa house inside is its own size, its door where the town shows it, a storey over it up a stair', () => {
  for (const [key, [wide, deep, storeys, backJetty, door], villa] of VILLAS) {
    assert.deepEqual(villa.space.floor, [0, 0, wide, deep], `${key}'s ground floor is its footprint`);
    assert.equal(villa.space.height, 2.7, `${key}'s ground storey is as high as it shows outside`);
    // Its own +x along its front is the right of one facing it outside: the room's west, coming in.
    assert.ok(Math.abs((villa.door[0] ?? 0) - (wide / 2 - door)) < 1e-9, `${key}'s door`);
    const { upper } = villa.space;
    if (storeys === 1) {
      assert.ok(!upper && villa.solids.length === 0 && !villa.well, `${key} has one storey`);
      continue;
    }
    assert.deepEqual(upper?.floor, [0, -0.5, wide, deep + (backJetty ? 0.5 : 0)], `${key}'s upper floor, jettied`);
    assert.deepEqual([upper?.level, upper?.height], [2.95, 2.5], `${key}'s upper storey over a floor 0.25 m thick`);
    const [wellWest, wellNorth, wellEast, wellSouth] = villa.well ?? [0, 0, 0, 0];
    // Its treads, each the stair's whole width under its well.
    const treads = villa.solids.filter(
      ([west, north, , south]) => west >= wellWest && north === wellNorth && south === wellSouth,
    );
    assert.equal(treads.length, villa.stair?.treads, `${key}: a block a tread`);
    let was = 0;
    for (const [west, north, east, south, top] of treads.sort((one, two) => one[0] - two[0])) {
      assert.ok(top > was && top - was <= 0.25, `${key}: each step a hand over the last, ${top} over ${was}`);
      assert.ok(
        west >= wellWest && east <= wellEast && north >= wellNorth && south <= wellSouth,
        `${key}: under its well`,
      );
      was = top;
    }
    assert.ok((upper?.level ?? 0) - was <= 0.25, `${key}: its stair's head a step under the upper floor`);
    assert.equal(wellSouth, deep, `${key}'s stair stands against its back wall`);
  }
});

test("each dwelling's way in and out is kept clear by its own floor's clear rects, and its middle stands open", () => {
  const dwellings: [string, Dwelling][] = [
    ['home', HOME],
    ['cabin', CABIN],
    ...VILLAS.map(([key, , villa]): [string, Dwelling] => [key, villa]),
  ];
  for (const [name, dwelling] of dwellings) {
    const [west, north, east, south] = dwelling.space.floor;
    for (const [rectWest, rectNorth, rectEast, rectSouth] of dwelling.space.clear)
      assert.ok(rectWest >= west && rectNorth >= north && rectEast <= east && rectSouth <= south, `${name} inside`);
    const [x, y] = dwelling.arrive;
    assert.ok(x > west && x < east && y > north && y < south, `${name}'s arrival on its floor`);
    const within = (
      [atX, atY]: readonly number[],
      [rectWest, rectNorth, rectEast, rectSouth]: readonly (number | undefined)[],
    ) =>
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
  // A house's stair is come at from before its foot: no piece stands across that way in, as none on its landing.
  for (const [key, , villa] of VILLAS) {
    if (!villa.well) continue;
    const [west, north] = villa.well;
    const cupboard = { id: 'aaaaaaaa', piece: 'cupboard', x: west / 2, y: north - 0.23, z: 0, turn: 0, size: 1 };
    assert.equal(placedRefusal(villa.space, cupboard), 'Keep the way clear.', `${key}: the way to its stair's foot`);
  }
});

test('what is built in a dwelling stands within the ways kept clear on each storey it reaches, so no piece goes through it', () => {
  for (const [name, dwelling] of [
    ['home', HOME],
    ['cabin', CABIN],
    ...VILLAS.map(([key, , villa]) => [key, villa] as const),
  ] as const) {
    const { height, clear, upper } = dwelling.space;
    const storeys = [{ foot: 0, head: height, clear }];
    if (upper) storeys.push({ foot: upper.level, head: upper.level + upper.height, clear: upper.clear });
    for (const [west, north, east, south, top, bottom = -1] of dwelling.solids)
      for (const { foot, head, clear: kept } of storeys)
        if (top > foot && bottom < head)
          assert.ok(
            kept.some(
              ([keptWest, keptNorth, keptEast, keptSouth]) =>
                west >= keptWest && north >= keptNorth && east <= keptEast && south <= keptSouth,
            ),
            `${name}: what stands at ${[west, north, east, south].join(', ')} from ${foot} m kept clear`,
          );
  }
});

test("the cabin's way in and out stand where its published mesh's markers do (content/ships/ships.json)", () => {
  // The markers are in the cabin's own frame (x toward the bow, y to port); the room's y runs to starboard.
  const [inside, exit] = [ships.cabin.inside, ships.cabin.exit];
  assert.deepEqual(CABIN.arrive.slice(0, 2), [inside[0], -(inside[1] ?? 0)], 'Cabin.Inside');
  assert.deepEqual(CABIN.door, [exit[0], -(exit[1] ?? 0)], 'Cabin.Exit');
});
