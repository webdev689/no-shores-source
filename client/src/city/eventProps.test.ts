import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chestProps, foundChestProps, MOTION, PROP_MODULES, propLamps, propPoint } from './eventProps.ts';
import { moduleNumber, moduleSocket } from './modules.ts';

test('every event prop is a module the manifest names', () => {
  for (const name of PROP_MODULES) assert.ok(moduleNumber(name) >= 0, name);
});

test("a chest's lid stands at its hinge, shut until opened and then swung open", () => {
  const shut = chestProps({ id: 1, at: [5, 6, 7], tier: 1, opened: null });
  assert.deepEqual(
    shut.map((prop) => prop.module),
    ['chest', 'chest-lid'],
  );
  const [body, lid] = shut;
  assert.ok(body && lid);
  assert.deepEqual(lid.at, propPoint(body, moduleSocket(moduleNumber('chest'), 'hinge')));
  assert.ok(lid.at[2] > 7.35 && lid.at[1] < 6, "the hinge is at the top of the chest's back");
  assert.equal(lid.lid, 0);
  const open = chestProps({ id: 1, at: [5, 6, 7], tier: 4, opened: 5 });
  assert.deepEqual(
    open.map((prop) => [prop.module, prop.lid]),
    [
      ['chest-heroic', 0],
      ['chest-heroic-lid', MOTION.lidOpenRad],
    ],
  );
});

test("a patrol's chest looks the way its place faces, its hinge behind it", () => {
  for (const facing of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const [body, lid] = foundChestProps({ at: [10, 20, 0], facing, opened: null });
    assert.ok(body && lid);
    const front = propPoint(body, [0, 1, 0]);
    assert.ok(Math.abs(front[0] - 10 - Math.sin(facing)) < 1e-9, `east at ${facing}`);
    assert.ok(Math.abs(front[1] - 20 + Math.cos(facing)) < 1e-9, `south at ${facing}`);
    const back = [lid.at[0] - 10, lid.at[1] - 20];
    assert.ok(back[0] * Math.sin(facing) - (back[1] ?? 0) * Math.cos(facing) < 0, 'its hinge behind it');
  }
});

test('a chest lights a lamp only once open', () => {
  assert.equal(propLamps(chestProps({ id: 1, at: [0, 0, 0], tier: 1, opened: null })).length, 0);
  assert.equal(propLamps(chestProps({ id: 1, at: [0, 0, 0], tier: 1, opened: 1 })).length, 1);
});
