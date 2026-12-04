import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import { meshBuilder } from '../models/model.ts';
import { chamberMesh, DRAWN_BY_ANOTHER, drawsPiece } from './dungeonChambers.ts';
import { railing } from './dungeonChamberPit.ts';
import { courseOf, type DungeonLayout, floorOf } from './dungeonLayout.ts';
import { CHAMBER_STANDS, type ChamberLayout, type ChamberPieceLaid, chamberOpenCells } from './dungeonChamberLaid.ts';
import { IRON } from './dungeonMesh.ts';
import { shownOf } from './dungeonSpectacle.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
const door = startRoomDoor(compiled);

/** 120 forged dungeons, each style in turn, as the room-wasm door lays them, and those laid with a chamber. */
const STYLES = ['crypt', 'halls', 'cells', 'sanctum', 'caverns', 'mines'] as const;
const LAYOUTS: readonly DungeonLayout[] = Array.from({ length: 120 }, (_unused, nth) => {
  const ask = { seed: Math.imul(nth + 1, 2_654_435_761) >>> 0, style: STYLES[nth % STYLES.length], name: 'Test' };
  return JSON.parse(door.layout(JSON.stringify(ask))) as DungeonLayout;
});
const CHAMBERED = LAYOUTS.flatMap((layout) => (layout.chamber ? [{ layout, chamber: layout.chamber }] : []));

/** The kind each style builds. */
const KINDS: Record<string, ChamberLayout['kind']> = {
  crypt: 'chapel',
  halls: 'chapel',
  sanctum: 'chapel',
  barrow: 'chapel',
  cells: 'gaol',
  caverns: 'ship',
  mines: 'pit',
  chalk: 'pit',
};

/** Every point of a chamber drawn with `pieces` alone and `water` over its floor. */
function drawn(
  layout: DungeonLayout,
  chamber: ChamberLayout,
  pieces: readonly ChamberPieceLaid[],
  water = 0,
): [number, number, number][] {
  const mesh = meshBuilder();
  chamberMesh(mesh, { ...layout, chamber: { ...chamber, pieces, water } }, [67, 0]);
  const { positions } = mesh.model();
  return Array.from({ length: positions.length / 3 }, (_unused, nth) => [
    positions[nth * 3] ?? 0,
    positions[nth * 3 + 1] ?? 0,
    positions[nth * 3 + 2] ?? 0,
  ]);
}

/** A chamber's room's floor and its plan (west, north, east, south). */
function roomOf(layout: DungeonLayout, chamber: ChamberLayout) {
  const room = layout.rooms[chamber.room];
  assert.ok(room, 'its room');
  const [west, north] = [room.x * layout.cell, room.y * layout.cell];
  const plan = [west, north, west + room.width * layout.cell, north + room.depth * layout.cell] as const;
  return { room, floor: floorOf(layout, room.storey ?? 0), plan };
}

test("nearly every dungeon lays a chamber of its block's style's kind, and every kind is laid", () => {
  assert.ok(CHAMBERED.length >= 115, `${CHAMBERED.length} of ${LAYOUTS.length}`);
  for (const { layout, chamber } of CHAMBERED) {
    const { room } = roomOf(layout, chamber);
    assert.equal(chamber.kind, KINDS[layout.looks[room.look]?.style ?? '']);
  }
  const kinds = new Set(CHAMBERED.map(({ chamber }) => chamber.kind));
  assert.deepEqual([...kinds].sort(), ['chapel', 'gaol', 'pit', 'ship']);
});

test('each piece is drawn by a function of its own about its box in its room, or by the piece that names it', () => {
  let pieces = 0;
  for (const { layout, chamber } of CHAMBERED) {
    const { room, floor, plan } = roomOf(layout, chamber);
    const kinds = new Set(chamber.pieces.map((piece) => piece.kind));
    for (const piece of chamber.pieces) {
      if (DRAWN_BY_ANOTHER.has(piece.kind)) {
        assert.ok(kinds.has(piece.kind === 'leg' ? 'headframe' : 'hull'), `${piece.kind}'s drawer`);
        continue;
      }
      assert.ok(drawsPiece(piece.kind), `${piece.kind} has a function`);
      const points = drawn(layout, chamber, [piece]);
      assert.ok(points.length > 0, `${piece.kind} drawn`);
      const [minX, minY, maxX, maxY] = piece.box;
      const about = points.filter(([x, y]) => x >= minX - 0.5 && x <= maxX + 0.5 && y >= minY - 0.5 && y <= maxY + 0.5);
      assert.ok(about.length * 2 >= points.length, `${piece.kind} about its box`);
      const inRoom = ([x, y, z]: [number, number, number]) =>
        x >= plan[0] - 0.3 &&
        x <= plan[2] + 0.3 &&
        y >= plan[1] - 0.3 &&
        y <= plan[3] + 0.3 &&
        z >= floor - 13.5 &&
        z <= floor + room.height + 1;
      assert.ok(points.every(inRoom), `${piece.kind} in its room`);
      pieces += 1;
    }
  }
  assert.ok(pieces > 1000, `${pieces} pieces drawn`);
});

test("a flooded chamber's still water lies over its whole floor, a dry one's nowhere", () => {
  for (const { layout, chamber } of CHAMBERED) {
    const { floor, plan } = roomOf(layout, chamber);
    const points = drawn(layout, chamber, [], chamber.water);
    assert.equal(chamber.water > 0, chamber.kind === 'chapel' || chamber.kind === 'gaol');
    if (chamber.water === 0) {
      assert.equal(points.length, 0);
      continue;
    }
    const cells = layout.cells.filter((room) => room === chamber.room).length;
    assert.equal(points.length, cells * 4, 'a face over each cell');
    const near = 1e-4; // the mesh holds 32-bit floats
    assert.ok(points.every(([, , z]) => Math.abs(z - floor - chamber.water) < near));
    assert.ok(
      points.every(([x, y]) => x > plan[0] - near && x < plan[2] + near && y > plan[1] - near && y < plan[3] + near),
    );
  }
});

test("a chapel's dais is blocks a body climbs and a great pit's hollow opens its floor's cells", () => {
  let climbed = 0;
  for (const { layout, chamber } of CHAMBERED) {
    const course = courseOf(layout);
    for (const piece of chamber.pieces.filter((each) => each.stands === CHAMBER_STANDS.climbed)) {
      const [minX, minY, maxX, maxY, bottom, top] = piece.box;
      const block = { minX, minY, maxX, maxY, top, bottom };
      assert.ok(
        course.some((each) => Object.entries(block).every(([key, value]) => each[key as keyof typeof block] === value)),
        'a block of its course',
      );
      climbed += 1;
    }
    const open = chamberOpenCells(layout);
    const { room } = roomOf(layout, chamber);
    const want = chamber.kind !== 'pit' ? 0 : room.width >= 7 ? 9 : 4;
    assert.equal(open.length, want, `${chamber.kind}'s open cells`);
    assert.ok(open.every((cell) => layout.cells[cell] === chamber.room));
  }
  assert.ok(climbed > 20, `${climbed} steps`);
});

test("a chapel's hole in the vault is drawn at the vault, and no triangle of it reaches the floor", () => {
  let holes = 0;
  for (const { layout, chamber } of CHAMBERED) {
    const shaft = chamber.pieces.find((piece) => piece.kind === 'shaft');
    if (!shaft) continue;
    const mesh = meshBuilder();
    chamberMesh(mesh, { ...layout, chamber: { ...chamber, pieces: [shaft], water: 0 } }, [67, 0]);
    const { positions, indices } = mesh.model();
    const heights = Array.from(indices, (index) => {
      assert.ok(index < positions.length / 3, 'a corner it laid');
      return positions[index * 3 + 2]!;
    });
    for (let nth = 0; nth < heights.length; nth += 3) {
      const corners = heights.slice(nth, nth + 3);
      assert.ok(
        Math.max(...corners) - Math.min(...corners) < 0.5,
        `a triangle from ${Math.min(...corners)} to the vault`,
      );
    }
    // Its daylight falls through it as a shaft of light, from the vault to the dais, within the hole.
    const [west, north, east, south, foot, top] = shaft.box;
    const beam = shownOf(layout).find(
      (shown) =>
        shown.kind === 'beam' &&
        Math.hypot(shown.at[0] - (west + east) / 2, shown.at[1] - (north + south) / 2) < 1e-9 &&
        shown.top === top &&
        shown.foot === foot,
    );
    assert.ok(beam?.kind === 'beam' && beam.radius <= 0.85, 'a shaft of daylight down from it');
    holes += 1;
  }
  assert.ok(holes > 5, `${holes} chapels`);
});

test("the sunken ship's walls stand upright on their solids, each up to its top, and open the whole breach", () => {
  const near = 1e-3;
  const within = ([x, y, z]: [number, number, number], [minX, minY, maxX, maxY, bottom, top]: readonly number[]) =>
    x > minX! - near &&
    x < maxX! + near &&
    y > minY! - near &&
    y < maxY! + near &&
    z > bottom! - near &&
    z < top! + near;
  let ships = 0;
  for (const { layout, chamber } of CHAMBERED.filter((each) => each.chamber.kind === 'ship')) {
    const { floor } = roomOf(layout, chamber);
    const [hull, breach] = ['hull', 'breach'].map((kind) => chamber.pieces.find((piece) => piece.kind === kind));
    assert.ok(hull && breach, 'its hull and its breach');
    const walls = chamber.pieces.filter((piece) => ['side', 'bow', 'stern'].includes(piece.kind));
    const points = drawn(layout, chamber, [hull, ...walls]);
    // Over the earth heaped at its stern, every point of it lies on one of its walls' solids.
    const over = points.filter(([, , z]) => z > floor + 0.6);
    assert.ok(over.length > 0);
    assert.ok(
      over.every((point) => walls.some((wall) => within(point, wall.box))),
      'upright on its solids',
    );
    for (const wall of walls) {
      const onIt = points.filter((point) => within(point, wall.box));
      assert.ok(Math.abs(Math.max(...onIt.map(([, , z]) => z)) - wall.box[5]) < near, `its ${wall.kind} up to its top`);
    }
    const [minX, minY, maxX, maxY, bottom, top] = breach.box;
    const gap = [minX + 0.01, minY + 0.01, maxX - 0.01, maxY - 0.01, bottom + 0.01, top - 0.01];
    assert.ok(
      points.every((point) => !within(point, gap)),
      'nothing in its breach from its foot to its head',
    );
    ships += 1;
  }
  assert.ok(ships > 5, `${ships} ships`);
});

test("the great pit's railing has rails no more than 1.2 m apart from its foot to its head, however high", () => {
  const timber = [67, 0] as const;
  const pictures = { stone: timber, trim: timber, floor: timber, timber, iron: IRON, water: timber, cc0: null };
  for (const tall of [1, 6.4]) {
    const mesh = meshBuilder();
    railing(mesh, { kind: 'pit', box: [0, 0, 9.6, 9.6, 0, tall], facing: 0, stands: CHAMBER_STANDS.solid }, pictures);
    const { positions } = mesh.model();
    // Its posts' corners stand at its foot and its head alone; each rail's 4.5 cm over and under its middle.
    const heights = new Set<number>();
    for (let nth = 2; nth < positions.length; nth += 3) heights.add(Math.round((positions[nth] ?? 0) * 1000) / 1000);
    assert.deepEqual([Math.min(...heights), Math.max(...heights)], [0, tall], 'posts from its foot to its head');
    const edges = [...heights].filter((height) => height > 0 && height < tall).sort((one, other) => one - other);
    const rails = edges.flatMap((height, nth) => (nth % 2 === 0 ? [(height + (edges[nth + 1] ?? height)) / 2] : []));
    assert.ok(rails.length >= 2, `${tall} m: its rails`);
    const levels = [0, ...rails, tall];
    for (let nth = 1; nth < levels.length; nth++)
      assert.ok(levels[nth]! - levels[nth - 1]! <= 1.2 + 1e-6, `${tall} m: rails at ${rails.join(', ')}`);
  }
});
