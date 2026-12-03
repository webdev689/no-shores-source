import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meshBuilder } from '../models/model.ts';
import { COLOUR } from './dungeonMesh.ts';
import type { DungeonLayout } from './dungeonLayout.ts';
import { BORE, OFF_WALL_M, layHollow, rimOf } from './hollowMesh.ts';

const layout = {
  cell: 4,
  columns: 10,
  rows: 10,
  cells: Array.from({ length: 100 }, () => 0),
  cellLooks: Array.from({ length: 100 }, () => 0),
  pictures: [302, 303],
  looks: [{ style: 'mines', pictures: [302, 303] }],
  storeys: 1,
  storeyFloors: [0],
} as unknown as DungeonLayout;
// Its foe stood 0.45 m off a wall to its north, facing south into its room.
const hollow = { at: [18, 10.45, 0] as const, facing: Math.PI, open: true };

test('the bore opens on the wall face the room chose, ragged, the same each time', () => {
  const { face, out, rim } = rimOf(hollow);
  assert.ok(Math.abs(face[1] - (10.45 - OFF_WALL_M)) < 1e-9 && Math.abs(face[0] - 18) < 1e-9, 'on the wall');
  assert.ok(Math.abs(out[1] - 1) < 1e-9, 'its mouth turned into the room');
  assert.equal(rim.length, BORE.points);
  for (const point of rim) {
    assert.ok(Math.abs(point[1] - face[1]) < 1e-9, 'every rim point on the face');
    assert.ok(Math.abs(point[0] - 18) <= BORE.half * 1.1 && point[2] > 0, 'within the bore, over the floor');
  }
  assert.deepEqual(rimOf(hollow).rim, rim);
});

test('the bore is laid as a dark mouth proud of the face, its broken rim and its rubble', () => {
  const mesh = meshBuilder();
  layHollow(layout, hollow)(mesh);
  const model = mesh.model();
  const archives = new Set(model.parts.map((part) => part.archive));
  assert.ok(archives.has(COLOUR.soot), 'its dark mouth');
  assert.ok(archives.size >= 2, "and stone of the wall's own look");
  // The mouth's dark stands proud of the face, which would hide it laid behind.
  const dark = model.parts.find((part) => part.archive === COLOUR.soot);
  assert.ok(dark);
  for (let index = dark.start; index < dark.start + dark.count; index++) {
    const vertex = model.indices[index] ?? 0;
    assert.ok((model.positions[vertex * 3 + 1] ?? 0) > 10, 'proud of the wall face');
  }
});

test('the bore runs back into the dark: its walls stand out from the face, flaring, soot deep and rock at its lip', () => {
  const mesh = meshBuilder();
  layHollow(layout, hollow)(mesh);
  const model = mesh.model();
  const depthsOf = (archive: number) => {
    const part = model.parts.filter((each) => each.archive === archive);
    return part.flatMap((each) =>
      Array.from(
        { length: each.count },
        (unused, k) => model.positions[(model.indices[each.start + k] ?? 0) * 3 + 1] ?? 0,
      ),
    );
  };
  const face = 10.45 - OFF_WALL_M;
  // Its soot runs out from the mouth's dark toward the room: depth, not a flat patch.
  assert.ok(Math.max(...depthsOf(COLOUR.soot)) - face >= BORE.deep / 2 - 1e-9, 'the soot lines its throat');
  assert.ok(Math.max(...model.positions.filter((unused, k) => k % 3 === 1)) - face >= BORE.deep, 'its lip out');
});
