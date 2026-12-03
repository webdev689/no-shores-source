import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SeenFlotsam } from '../network/seaHarbour.ts';
import { seaChestMarks, seaChestProps } from './seaChests.ts';

const pieces: SeenFlotsam[] = [
  { player: 1, id: 7, at: [100, 200], kind: 'chest' },
  { player: 1, id: 8, at: [300, 400], kind: 'crate' },
];

test('a chest that floats is drawn shut at the size of the sea’s ships, its lid on its hinge', () => {
  const [body, lid] = seaChestProps(pieces, 4, null, 0);
  assert.equal(seaChestProps(pieces, 4, null, 0).length, 2, 'the crate is not drawn as a chest');
  assert.equal(body?.module, 'chest');
  assert.deepEqual(body?.at, [100, 200, 0]);
  assert.equal(body?.scale, 4);
  assert.equal(lid?.lid, 0, 'shut');
  const [one] = seaChestProps(pieces, 1, null, 0).slice(1);
  const grown = (axis: number) => ((one?.at[axis] ?? 0) - (axis === 0 ? 100 : axis === 1 ? 200 : 0)) * 4;
  assert.ok(Math.abs((lid?.at[2] ?? 0) - grown(2)) < 1e-9, 'the hinge grows with the body');
});

test('each chest wears the gold mark, and nothing else does', () => {
  assert.ok(seaChestMarks(pieces, [0, 0, 10], 0, 1).length > 0);
  assert.equal(seaChestMarks([pieces[1] as SeenFlotsam], [0, 0, 10], 0, 1).length, 0);
});
