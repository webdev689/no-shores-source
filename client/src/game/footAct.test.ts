import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GearState } from '../network/gearMessages.ts';
import { controls } from '../combat/playerFightForTests.ts';
import { type ActGround, FootAct, actEye } from './footAct.ts';

test("the look of an act is the camera's, taken from abreast of the head", () => {
  // The camera four metres behind a head looking north and level: the eye comes forward to the head.
  const eye = actEye({ eye: [0, 4, 1.7], yaw: 0, pitch: 0 }, [0.4, 0, 1.7]);
  assert.ok(Math.hypot(eye[0], eye[1], eye[2] - 1.7) < 1e-9, `${eye}`);
  // Looking down at a slant, it stays on the camera's line, where it passes the head.
  const tilted = actEye({ eye: [0, 3, 3], yaw: 0, pitch: Math.atan2(1, 3) }, [0, 0, 2]);
  assert.ok(Math.abs(tilted[0]) < 1e-9 && Math.abs(tilted[2] - (3 - (3 - tilted[1]) / 3)) < 1e-9, `${tilted}`);
});

test("the nodes spent are worked out once a word of the room's on the gear, not every frame", () => {
  const act = new FootAct(() => undefined);
  const asked: number[][] = [];
  const ground: ActGround = {
    look: () => assert.fail('nothing begun'),
    spent: (spent) => (asked.push([...spent]), []),
    floor: () => 0,
  };
  const shot = { eye: [0, 0, 1.7], yaw: 0, pitch: 0, fov: 1, near: 0.1, far: 100 } as const;
  const still = { now: 0, seconds: 0.016, controls: controls(), able: true, shot, health: 100 };
  const frame = (gear: GearState) => act.frame({ ...still, gear, head: [0, 0, 1.7], feet: [0, 0, 0] }, ground);
  const first = { nodes: [], spent: [3] } as unknown as GearState;
  frame(first);
  frame(first);
  assert.deepEqual(asked, [[3]], 'once for the word');
  frame({ nodes: [], spent: [3, 5] } as unknown as GearState);
  assert.deepEqual(asked, [[3], [3, 5]], 'again for the next');
});
