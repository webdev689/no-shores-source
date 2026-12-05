import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeOf, makeActive } from './activeQuest.ts';

test('the active quest is the one made active while it is under way, else the first under way', () => {
  assert.equal(activeOf([]), null, 'none under way');
  assert.equal(activeOf(['house']), 'house', 'the one quest walked, made active or not');
  makeActive('veiled');
  assert.equal(activeOf(['house', 'veiled']), 'veiled', 'the one clicked, of two side by side');
  assert.equal(activeOf(['house']), 'house', 'the first once the one clicked is no longer under way');
});
