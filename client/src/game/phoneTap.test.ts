import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tapGround } from '../player/phoneLook.ts';
import { onScreen, type Shot } from './camera.ts';

const near = (actual: number, expected: number, within = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < within, `${actual} is not ${expected}`);

test('a tap meets the ground where the shot projects that ground', () => {
  const shot: Shot = { eye: [0, 8, 6], yaw: 0, pitch: 0.7, fov: 0.87, near: 0.1, far: 1000 };
  const size = { width: 390, height: 844 };
  for (const point of [
    [0, 0, 0],
    [3, -4, 0],
    [-2, 2, 0],
  ] as const) {
    const seen = onScreen(shot, size, point)!;
    const ground = tapGround(shot, { x: seen[0], y: seen[1] }, size.width, size.height, 0)!;
    near(ground.x, point[0], 1e-6);
    near(ground.y, point[1], 1e-6);
  }
  const level = { ...shot, pitch: 0.2 };
  assert.equal(tapGround(level, { x: 195, y: 0 }, size.width, size.height, 0), null, 'over the horizon');
});
