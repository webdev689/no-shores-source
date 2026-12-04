import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crystalStill } from '../combat/vestigeCrystal.ts';
import { gearMarked } from './gearGround.ts';

test("the stall wears a sealed Vestige's mark over it, as a keeper does in the game, and is all that does", () => {
  const marked = gearMarked({ x: 20, y: 0 });
  assert.deepEqual(
    marked.map((mark) => mark.picture),
    [crystalStill(0, false)],
  );
  assert.deepEqual(marked[0]?.at.slice(0, 2), [20, 0], 'over the stall');
});
