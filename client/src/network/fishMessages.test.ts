import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readFromRoom } from './messages.ts';

test('the fish, their biggest and the rod read back as the room wrote them', async () => {
  // fish_wire_tests.rs writes it: the rod held, two Copper Bream (the bigger 44 cm) and a 488 cm Storm Marlin, the
  // Driftwood and the Gilded skins held and the Gilded worn.
  const bytes = await readFile(new URL('../../../target/protocol/gear_fish.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/gear_fish.bin');
  });
  const gear = readFromRoom(new Uint8Array(bytes));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  assert.equal(gear.fish?.length, 19);
  assert.deepEqual([gear.fish?.[5], gear.fishBiggest?.[5], gear.fish?.[18], gear.fishBiggest?.[18]], [2, 44, 1, 488]);
  assert.equal(gear.rod, true);
  assert.equal(gear.rodSkin, 5);
  assert.deepEqual(gear.rodSkins, [1, 5]);
});
