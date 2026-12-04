import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { dressingOf } from './dungeonDressing.ts';
import { placedLandmarks } from './dungeonLandmarks.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import {
  askDungeon,
  askLayout,
  ceilingAt,
  courseOf,
  type DungeonLayout,
  floorOf,
  groundAt,
  readDungeon,
  seenBlocks,
  spansAt,
} from './dungeonLayout.ts';
import { burningOf } from './dungeonLight.ts';
import { dungeonMesh } from './dungeonMesh.ts';
import { FULL_PACKS, propPlansOf } from './dungeonPacks.test.ts';
import { storeyPlanes } from './dungeonStoreyPlanes.ts';

/** A room's cell and a corridor's in a row of three, rock past them. */
const small = {
  cell: 3.2,
  columns: 3,
  rows: 1,
  cells: [0, -1, -2],
  boxes: [[3.2, 0, 3.5, 0.7, 0, 3.2]],
} as unknown as DungeonLayout;

test('the camera and the shots stop on the rock beside the open cells too', () => {
  assert.deepEqual(courseOf(small), [{ minX: 3.2, minY: 0, maxX: 3.5, maxY: 0.7, top: 3.2, bottom: 0 }]);
  const seen = seenBlocks(small);
  // The box, the rock cell east of the corridor, and the cells round the two open ones past the grid's edge.
  const rock = seen.slice(1).map((block) => [block.minX, block.minY]);
  assert.ok(
    rock.some(([x, y]) => x === 6.4 && y === 0),
    'the rock cell beside the corridor',
  );
  assert.ok(
    rock.some(([x, y]) => x === -3.2 && y === 0),
    'past the grid to the west',
  );
  assert.ok(!rock.some(([x, y]) => x === 0 && y === 0), 'never an open cell');
  assert.ok(
    seen.slice(1).every((block) => block.top > 5.6 && block.bottom === 0),
    'from the floor to over every ceiling',
  );
});

test("a patrol's dungeon is read from the room module's own rules, the same each time", async (context) => {
  let bytes: Buffer;
  try {
    bytes = readFileSync('client/public/room.wasm');
  } catch {
    context.skip('room.wasm is not built: run `npm run wasm`');
    return;
  }
  const module = await WebAssembly.compile(new Uint8Array(bytes));
  const laid = askDungeon(module, 'saltgrass-downs', 'The Saltgrass Downs', 0);
  assert.equal(laid.name, 'Coldmouth Cloisters', 'named by its seed and style');
  assert.equal(laid.cells.length, (laid.storeys ?? 1) * laid.columns * laid.rows, 'storey by storey');
  assert.deepEqual(askDungeon(module, 'saltgrass-downs', 'The Saltgrass Downs', 0), laid);
  const furnished = laid.frames.length * 2 + laid.pillars.length;
  assert.ok(laid.boxes.length >= furnished, 'two jambs a frame, then the pillars, then the props’ solids');
  assert.equal(askDungeon(module, 'saltgrass-downs', 'The Saltgrass Downs', 0), laid, 'laid once, kept');
  const again = askDungeon(
    await WebAssembly.compile(new Uint8Array(bytes)),
    'saltgrass-downs',
    'The Saltgrass Downs',
    0,
  );
  assert.ok(again !== laid, 'laid again by another module, whose rules may lay it otherwise');
  assert.deepEqual(again, laid);
  assert.ok(laid.landmarks.length > 0, 'a landmark stands in it');
  for (const [piece, x, y, turns] of laid.landmarks) {
    assert.match(piece, /^(crypt|halls|cells|sanctum|caverns|mines)\.[a-z-]+$/);
    assert.ok(x >= 0 && y >= 0 && [0, 1, 2, 3].includes(turns), 'its corner on the grid, a whole quarter turn');
  }
  assert.ok(
    laid.glows.every((glow) => glow.length === 4 && Number.isInteger(glow[3])),
    'each glow x, y, z, kind',
  );
  assert.notEqual(askDungeon(module, 'saltgrass-downs', 'The Saltgrass Downs', 1), laid);
  // A sea island's: laid by a seed and a style where no patrol lays it, the same as a patrol's laid by them.
  const cove = askLayout(module, { seed: 4242, style: 'caverns', name: 'The Gull Cove' });
  // From an instance a page's main thread made asynchronously, as the sea's pictures name their dungeons.
  const made = await WebAssembly.instantiate(module, {});
  assert.deepEqual(askLayout(made, { seed: 4242, style: 'caverns', name: 'The Gull Cove' }), cove);
  assert.equal(cove.style, 'caverns');
  assert.equal(cove.name, "Aldous's Grotto", 'named by its seed and style, not its place');
  assert.equal(askLayout(module, { seed: 4242, style: 'caverns', name: 'The Gull Cove' }), cove, 'laid once, kept');
  assert.throws(
    () => askLayout(module, { seed: 4242, style: 'grotto' as never, name: 'The Gull Cove' }),
    /no dungeon is laid/,
  );
});

test('an older room module that answers no landmarks or glows is read as standing none', async (context) => {
  let bytes: Buffer;
  try {
    bytes = readFileSync('client/public/room.wasm');
  } catch {
    context.skip('room.wasm is not built: run `npm run wasm`');
    return;
  }
  const laid = askDungeon(
    await WebAssembly.compile(new Uint8Array(bytes)),
    'saltgrass-downs',
    'The Saltgrass Downs',
    0,
  );
  assert.ok(laid.landmarks.length > 0 && laid.glows.length > 0);
  const older: Record<string, unknown> = { ...laid };
  delete older.landmarks;
  delete older.glows;
  const read = readDungeon(JSON.stringify(older));
  assert.ok(read);
  assert.deepEqual([read.landmarks, read.glows], [[], []]);
  assert.deepEqual(placedLandmarks(read), []);
  const rings = (laid.collapses ?? []).filter((collapse) => collapse.kind === 6).length;
  const relics = laid.relics?.length ?? 0;
  assert.equal(burningOf(read).length, laid.torches.length + laid.fixtures.length + relics + rings);
  assert.ok(
    dungeonMesh(read, [56, 2], dressingOf(read, FULL_PACKS, 'temperate', propPlansOf(read)).lay).indices.length > 0,
  );
  assert.deepEqual(readDungeon(JSON.stringify(laid)), laid, 'a newer one is read whole');
  assert.equal(readDungeon('null'), null);
});

test("the ceiling over a point is its open cell's, and none over rock or off the grid", () => {
  const layout = { ...small, ceilings: [3.6, 3.2, 0] } as unknown as DungeonLayout;
  assert.deepEqual(
    [ceilingAt(layout, 1, 1), ceilingAt(layout, 4, 1), ceilingAt(layout, 7, 1), ceilingAt(layout, -1, 1)],
    [3.6, 3.2, null, null],
  );
});

test('an Elite Dungeon is laid by its place, named as it is, four or five blocks long', async (context) => {
  let bytes: Buffer;
  try {
    bytes = readFileSync('client/public/room.wasm');
  } catch {
    context.skip('room.wasm is not built: run `npm run wasm`');
    return;
  }
  const module = await WebAssembly.compile(new Uint8Array(bytes));
  const layout = askLayout(module, { place: 'krakens-grotto', name: 'Kraken’s Grotto' });
  assert.deepEqual([layout.name, layout.style], ['Kraken’s Grotto', 'caverns']);
  assert.ok(layout.columns * layout.rows >= 4 * 16 * 16);
  const patrol = askLayout(module, { patrol: 'saltgrass-downs', name: 'The Saltgrass Downs', number: 0 });
  assert.equal(patrol.name, askDungeon(module, 'saltgrass-downs', 'The Saltgrass Downs', 0).name);
});

test("a patrol's great space, laid by the room module: one span from its floor to its roof, its ground the rules'", async (context) => {
  let bytes: Buffer;
  try {
    bytes = readFileSync('client/public/room.wasm');
  } catch {
    context.skip('room.wasm is not built: run `npm run wasm`');
    return;
  }
  const module = await WebAssembly.compile(new Uint8Array(bytes));
  const ask = { patrol: 'saltgrass-downs', name: 'The Saltgrass Downs', number: 0 };
  const layout = askLayout(module, ask);
  const spaces = layout.spaces ?? [];
  assert.ok(spaces.length > 0 && (layout.storeys ?? 1) >= 3, 'a patrol dungeon of three storeys holds one');
  assert.equal(layout.fallZones?.length, spaces.length);
  const rules = startCombatRules(module);
  assert.ok(rules.setDungeon(ask));
  const ledges = spaces.flatMap((space) => space.ledges);
  const breakables = (layout.breakables ?? []).map(([, box]) => box);
  // What stands in a space stands on its floor, and its top is the rules' ground there.
  const sights = spaces.flatMap(({ sights }) => [
    ...(sights?.piers ?? []).flatMap((pier) => [pier.shaft, pier.foot]),
    ...(sights?.colossus?.parts ?? []).map((part) => part.box),
    ...(sights?.braziers ?? []),
  ]);
  const clear = (x: number, y: number) =>
    [...ledges, ...breakables, ...sights].every(
      ([minX, minY, maxX, maxY]) => x < minX || x > maxX || y < minY || y > maxY,
    );
  spaces.forEach((space, index) => {
    const [west = 0, north = 0, east = 0, south = 0] = layout.fallZones?.[index] ?? [];
    const bottom = layout.rooms[space.floor]?.storey ?? 0;
    const plane = layout.columns * layout.rows;
    for (let y = north + layout.cell / 2; y < south; y += layout.cell)
      for (let x = west + layout.cell / 2; x < east; x += layout.cell) {
        const [column, row] = [Math.floor(x / layout.cell), Math.floor(y / layout.cell)];
        const roof = floorOf(layout, 0) + (layout.ceilings[row * layout.columns + column] ?? 0);
        const spans = spansAt(layout, column, row);
        assert.deepEqual(
          spans.map((span) => [span.storey, span.floor, span.ceiling]),
          [[bottom, floorOf(layout, bottom), roof]],
          `${x}, ${y}`,
        );
        assert.equal(layout.cells[bottom * plane + row * layout.columns + column], space.floor);
        if (clear(x, y))
          assert.equal(groundAt(layout, x, y, roof), rules.groundAt(x, y), `the rules' ground at ${x}, ${y}`);
      }
  });
  const course = courseOf(layout);
  for (const [minX, minY, maxX, maxY, bottom, top] of ledges)
    assert.ok(
      course.some((block) => JSON.stringify(block) === JSON.stringify({ minX, minY, maxX, maxY, top, bottom })),
    );
  const planes = storeyPlanes(layout);
  const laid = planes.flatMap((plane) =>
    (plane.layout.spaces ?? []).flatMap((space) =>
      space.ledges.map(([minX, minY, maxX, maxY, bottom, top]) => [
        minX,
        minY,
        maxX,
        maxY,
        bottom + plane.floor,
        top + plane.floor,
      ]),
    ),
  );
  assert.deepEqual(
    laid.map((ledge) => ledge.map((value) => Math.round(value * 1e6))).sort(),
    ledges.map((ledge) => ledge.map((value) => Math.round(value * 1e6))).sort(),
    'each ledge in one storey, from its floor',
  );
  for (const plane of planes)
    for (const space of plane.layout.spaces ?? [])
      for (const ledge of space.ledges)
        assert.ok(ledge[4] >= -1e-9 && ledge[4] < (layout.storeyM ?? 8), 'over its floor');
});
