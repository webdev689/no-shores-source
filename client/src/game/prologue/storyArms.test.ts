import assert from 'node:assert/strict';
import { test } from 'node:test';
import { StoryArms, takenNotice } from './storyArms.ts';
import { OBTAINED } from '../obtained.ts';
import type { RoomThread } from '../../network/roomThread.ts';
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

test('walking over the sword and shield asks the room for them, and its yes notices them once; its no, not at all', async () => {
  const told = (given: number) => {
    const arms = Object.create(StoryArms.prototype) as StoryArms;
    const sword = { reached: () => true };
    Object.assign(arms, { gear: { value: { items: [] } }, sword, bowLying: null, asked: new Set<number>() });
    const before = OBTAINED.waiting;
    const asks: unknown[] = [];
    const room = { story: (asked: unknown) => (asks.push(asked), Promise.resolve(given)) } as unknown as RoomThread;
    arms.take([0, 0, 0], room);
    arms.take([0, 0, 0], room);
    return new Promise<[number, number]>((settle) =>
      setImmediate(() => settle([asks.length, OBTAINED.waiting - before])),
    );
  };
  assert.deepEqual(await told(1), [1, 1], 'asked once while asked, and noticed');
  assert.deepEqual(await told(0), [1, 0], 'refused, nothing noticed');
});
