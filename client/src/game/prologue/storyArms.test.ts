import assert from 'node:assert/strict';
import { test } from 'node:test';
import { takenNotice } from './storyArms.ts';
import { BOW, SWORD_AND_SHIELD } from './wreckTeaching.ts';

test('each of the story arms says, as it goes into the pack, which slot it is equipped from', () => {
  assert.deepEqual(
    [takenNotice(SWORD_AND_SHIELD), takenNotice(BOW)].map(({ title, line, key }) => [title, line, key]),
    [
      ['Sword & Shield', 'In your pack. Press {key} to equip it from the Melee slot.', 'character'],
      ['Bow', 'In your pack. Press {key} to equip it from the Ranged slot.', 'character'],
    ],
  );
});
