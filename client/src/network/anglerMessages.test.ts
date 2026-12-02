import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readFromRoom } from './messages.ts';
import { ACT_NUMBERS } from '../rules/fishingRules.ts';

test("a line the room's angling made reads back whole from its snapshot", async () => {
  // angler_wire_tests.rs writes it: a player at the Test Ground's pond whose cast is in the air.
  const bytes = await readFile(new URL('../../../target/protocol/anglers.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/anglers.bin');
  });
  const message = readFromRoom(new Uint8Array(bytes));
  if (message?.kind !== 'snapshot') return assert.fail('a snapshot');
  const [line] = message.anglers ?? [];
  assert.ok(line);
  assert.equal(line.act.length, ACT_NUMBERS);
  assert.equal(line.act[0], 1, 'the line is in the air');
  assert.ok((line.act[5] ?? 0) > 8, 'a second held throws it past 8 m');
  assert.equal(line.caught, -1);
  assert.deepEqual(line.from, [0, 0, 0]);
});
