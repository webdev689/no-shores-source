import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startRoomDoor } from '../../../server/roomDoor.ts';
import { meshBuilder } from '../models/model.ts';
import { chamberMesh, DRAWN_BY_ANOTHER, drawsPiece } from './dungeonChambers.ts';
import { courseOf, type DungeonLayout, floorOf } from './dungeonLayout.ts';
import { CHAMBER_STANDS, type ChamberLayout, type ChamberPieceLaid, chamberOpenCells } from './dungeonChamberLaid.ts';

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
