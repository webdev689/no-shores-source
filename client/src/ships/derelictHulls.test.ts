import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DERELICT_HULL_FIRST, derelictHull, derelictModel, derelictOf, measuredHull } from './derelictHulls.ts';

test("a derelict's seed draws its hull and look as the sea's rules do, and its number names its model", () => {
  // crates/room/src/sea_derelicts_tests.rs draws the same from the same seeds.
  const drawn = (seed: bigint) => {
    const { was, look } = derelictModel(seed.toString());
    return [was, look];
  };
  assert.deepEqual(drawn(0n), [0, 0]);
  assert.deepEqual(drawn(7n), [3, 1]);
  assert.deepEqual(drawn(0x123456789abcdef0n), [0, 0]);
  assert.deepEqual(drawn(2n ** 64n - 1n), [3, 1]);
  for (let seed = 0; seed < 8; seed++) {
    const model = derelictModel(String(seed));
    assert.deepEqual(derelictOf(derelictHull(model)), model, 'its number names its model again');
    assert.equal(measuredHull(derelictHull(model)), model.was, 'measured as the hull it was');
  }
  assert.equal(derelictOf(3), null, "a ship's hull is no derelict");
  assert.equal(derelictOf(DERELICT_HULL_FIRST + 8), null);
  assert.equal(measuredHull(2), 2);
});
