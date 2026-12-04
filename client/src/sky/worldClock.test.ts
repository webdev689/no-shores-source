import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atHour, hourOf, WorldClock, worldSeconds } from './worldClock.ts';

test('a clock held at a world time stands there whatever the wall or a room says, and runs again let go', () => {
  let wall = 1_800_000_000_000;
  const clock = new WorldClock(() => wall);
  const held = worldSeconds(atHour(wall, 21));
  clock.hold(held);
  wall += 600_000;
  clock.heard(worldSeconds(wall) + 50);
  assert.equal(clock.seconds(), held);
  assert.equal(hourOf(clock.seconds()), 21, 'the hour asked');
  clock.hold(null);
  assert.equal(clock.seconds(), worldSeconds(wall) + 50, 'the room it heard meanwhile');
});

test("an hour of the day is found in the world's day the moment falls in", () => {
  const wall = 1_800_000_123_456;
  for (const hour of [0, 6.5, 23.9]) {
    const moment = atHour(wall, hour);
    assert.ok(Math.abs(hourOf(worldSeconds(moment)) - hour) < 1e-9, `${hour}`);
    assert.ok(Math.abs(moment - wall) < 3_600_000, 'within the same day of an hour');
  }
});
