import assert from 'node:assert/strict';
import { test } from 'node:test';
import { glanceView } from '../rules/fighters.ts';
import { type CrackField, crackFoes } from './crackReach.ts';

/** A field of one living foe of the foes' side 2 m north of the origin, arriving or landed. */
function fieldWith(arriving: boolean): CrackField {
  const glance = new Float64Array(64);
  const view = { ...glanceView(glance), x: 0, y: -2, z: 0, side: 'foes' as const, action: { kind: 'idle' as const } };
  const arrival = arriving ? { kind: 1, from: 0, drops: 10, lands: 40 } : null;
  return {
    foes: new Map([[7, { id: 7, type: 1, view, arrival }]]),
    bossRing: null,
    inBreach: false,
    spared: new Set(),
  };
}

test("a crack strikes a foe that has landed and is foreseen striking none still arriving, as the room's spare it", () => {
  assert.deepEqual(crackFoes(fieldWith(false), [0, 0, 0], 0), [7]);
  assert.deepEqual(crackFoes(fieldWith(true), [0, 0, 0], 0), []);
});
