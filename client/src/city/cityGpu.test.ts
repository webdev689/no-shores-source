import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODEL_INSTANCE_LAYOUT, nearInstances, originInstance } from './cityGpu.ts';
import { FOOTED } from './tiers.ts';

test('the instance every view draws its placed solids with holds every attribute the models pipeline reads', () => {
  const ends = MODEL_INSTANCE_LAYOUT.attributes.map((attribute) => {
    const floats = Number(/x(\d)$/.exec(attribute.format)?.[1] ?? 1);
    return attribute.offset + 4 * floats;
  });
  assert.equal(originInstance().byteLength, MODEL_INSTANCE_LAYOUT.arrayStride);
  assert.ok(Math.max(...ends) <= MODEL_INSTANCE_LAYOUT.arrayStride);
});

test("the near cells' instances run model by model, a building marked so, and left out for the far square", () => {
  const near = new Map([
    [
      3,
      [
        { model: 1, at: [1, 2, 3, 0], cut: 0, scale: 1, footed: true },
        { model: 0, at: [4, 5, 6, 0], cut: 0, scale: 1 },
      ],
    ],
    [7, [{ model: 1, at: [7, 8, 9, 0], cut: 0, scale: 1, footed: true }]],
  ]);
  const all = nearInstances(near, [3, 7]);
  assert.deepEqual(all.draws, [
    [1, 0, 2],
    [0, 2, 1],
  ]);
  const words = new Uint32Array(all.bytes);
  assert.equal(words[5], 1 | FOOTED, 'a building is drawn whole and marked');
  assert.equal(words[2 * 8 + 5], 1, 'a prop is drawn whole');
  const props = nearInstances(near, [3, 7], false);
  assert.deepEqual(props.draws, [[0, 0, 1]], 'the far square casts the props alone');
});
