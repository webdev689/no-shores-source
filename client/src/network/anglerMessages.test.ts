import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readFromRoom } from './messages.ts';

test("every line the room sends reads back whole from its snapshot, a node's or the sea's", async () => {
  // angler_wire_tests.rs writes it: two lines, the first out at sea, the second into the room's node 2.
  const bytes = await readFile(new URL('../../../target/protocol/anglers.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/anglers.bin');
  });
  const message = readFromRoom(new Uint8Array(bytes));
  if (message?.kind !== 'snapshot') return assert.fail('a snapshot');
  const [sea, pond] = message.anglers ?? [];
  if (!sea || !pond) return assert.fail('two lines');
  assert.deepEqual(
    Array.from(sea.act),
    Array.from({ length: 47 }, (_unused, index) => index * 0.5),
  );
  assert.deepEqual([sea.player, sea.from, sea.node], [3, [4.5, -2.25, 1], null]);
  assert.deepEqual([pond.player, pond.from, pond.node], [7, [10, 12, 0.5], 2]);
});
