import assert from 'node:assert/strict';
import { test } from 'node:test';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import { propModel } from '../../models/props.ts';
import type { PropTable } from '../../models/tables.ts';
import { HULL_DECKS, cellHeight } from '../../ships/deck.ts';
import { HULL_NAMES } from '../../ships/hulls.ts';
import { VERTEX_BYTES } from '../../ships/shipMesh.ts';
import { GLASS_SHELL } from '../../ships/lanternMesh.ts';
import { codedLamps, codedModule } from '../codedModules.ts';
import { DRAWN_MATERIALS, STRIDE } from '../eventPropsPack.ts';
import { CATALOGUE } from './catalogue.ts';
import { CABIN, HOME } from './dwellings.ts';
import {
  CABIN_SHELL,
  HOME_SHELL,
  cabinModule,
  codeDwellings,
  forgedModule,
  forgedName,
  homeShell,
  shellProp,
} from './dwellingLooks.ts';

const TABLE = props as unknown as PropTable;

/** A module's points, read back from its vertices. */
function pointsOf(vertices: ArrayBuffer): [number, number, number][] {
  const view = new DataView(vertices);
  return Array.from(
    { length: vertices.byteLength / STRIDE },
    (_unused, corner) =>
      [0, 1, 2].map((axis) => view.getFloat32(corner * STRIDE + axis * 4, true)) as [number, number, number],
  );
}

test('each forged piece of the catalogue is drawn standing on its foot, within its own size, as its law measures it', () => {
  for (const piece of CATALOGUE.filter((each) => each.forged !== undefined)) {
    const measure = TABLE[piece.forged ?? 0];
    const model = measure && propModel(TABLE, piece.forged ?? 0);
    assert.ok(measure && model, `${piece.id} has its forged model`);
    const made = forgedModule(model, measure);
    made.size.forEach((side, axis) =>
      assert.ok(Math.abs(side - (piece.size[axis] ?? 0)) < 0.002, `${piece.id} ${axis}`),
    );
    const points = pointsOf(made.vertices);
    const [across, deep, high] = piece.size;
    assert.ok(
      points.every(
        ([x, y, z]) =>
          Math.abs(x) <= across / 2 + 0.02 && Math.abs(y) <= deep / 2 + 0.02 && z >= -0.02 && z <= high + 0.02,
      ),
      piece.id,
    );
    assert.ok(Math.min(...points.map((point) => point[2])) < 0.02, `${piece.id} stands on the floor`);
  }
});

test('a home is drawn within its walls, its door on its north wall at its way out, and lit by its own lantern', () => {
  const boxes = homeShell();
  const [, , east, south] = HOME.space.floor;
  assert.ok(
    boxes.every(
      (box) => box.low[0] >= -0.31 && box.high[0] <= east + 0.31 && box.low[1] >= -0.31 && box.high[1] <= south + 0.31,
    ),
  );
  const door = boxes.find((box) => box.material === 'timber' && box.low[1] > 0 && box.high[2] === 3);
  assert.ok(door && door.low[0] < HOME.door[0] && door.high[0] > HOME.door[0], 'the door straddles its way out');
  codeDwellings(TABLE);
  for (const name of [
    HOME_SHELL,
    CABIN_SHELL,
    ...CATALOGUE.filter((each) => each.forged).map((each) => forgedName(each.id)),
  ])
    assert.ok(codedModule(name), `${name} is made on the page`);
  const lamps = codedLamps([shellProp('home')]);
  assert.equal(lamps.length, 1);
  assert.ok((lamps[0]?.at[2] ?? 0) > 2 && (lamps[0]?.at[2] ?? 0) < HOME.space.height, 'hung under the ceiling');
});

test("the cabin's published mesh is drawn in the kit's materials, its windows' panes as glass", () => {
  const vertices = new ArrayBuffer(3 * VERTEX_BYTES);
  const view = new DataView(vertices);
  [
    [0, 0],
    [3, 0],
    [0, GLASS_SHELL],
  ].forEach(([part, shell], corner) => {
    view.setFloat32(corner * VERTEX_BYTES, corner, true);
    view.setUint8(corner * VERTEX_BYTES + 24, part ?? 0);
    view.setUint8(corner * VERTEX_BYTES + 25, shell ?? 0);
  });
  const mesh = {
    name: 'cabin',
    vertexCount: 3,
    vertices,
    indices: Uint32Array.from([0, 1, 2]),
    waterline: { lengthM: 10, beamM: 6.4, draughtM: 0 },
  };
  const made = cabinModule(mesh);
  const looks = [0, 1, 2].map((corner) => DRAWN_MATERIALS[new DataView(made.vertices).getUint8(corner * STRIDE + 16)]);
  assert.deepEqual(looks, ['timber', 'linen', 'glass']);
  assert.deepEqual(made.size, [10, 6.4, CABIN.space.height]);
});

test("every ship's cabin's doors are stood before on her deck, forward of her helm", () => {
  HULL_NAMES.forEach((name, index) => {
    const deck = HULL_DECKS[index];
    assert.ok(deck, name);
    const [x, y] = deck.cabin;
    assert.notEqual(cellHeight(deck, x, y), null, `${name}'s cabin's doors are stood before on her deck`);
    assert.ok(y < deck.helm[1] - 2, `${name}'s are forward of her helm`);
  });
});

test("the cabin's built furniture is drawn as forged pieces standing where it is built, kept clear of decorating", async () => {
  const { CABIN_FURNISHED, builtProps } = await import('./dwellingLooks.ts');
  const { footprintOf } = await import('./decorLaw.ts');
  const [west, north, east, south] = CABIN.space.floor;
  for (const placed of CABIN_FURNISHED) {
    assert.ok(
      CATALOGUE.some((piece) => piece.id === placed.piece && piece.forged !== undefined),
      placed.piece,
    );
    const [pieceWest, pieceNorth, pieceEast, pieceSouth] = footprintOf(placed);
    assert.ok(
      pieceWest > west - 0.06 && pieceEast < east + 0.06 && pieceNorth > north - 0.06 && pieceSouth < south + 0.06,
      `${placed.piece} on the floor`,
    );
    const [middleX, middleY] = [(pieceWest + pieceEast) / 2, (pieceNorth + pieceSouth) / 2];
    const kept = CABIN.space.clear.some(
      (rect) => middleX > rect[0] && middleX < rect[2] && middleY > rect[1] && middleY < rect[3],
    );
    assert.ok(kept, `${placed.piece} at ${placed.x}, ${placed.y} stands where the cabin is kept clear`);
  }
  assert.equal(builtProps('cabin').length, CABIN_FURNISHED.length);
  assert.deepEqual(builtProps('home'), []);
});
