import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keptRoomOn } from './keptRoom.ts';

test("the keeper's room on a room's door posts what lies for a taken-over player to their mail", () => {
  const steps: string[] = [];
  const door = {
    mailLying: (player: number) => steps.push(`mail ${player}`),
    keptApart: () => null,
    judgedMoved: () => false,
    restoreJoined: () => false,
    shut: () => '',
    name: () => false,
    tag: () => false,
    guild: () => false,
  };
  const guarded = <T>(call: () => T, fallback: T): T => {
    steps.push('guarded');
    return call() ?? fallback;
  };
  keptRoomOn(door, guarded).mailLying(3);
  assert.deepEqual(steps, ['guarded', 'mail 3'], 'the call into the room is guarded');
});
