import { builtFile } from '../../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { GearState } from '../../network/gearMessages.ts';
import { readFromRoom } from '../../network/messages.ts';
import { Lore } from '../compendium/lore.ts';
import { SAMPLE_LORE, storage } from '../compendium/loreForTests.ts';

test('a unique piece found is told as the room sends the gear again: "Found: Squall Banner", once, then gone', async () => {
  // furniture_wire_tests.rs writes it: the Squall Banner found.
  const bytes = await readFile(builtFile(new URL('../../../../target/protocol/gear_furniture.bin', import.meta.url)));
  const gear = readFromRoom(new Uint8Array(bytes));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  let now = 0;
  const told = new Lore(
    storage(),
    () => 'arlo-fan',
    () => now,
    SAMPLE_LORE,
  );
  told.hear({ ...gear, uniques: [] } as GearState);
  assert.deepEqual(told.toasts, [], 'nothing found yet');
  told.hear(gear);
  assert.deepEqual(told.toasts, ['Found: Squall Banner']);
  told.hear(gear);
  assert.equal(told.toasts.length, 1, 'once');
  now = 7000;
  assert.deepEqual(told.toasts, [], 'gone after a while');
  const another = new Lore(
    storage(),
    () => 'arlo-fan',
    () => 0,
    SAMPLE_LORE,
  );
  another.hear(gear);
  assert.deepEqual(another.toasts, [], 'the first word on an account holds what was found before');
});
