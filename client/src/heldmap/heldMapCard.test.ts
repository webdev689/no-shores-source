import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courseWords } from './heldMapCard.ts';

test('the card sets a course for a place by its name as it stands mid-sentence, else says why it cannot', () => {
  const sailed = { ok: true, points: [] } as const;
  assert.equal(courseWords('The Pearl Tomb', sailed), 'Set a course for the Pearl Tomb');
  assert.equal(courseWords('Overlook', sailed), 'Set a course for Overlook');
  assert.equal(courseWords('The Pearl Tomb', { ok: false, why: 'Too far.' }), 'Too far.');
});
