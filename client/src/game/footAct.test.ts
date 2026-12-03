import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actEye } from './footAct.ts';

test("the look of an act is the camera's, taken from abreast of the head", () => {
  // The camera four metres behind a head looking north and level: the eye comes forward to the head.
  const eye = actEye({ eye: [0, 4, 1.7], yaw: 0, pitch: 0 }, [0.4, 0, 1.7]);
  assert.ok(Math.hypot(eye[0], eye[1], eye[2] - 1.7) < 1e-9, `${eye}`);
  // Looking down at a slant, it stays on the camera's line, where it passes the head.
  const tilted = actEye({ eye: [0, 3, 3], yaw: 0, pitch: Math.atan2(1, 3) }, [0, 0, 2]);
  assert.ok(Math.abs(tilted[0]) < 1e-9 && Math.abs(tilted[2] - (3 - (3 - tilted[1]) / 3)) < 1e-9, `${tilted}`);
});
