import assert from 'node:assert/strict';
import { test } from 'node:test';
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };
import { FLOAT_LOOKS, floatModules, floatName } from '../../city/floatModule.ts';
import { actView } from './fishAct.ts';
import { FLOAT, castOf, figureTip, fishOnWater, floatOf, linePoints, sagOf, screenTip } from './fishWorld.ts';

const act = (phase: number, set: Record<number, number> = {}) => {
  const numbers = new Float64Array(47);
  numbers[0] = phase;
  for (const [index, value] of Object.entries(set)) numbers[Number(index)] = value;
  return actView(numbers);
};
const near = (got: readonly number[], want: readonly number[]) =>
  got.every((value, index) => Math.abs(value - (want[index] ?? 0)) < 1e-9);

test('a cast lands along its bearing on the water, and a fish runs right of it by its degrees', () => {
  const cast = castOf([10, 20, 3], 90, 8, 0);
  assert.ok(near(cast.at, [18, 20, 0]), `${cast.at}`);
  assert.ok(near(fishOnWater(cast, 0, 5), [15, 20, 0]));
  assert.ok(near(fishOnWater(cast, 90, 5), [10, 25, 0]), 'east-facing, its right is south');
  assert.ok(near(figureTip([0, 0, 0], 0), [0, -1.35, 2.35]), 'facing north the tip is ahead and up');
});

test('the float hangs, flies, bobs and dips, sinks at the bite and runs with the fish', () => {
  const tip = [0, 0, 2] as const;
  const cast = castOf([0, 0, 1], 0, 10, 0);
  assert.deepEqual(floatOf(act(0), tip, cast, 0), { at: [0, 0, 2 - FLOAT.hang], sunk: 0, hangs: true });
  const midway = floatOf(act(1, { 2: 0.3 }), tip, cast, 0);
  assert.ok(midway && midway.at[2] > 2, 'it arcs over its throw');
  const waiting = floatOf(act(2), tip, cast, 0);
  const nibbled = floatOf(act(2, { 16: 1 }), tip, cast, 0);
  assert.ok(waiting && nibbled && nibbled.at[2] < waiting.at[2] && nibbled.sunk > waiting.sunk, 'a nibble dips it');
  assert.equal(floatOf(act(3), tip, cast, 0)?.sunk, 0.75);
  const fighting = floatOf(act(4, { 23: 1, 24: 20, 33: 6 }), tip, cast, 0);
  assert.ok(fighting && near(fighting.at, fishOnWater(cast, 20, 6)) && fighting.sunk === 1);
  assert.equal(floatOf(act(5), tip, cast, 0), null);
});

test('a slack line sags while the float waits and runs taut once the fish pulls', () => {
  assert.ok(sagOf(act(2), 10) > 0.5);
  assert.equal(sagOf(act(4), 10), 0);
  const points = linePoints([0, 0, 2], [10, 0, 0], 1);
  assert.deepEqual(points[0], [0, 0, 2]);
  assert.deepEqual(points.at(-1), [10, 0, 0]);
  assert.equal(points[6]?.[2], 0, 'its middle hangs a metre under the straight line, at 1 m');
});

test("the float's model rides its waterline, its body white under crimson with a quill, and each skin's its own", () => {
  const floats = floatModules();
  const [plain] = floats;
  assert.deepEqual(
    plain?.groups.map((group) => group.material),
    ['bone', 'crimson', 'timber'],
  );
  assert.equal(floats.length, angler.skins.length + 1, 'the plain float and one each skin');
  floats.forEach((float, skin) => {
    assert.equal(float.name, floatName(skin));
    for (const mesh of float.meshes) assert.ok(mesh.triangles.length > 0 && mesh.positions.length % 9 === 0);
    const heights = float.meshes.flatMap((mesh) =>
      Array.from(mesh.positions).filter((unused, index) => index % 3 === 2),
    );
    assert.ok(Math.min(...heights) < 0 && Math.max(...heights) > 0.2);
  });
  for (const skin of angler.skins) assert.ok(FLOAT_LOOKS[skin.id], `${skin.id}'s float`);
  assert.equal(new Set(floats.map((float) => float.groups.map((group) => group.material).join())).size, floats.length);
});

test("a first-person rod's tip is laid out from the eye along the view's ray through its point on the screen", () => {
  const shot = { eye: [10, 20, 3] as const, yaw: 0, pitch: 0, fov: Math.PI / 2, near: 0.1, far: 100 };
  const middle = screenTip(shot, 1.6, [160, 100]);
  assert.deepEqual(
    middle.map((value) => Math.round(value * 1000) / 1000),
    [10, 19.45, 3],
    'straight ahead, north',
  );
  const [x, y, z] = screenTip(shot, 1.6, [320, 0]);
  assert.ok(x > 10 && z > 3 && y < 20, 'the top right corner is right, up and ahead');
  assert.ok(Math.abs(Math.hypot(x - 10, y - 20, z - 3) - 0.55) < 1e-9, 'a muzzle out from the eye');
});
