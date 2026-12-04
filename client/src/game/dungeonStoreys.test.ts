// A dungeon of two storeys as the page reads it: the ground and the ceiling under a body on its own storey, a flight's
// slope, a Void's fall, the rooms' names by storey, and the solids and slabs standing on their own floors; and a great
// space's open air stacked storeys deep, and its ledges.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { surfaceAt } from '../combat/shotMarks.ts';
import { Tracers } from '../combat/tracers.ts';
import { crosshairPoint } from '../player/crosshair.ts';
import { roomNameAt } from './footTrips.ts';
import {
  ceilingAt,
  courseOf,
  type DungeonLayout,
  feltAt,
  floorOf,
  groundAt,
  planeOf,
  seenBlocks,
  slopeAt,
  spansAt,
  storeyAt,
  storeyOf,
} from './dungeonLayout.ts';

/** Six columns by two rows on two storeys: room 0 at (0, 0) and (1, 1) on top, a flight east along row 0 from its
 *  landing (0, 0) down to room 1's (5, 0), room 1 filling row 1 below, and a Void at (0, 1) over it. */
const stair = { upper: 0, cells: [1, 2, 3, 4], top: 0, bottom: 5 };
const layout = {
  cell: 3.2,
  columns: 6,
  rows: 2,
  storeys: 2,
  storeyM: 8,
  floors: [0, -8],
  stairs: [stair],
  cells: [0, -3, -3, -3, -3, -2, -4, 0, -2, -2, -2, -2, -2, -3, -3, -3, -3, 1, 1, 1, 1, 1, 1, 1],
  ceilings: [4, 3.2, 3.2, 3.2, 3.2, 0, 4, 4, 0, 0, 0, 0, 0, 3.2, 3.2, 3.2, 3.2, 4, 4, 4, 4, 4, 4, 4],
  rooms: [{ name: 'the Ossuary' }, { name: 'the Crypt' }],
  boxes: [[16.5, 4, 17, 4.5, -8, -7]],
} as unknown as DungeonLayout;

test("a cell names its storey and its plane, and a storey's floor lies STOREY_M under the one over it", () => {
  assert.deepEqual([storeyOf(layout, 17), planeOf(layout, 17), floorOf(layout, 1)], [1, 5, -8]);
  assert.deepEqual(
    [storeyAt(layout, 1.5), storeyAt(layout, -3.9), storeyAt(layout, -4.1), storeyAt(layout, -20)],
    [0, 0, 1, 1],
  );
  const older = { ...layout, storeys: undefined, floors: undefined, storeyM: undefined } as unknown as DungeonLayout;
  assert.deepEqual([storeyAt(older, -9), floorOf(older, 0)], [0, 0], 'a module older than storeys stands one');
});

test("a flight's slope falls a storey along it, as the rules walk it", () => {
  assert.equal(slopeAt(layout, stair, 3.2, 1.6), 0);
  assert.equal(slopeAt(layout, stair, 16, 1.6), -8);
  assert.ok(Math.abs(slopeAt(layout, stair, 9.6, 1.6) + 4) < 1e-12);
  assert.ok(Math.abs((groundAt(layout, 9.6, 1.6, -3) ?? NaN) + 4) < 1e-12);
  assert.ok(
    Math.abs((ceilingAt(layout, 9.6, 1.6, -4) ?? NaN) + 0.8) < 1e-12,
    "the camera keeps under the flight's slope",
  );
});

test("the camera's line feels the treads and the slope's ceiling behind a body on a flight, never the storey under", () => {
  // Feet near the flight's foot (7 m down); a point of the line up the flight 1 m under the head's floor.
  const felt = feltAt(layout, () => -7);
  assert.equal(groundAt(layout, 6.4, 1.6, -7), null, 'from the feet the treads up the flight are out of a step');
  assert.ok(Math.abs((felt.ground(6.4, 1.6, -1) ?? NaN) + 2) < 1e-12, 'the tread under the line');
  assert.ok(Math.abs((felt.roof(9.6, 1.6, -1) ?? NaN) + 0.8) < 1e-12, "the slope's ceiling over it");
  assert.equal(feltAt(layout, () => 0).ground(4.8, 4.8, -3), 0, 'under the floor, the feet’s storey’s');
});

test('the ground under a body is its own storey’s, a Void falls through, and rock or the outside holds none', () => {
  assert.equal(groundAt(layout, 1.6, 1.6, 0), 0);
  assert.equal(groundAt(layout, 1.6, 4.8, 0), -8, 'the Void');
  assert.equal(groundAt(layout, 4.8, 4.8, 0), 0, 'room 0 over room 1');
  assert.equal(groundAt(layout, 4.8, 4.8, -8), -8, 'room 1 under room 0');
  assert.equal(groundAt(layout, 17.6, 1.6, 0), -8);
  assert.equal(groundAt(layout, -1, 1.6, 0), null);
  assert.equal(ceilingAt(layout, 4.8, 4.8, -8), -4);
  assert.equal(ceilingAt(layout, 1.6, 4.8, -8), 4, "the Void lifts the lower room's ceiling to its own");
  assert.equal(ceilingAt(layout, 4.8, 4.8, 0), 4);
  assert.equal(roomNameAt(layout, { x: 4.8, y: 4.8, z: -8 }), 'the Crypt');
  assert.equal(roomNameAt(layout, { x: 4.8, y: 4.8, z: 0 }), 'the Ossuary');
});

test('a solid stands on its own floor, and the slab between two storeys is a block', () => {
  assert.deepEqual(courseOf(layout), [{ minX: 16.5, minY: 4, maxX: 17, maxY: 4.5, top: -7, bottom: -8 }]);
  const slab = { minX: 3.2, minY: 3.2, maxX: 6.4, maxY: 6.4, top: 0, bottom: -4 };
  assert.ok(seenBlocks(layout).some((block) => JSON.stringify(block) === JSON.stringify(slab)));
  const lowerRock = seenBlocks(layout).filter((block) => block.bottom === -8);
  assert.ok(lowerRock.length > 0 && lowerRock.every((block) => block.top === 0 || block.top === -7));
});

test('aimed level up the flight from its foot, the crosshair lies on the slope, not on ground the feet cannot feel', () => {
  const felt = feltAt(layout, () => -8);
  const west = { targetX: 16.6, targetY: 1.6, targetZ: -6.4, yaw: -Math.PI / 2, pitch: 0, distance: 1 };
  const [x, y, z] = crosshairPoint(west, 1, [], [], felt.ground);
  // The slope stands 1.6 m over the floor 2.56 m up the flight from its foot at x 16.
  assert.ok(Math.abs(x - 13.44) < 0.01 && Math.abs(y - 1.6) < 1e-9 && Math.abs(z + 6.4) < 1e-9, `${x}, ${y}, ${z}`);
});

test("a gallery's balustrades stand in the page's course, from their own floor", () => {
  const railed = { ...layout, balustrades: [[0, 2.95, 3.2, 3.2, 0, 1]] } as unknown as DungeonLayout;
  const rail = { minX: 0, minY: 2.95, maxX: 3.2, maxY: 3.2, top: 1, bottom: 0 };
  assert.ok(courseOf(railed).some((block) => JSON.stringify(block) === JSON.stringify(rail)));
});

test('a lower room under rock is capped up to the floor of the storey over it; open air over it is not', () => {
  const caps = seenBlocks(layout).filter((block) => block.bottom === -4 && block.top === 0);
  const columns = caps.map((block) => `${Math.round(block.minX / 3.2)},${Math.round(block.minY / 3.2)}`).sort();
  assert.deepEqual(
    columns,
    ['1,1', '2,1', '3,1', '4,1', '5,0', '5,1'],
    'the slab under room 0, and rock over the rest',
  );
});

test("a shot down from the gallery falls on the hall's floor under the storey over it, never on that storey's", () => {
  const felt = feltAt(layout, () => 0);
  const tracers = new Tracers();
  // Through the open air at (0, 1) and on under room 0's floor at (1, 1), down to the hall's floor at -8.
  tracers.fired([{ ranged: 1, at: [1.6, 4.8, -5], velocity: [20, 0, -20] }], () => [1.6, 4.8, -5]);
  tracers.update(1, seenBlocks(layout), [], felt.line, [], false);
  const [struck] = tracers.struck;
  assert.equal(struck?.surface, 'ground');
  assert.ok(Math.abs((struck?.at[2] ?? 0) + 8) < 0.05 && (struck?.at[0] ?? 0) > 3.2, `${struck?.at}`);
});

test('a line stopped on the storey over the player is told as ground, felt from where it stopped', () => {
  const below = feltAt(layout, () => -8);
  assert.deepEqual(surfaceAt([4.8, 4.8, 0], [], [], below.line, false), { surface: 'ground' });
});

/** Three columns in a row on four storeys, as a great space stacks them: at (0, 0) a room on the bottom storey under
 *  open air on every storey over it, the top's 7.2 m high; at (1, 0) the same room under open air closed by rock; at
 *  (2, 0) open air over rock, then a room on storey 1 under open air on the top. One ledge hangs over the room. */
const ledge = [0.4, 0.4, 2.8, 2.8, -13, -12] as const;
const stacked = {
  cell: 3.2,
  columns: 3,
  rows: 1,
  storeys: 4,
  storeyM: 8,
  floors: [0, -8, -16, -24],
  cells: [-4, -4, -4, -4, -2, 1, -4, -4, -4, 0, 0, -2],
  ceilings: [7.2, 7.2, 7.2, 8, 0, 4, 8, 8, 8, 8, 8, 0],
  rooms: [{ name: 'the Drop' }, { name: 'the Ledge Hall' }],
  boxes: [],
  spaces: [{ kind: 1, block: 0, entry: 0, exit: 9, floor: 0, ledges: [ledge] }],
} as unknown as DungeonLayout;

test('open air over open air lifts the span under it on up through every storey of it, as the rules do', () => {
  assert.deepEqual(spansAt(stacked, 0, 0), [{ storey: 3, floor: -24, ceiling: 7.2, stair: null }]);
  assert.deepEqual(spansAt(stacked, 1, 0), [{ storey: 3, floor: -24, ceiling: -8, stair: null }], 'closed by rock');
  assert.deepEqual(spansAt(stacked, 2, 0), [{ storey: 1, floor: -8, ceiling: 7.2, stair: null }], 'over rock, none');
  assert.equal(ceilingAt(stacked, 1.6, 1.6, -24), 7.2, "from the space's floor the camera rises to its roof");
  assert.equal(groundAt(stacked, 1.6, 1.6, 5), -24, 'a fall from the top lands on its floor');
  const across = seenBlocks(stacked).filter((block) => block.minX === 0 && block.maxX === 3.2 && block.minY === 0);
  assert.ok(
    across.every((block) => block.top <= block.bottom),
    'no slab across the open air',
  );
});

test("a great space's ledges stand in the page's course, from their own bottoms, as the room's climbed blocks", () => {
  const [minX, minY, maxX, maxY, bottom, top] = ledge;
  assert.deepEqual(courseOf(stacked), [{ minX, minY, maxX, maxY, top, bottom }]);
  assert.ok(seenBlocks(stacked).some((block) => block.top === top && block.bottom === bottom));
});
