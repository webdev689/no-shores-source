import assert from 'node:assert/strict';
import { test } from 'node:test';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import { propModel } from '../../models/props.ts';
import type { PropTable } from '../../models/tables.ts';
import { HULL_DECKS, cellHeight } from '../../ships/deck.ts';
import { HULL_NAMES } from '../../ships/hulls.ts';
import { VERTEX_BYTES } from '../../ships/shipMesh.ts';
import { GLASS_SHELL } from '../../ships/lanternMesh.ts';
import { BODY_HEIGHT } from '../../player/crosshair.ts';
import { codedLamps, codedModule } from '../codedModules.ts';
import { DRAWN_MATERIALS, STRIDE } from '../eventPropsPack.ts';
import { CATALOGUE } from './catalogue.ts';
import { CABIN, HOME, HOME_KEYS, STAIR_M, dwellingIn } from './dwellings.ts';
import {
  HOME_SHELL,
  cabinModule,
  codeDwellings,
  forgedModule,
  forgedName,
  homeShell,
  shellProp,
  stairShell,
  villaShell,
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
  for (const name of [HOME_SHELL, ...CATALOGUE.filter((each) => each.forged).map((each) => forgedName(each.id))])
    assert.ok(codedModule(name), `${name} is made on the page`);
  const lamps = codedLamps([shellProp({ kind: 'home', key: 'west-1' })]);
  assert.equal(lamps.length, 1);
  assert.ok((lamps[0]?.at[2] ?? 0) > 2 && (lamps[0]?.at[2] ?? 0) < HOME.space.height, 'hung under the ceiling');
});

test('an Underbough house is drawn as its rooms stand: within its walls, its stair as it is climbed, nothing over its well, a lantern on each storey', () => {
  codeDwellings(TABLE);
  for (const key of [...HOME_KEYS].filter((each) => each.startsWith('villa-'))) {
    const dwelling = dwellingIn('home', key);
    const { floor, height, upper } = dwelling.space;
    const reach = upper?.floor ?? floor;
    const top = upper ? upper.level + upper.height : height;
    const boxes = villaShell(dwelling);
    const within = ({ low, high }: (typeof boxes)[number]) =>
      low[0] >= -0.31 && high[0] <= reach[2] + 0.31 && low[1] >= reach[1] - 0.31 && high[1] <= reach[3] + 0.31;
    assert.ok(
      boxes.every((box) => within(box) && box.low[2] >= -0.1 && box.high[2] <= top + 0.2),
      `${key} within`,
    );
    const door = boxes.find((box) => box.material === 'timber' && box.low[1] > 0 && box.high[2] === 2.1);
    assert.ok(door && door.low[0] < dwelling.door[0] && door.high[0] > dwelling.door[0], `${key}'s door`);
    const { stair, well } = dwelling;
    if (stair && well && upper) {
      const parts = stairShell(stair, height, upper.floor[3]);
      const ours = new Set(parts.map((part) => JSON.stringify(part)));
      assert.ok(
        parts.every((part) => boxes.some((each) => JSON.stringify(each) === JSON.stringify(part))),
        key,
      );
      const treads = dwelling.solids.filter(
        ([west, north, , south]) => west >= well[0] && north === well[1] && south === well[3],
      );
      for (const [west, north, east, south, top, bottom] of treads)
        assert.ok(
          parts.some(
            ({ low, high }) =>
              low[0] === west &&
              high[0] === east &&
              low[2] === bottom &&
              high[2] === top &&
              low[1] > north &&
              high[1] < south,
          ),
          `${key}'s tread at ${top} a board where it is climbed, between its strings`,
        );
      const within = parts.filter(
        ({ low, high }) => low[0] >= stair.west && low[1] > stair.north + 0.02 && high[1] < stair.south - 0.02,
      );
      assert.ok(
        within.every(({ low, high }) => high[2] - low[2] <= STAIR_M.tread + 1e-9),
        `${key}: open beneath its treads`,
      );
      assert.equal(parts.filter((part) => part.slope).length, 3, `${key}: two strings and a rail climbing with it`);
      assert.ok(
        boxes
          .filter((box) => !ours.has(JSON.stringify(box)))
          .every(
            ({ low, high }) =>
              high[2] <= height - 0.3 ||
              low[2] >= upper.level ||
              high[0] <= well[0] ||
              low[0] >= well[2] ||
              high[1] <= well[1] ||
              low[1] >= well[3],
          ),
        `${key}: nothing but its stair under its well's head`,
      );
    }
    const prop = shellProp({ kind: 'home', key });
    assert.equal(prop.module, `dwelling-${key}`);
    assert.ok(codedModule(prop.module), `${key} is made on the page`);
    const hung = codedLamps([prop]).map((lamp) => lamp.at);
    const lamps = hung.map((spot) => spot[2]);
    const storeys = upper
      ? [
          [0, height],
          [upper.level, top],
        ]
      : [[0, height]];
    assert.equal(lamps.length, storeys.length, `${key}: a lantern a storey`);
    const flames = boxes.filter((box) => box.material === 'glow').map((box) => (box.low[2] + box.high[2]) / 2);
    assert.deepEqual(flames, lamps, `${key}: each lantern drawn where it burns`);
    // Each lantern's lowest part, of the boxes round its flame, hangs clear over a head on its floor.
    const lowest = ([x, y, z]: readonly number[]) =>
      Math.min(
        ...boxes
          .filter((box) => Math.abs((box.low[0] + box.high[0]) / 2 - (x ?? 0)) < 0.2)
          .filter((box) => Math.abs((box.low[1] + box.high[1]) / 2 - (y ?? 0)) < 0.2)
          .filter((box) => box.low[2] > (z ?? 0) - 0.5 && box.high[2] < (z ?? 0) + 0.5)
          .map((box) => box.low[2]),
      );
    storeys.forEach(([foot = 0, head = 0], nth) => {
      assert.ok((lamps[nth] ?? 0) < head - 0.3, `${key}'s lantern ${nth} under its ceiling`);
      const over = lowest(hung[nth] ?? []) - foot;
      assert.ok(over >= BODY_HEIGHT - 1e-9, `${key}'s lantern ${nth} hangs ${over.toFixed(2)} m over its floor`);
    });
  }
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
