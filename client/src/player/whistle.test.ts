import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WHISTLE_SECONDS, Whistle, deckControls } from './whistle.ts';
import type { InputFrame } from './input.ts';

test('a whistle runs its two seconds while the player stands free, is told to the room once, and ends', () => {
  const whistle = new Whistle();
  assert.equal(whistle.share, null);
  assert.equal(whistle.begin(), true);
  assert.equal(whistle.begin(), false, 'one at a time');
  assert.equal(whistle.takeBegun(), true);
  assert.equal(whistle.takeBegun(), false, 'told once');
  whistle.frame(WHISTLE_SECONDS / 2, true);
  assert.equal(whistle.share, 0.5);
  whistle.frame(WHISTLE_SECONDS / 2, true);
  assert.equal(whistle.share, null, 'its two seconds over');
});

test('moving, the fight or a fall stops a whistle at once', () => {
  const whistle = new Whistle();
  whistle.begin();
  whistle.frame(0.5, true);
  whistle.frame(0.01, false);
  assert.equal(whistle.share, null);
  assert.equal(whistle.begin(), true, 'and another may begin');
});

test('on a ship’s deck the mount key neither whistles nor carries a whistle ashore; every other key is as pressed', () => {
  const pressed = { pressed: (action: string) => action === 'mount' || action === 'use' } as unknown as InputFrame;
  const deck = deckControls(pressed);
  assert.equal(deck.pressed('mount'), false);
  assert.equal(deck.pressed('use'), true);
});
