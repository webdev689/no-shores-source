import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PassagePlan } from '../../rules/passageRules.ts';
import { hollowBoxes } from './passageEnter.ts';

test('a hollow’s foot boxes hold its dressing (cliffs, boulders, trees) as well as its pieces', () => {
  const plan = {
    ground: { kind: 'open', placements: [], blocks: [[0, 0, 4, 4, 9]], ring: [] },
    solids: [[10, 10, 11, 11, 2]],
  } as unknown as PassagePlan;
  assert.deepEqual(
    hollowBoxes(plan).map((box) => [box.minX, box.top, box.bottom]),
    [
      [0, 9, -100],
      [10, 2, -100],
    ],
  );
  assert.deepEqual(hollowBoxes({ ground: { kind: 'under' }, solids: [] } as unknown as PassagePlan), []);
});
