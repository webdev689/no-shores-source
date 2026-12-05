import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import * as flatbuffers from 'flatbuffers';
import { Course } from '../../../generated/messages/ts/overlook/wire.ts';
import { ASKS } from './gearMessages.ts';
import { walkBytes } from './courseMessages.ts';
import { TOLD } from './seaHarbour.ts';

test("the Angler's asks are the room's own numbers", async () => {
  // asks_written_tests.rs writes it.
  const bytes = await readFile(new URL('../../../target/protocol/asks.json', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/asks.json');
  });
  const asks = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, number>;
  assert.equal(ASKS.buyFromAngler, asks.BUY_FROM_ANGLER);
  assert.equal(ASKS.wearRodSkin, asks.WEAR_ROD_SKIN);
});

test("a step on deck carries the rod's buttons, and a refused cast off the deck has a told code of its own", () => {
  const rodOf = (bytes: Uint8Array) => Course.getRootAsCourse(new flatbuffers.ByteBuffer(bytes)).rod();
  assert.equal(rodOf(walkBytes(1, [0, 0, 0, 0, 0, 0, 0], 1)), 1, 'Use held for the rod');
  assert.equal(rodOf(walkBytes(1, [0, 0, 0, 0, 0, 0, 0])), 0, 'none');
  assert.throws(() => walkBytes(1, [0, 0, 0, 0, 0, 0, 0], 4), RangeError);
  assert.equal(TOLD.CAST_REFUSED, 26);
});
