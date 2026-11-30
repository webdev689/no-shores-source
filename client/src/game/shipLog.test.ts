import assert from 'node:assert/strict';
import { test } from 'node:test';
import { knotsOf, ShipLog } from './shipLog.ts';
import { SHIP_SPEED } from '../overworld/voyage.ts';

test("a Sloop's whole way on a voyage reads 23 knots, and a ship at rest none", () => {
  assert.equal(knotsOf(new ShipLog().given(SHIP_SPEED)), 23);
  assert.equal(knotsOf(new ShipLog().given(0)), 0);
});

test('in a fight the way is measured off where the ship is laid, eased, and a jump is no way', () => {
  const log = new ShipLog();
  log.given(SHIP_SPEED);
  let way = log.measure([0, 0], 10);
  assert.equal(knotsOf(way), 23, 'the first place measured keeps the way it had');
  for (let frame = 1; frame <= 120; frame += 1) way = log.measure([frame * 0.1, 0], 10 + frame / 60);
  assert.equal(knotsOf(way), 12, 'six metres a second, eased to over two seconds');
  way = log.measure([5000, 0], 10 + 121 / 60);
  assert.equal(knotsOf(way), 12, 'a jump of 5 km in a frame leaves the way as it was');
});
