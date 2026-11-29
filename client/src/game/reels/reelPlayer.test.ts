import assert from 'node:assert/strict';
import { test } from 'node:test';
import { typedSeconds } from './reelPlayer.ts';

test("a reel's line is typed for as long as the dialogue types it, its stops held", () => {
  assert.ok(Math.abs(typedSeconds('Two.') - 4 / 28) < 0.02);
  assert.ok(typedSeconds('One. Two.') > typedSeconds('One  Two.') + 0.25, 'a stop inside the line is held');
});
