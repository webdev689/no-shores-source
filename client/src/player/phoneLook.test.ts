import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onScreen, type Shot } from '../game/camera.ts';
import {
  AIM_REACH,
  aimOf,
  bearingTo,
  cameraYawEased,
  PHONE_CAMERA,
  tapGround,
  walkAlong,
  walkOf,
  wrapped,
} from './phoneLook.ts';

const near = (actual: number, expected: number, within = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < within, `${actual} is not ${expected}`);

test('the stick walks the way it leans on the screen, whichever way the camera faces', () => {
  const east = Math.PI / 2;
  near(walkOf(0, 1, east)!.bearing, east, 1e-9);
  near(wrapped(walkOf(1, 0, east)!.bearing), Math.PI, 1e-9);
  near(walkOf(0.6, 0.8, 0)!.lean, 1, 1e-9);
  assert.equal(walkOf(0, 0, 0), null);
});

test('the walk is told the movement rules ahead and to the right of the look, to the same way', () => {
  const walk = { bearing: 1, lean: 0.5 };
  const [forward, sideways] = walkAlong(walk, 0.2);
  // The rules move ahead along the yaw and to its right: forward (sin, -cos), right (cos, sin).
  const moved = [
    forward * Math.sin(0.2) + sideways * Math.cos(0.2),
    -forward * Math.cos(0.2) + sideways * Math.sin(0.2),
  ];
  near(moved[0]!, 0.5 * Math.sin(1));
  near(moved[1]!, -0.5 * Math.cos(1));
  assert.deepEqual(walkAlong(null, 1), [0, 0]);
});

test('the camera swings behind a walk ahead of it, never for a walk across or back, and turns to a foe fought', () => {
  assert.ok(cameraYawEased(0, 0.1, { bearing: 0.5, lean: 1 }, null) > 0);
  near(cameraYawEased(0, 0.1, { bearing: Math.PI / 2, lean: 1 }, null), 0);
  near(cameraYawEased(0, 0.1, { bearing: Math.PI, lean: 1 }, null), 0);
  assert.equal(cameraYawEased(0.3, 1, null, null), 0.3);
  near(cameraYawEased(0, 10, null, 2), 2);
  // Across the turn of the circle it swings the short way.
  assert.ok(cameraYawEased(3, 0.1, { bearing: -3, lean: 1 }, null) > 3);
  assert.ok(PHONE_CAMERA.pitch > 0.5, 'high and angled down');
});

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

test('a tap aims a swing at its spot, or at a foe near it; a bow or gun aims itself at the foe ahead', () => {
  const feet = { x: 0, y: 0, z: 0 };
  const foe = { x: 0, y: -10, z: 2 };
  const side = { x: 10, y: 0, z: 0 };
  near(aimOf(feet, { x: 5, y: 0 }, [foe], 0, null, false)!.bearing, Math.PI / 2);
  const onFoe = aimOf(feet, { x: 1, y: -9 }, [foe, side], 0, null, false)!;
  near(onFoe.bearing, bearingTo(feet, foe));
  assert.equal(onFoe.pitch, 0, 'a swing keeps level');
  assert.equal(aimOf(feet, { x: 0.2, y: 0 }, [foe], 0, null, false), null, 'a tap at the feet keeps the look');
  assert.equal(aimOf(feet, null, [foe], 0, null, false), null);
  const shot = aimOf(feet, null, [foe, side], 0.1, null, true)!;
  near(shot.bearing, bearingTo(feet, foe));
  assert.ok(shot.pitch < 0, 'looking up at a foe standing higher');
  const behind = aimOf(feet, null, [{ x: 0, y: 10, z: 0 }], 0, null, true)!;
  near(behind.bearing, 0, 1e-9);
  assert.equal(behind.pitch, 0, 'no foe ahead: level along the look');
  const far = aimOf(feet, null, [{ x: 0, y: -(AIM_REACH.far + 1), z: 0 }], 0, side, true)!;
  near(far.bearing, Math.PI / 2, 1e-9);
});
