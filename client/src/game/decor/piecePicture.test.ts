import assert from 'node:assert/strict';
import { test } from 'node:test';
import props from '../../../../content/forged/props.json' with { type: 'json' };
import { CLOTH_COLOURS } from '../../city/pictures.ts';
import type { PropTable } from '../../models/tables.ts';
import { PROPS_SHADER } from '../eventPropsShader.ts';
import { DRAWN_MATERIALS, type Material } from '../eventPropsPack.ts';
import { CATALOGUE, UNIQUE } from './catalogue.ts';
import { codeDwellings } from './dwellingLooks.ts';
import { TONES, pieceModel, piecePicture, piecePixels } from './piecePicture.ts';
import { uniqueModel } from './uniqueLooks.ts';

codeDwellings(props as unknown as PropTable);

const SIDE = 48;

/** How many of a picture's pixels are drawn, and how far across and down its drawn part reaches. */
function drawn(pixels: Uint8ClampedArray, side: number): { count: number; across: number; down: number } {
  let [count, west, east, north, south] = [0, side, -1, side, -1];
  for (let pixel = 0; pixel < side * side; pixel++) {
    if ((pixels[pixel * 4 + 3] ?? 0) === 0) continue;
    count++;
    const [column, row] = [pixel % side, Math.floor(pixel / side)];
    [west, east, north, south] = [
      Math.min(west, column),
      Math.max(east, column),
      Math.min(north, row),
      Math.max(south, row),
    ];
  }
  return { count, across: east - west + 1, down: south - north + 1 };
}

test('every unique piece and every forged piece is pictured from its own model, fitted to its tile and not blank', () => {
  const pieces = [...UNIQUE, ...CATALOGUE.filter((piece) => piece.forged !== undefined)];
  assert.ok(pieces.length > 40);
  for (const piece of pieces) {
    const model = pieceModel(piece.id);
    assert.ok(model, `${piece.id} has its model`);
    if (piece.source !== undefined)
      assert.deepEqual(model.indices, uniqueModel(piece.id)?.indices, `${piece.id} is its own unique model`);
    else assert.ok(model.indices.length > 0, `${piece.id}'s forged model has triangles`);
    const { count, across, down } = drawn(piecePixels(model, SIDE, SIDE), SIDE);
    assert.ok(count > SIDE * SIDE * 0.04, `${piece.id} is drawn (${count} pixels)`);
    // Fitted: its longer side spans the tile less its margins.
    assert.ok(Math.max(across, down) >= SIDE * 0.84, `${piece.id} fills its tile (${across} by ${down})`);
  }
});

test("a piece's picture is drawn in its materials' colours, not one flat ink", () => {
  const model = pieceModel('dawn-lantern');
  assert.ok(model);
  const pixels = piecePixels(model, SIDE, SIDE);
  const colours = new Set<string>();
  for (let pixel = 0; pixel < SIDE * SIDE; pixel++)
    if ((pixels[pixel * 4 + 3] ?? 0) === 255) colours.add(pixels.subarray(pixel * 4, pixel * 4 + 3).join());
  assert.ok(colours.size > 4, `${colours.size} colours`);
});

test('a kit-module piece has no picture until its meshes come, and never letters in its place', () => {
  const piece = CATALOGUE.find((each) => each.module !== undefined);
  assert.ok(piece);
  const fetched = globalThis.fetch;
  globalThis.fetch = () => new Promise(() => undefined);
  try {
    assert.equal(pieceModel(piece.id), null);
    assert.equal(piecePicture(piece.id), null);
  } finally {
    globalThis.fetch = fetched;
  }
});

test("each material's colour is the middle of what the props' shader mixes it between", () => {
  const body = PROPS_SHADER.slice(PROPS_SHADER.indexOf('fn material_colour'));
  const cases = body.slice(0, body.indexOf('\n}\n'));
  const numbers = (text: string) => text.split(',').map(Number);
  let pinned = 0;
  DRAWN_MATERIALS.forEach((material: Material, number) => {
    const start = cases.indexOf(`case ${number}u: {`);
    if (start < 0 || material === 'glass') return;
    if (material in CLOTH_COLOURS) {
      const dye = CLOTH_COLOURS[material as keyof typeof CLOTH_COLOURS];
      TONES[material].forEach((part, axis) => assert.ok(Math.abs(part - (dye[axis] ?? 0) * 0.91) < 1e-9, material));
      return;
    }
    const next = cases.indexOf('case ', start + 5);
    const [low, high] = [...cases.slice(start, next < 0 ? undefined : next).matchAll(/vec3f\(([^)]+)\)/g)].map(
      (found) => numbers(found[1] ?? ''),
    );
    assert.ok(low && high, material);
    TONES[material].forEach((part, axis) =>
      assert.ok(Math.abs(part - ((low[axis] ?? 0) + (high[axis] ?? 0)) / 2) < 1e-6, `${material} ${axis}`),
    );
    pinned++;
  });
  assert.ok(pinned >= 18, `${pinned} pinned`);
});
