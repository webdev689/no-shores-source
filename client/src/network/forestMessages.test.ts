import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import * as flatbuffers from 'flatbuffers';
import { Gear, GearForestQuest, GearTrek } from '../../../generated/messages/ts/overlook/wire.ts';
import { ASKS, gearOf } from './gearMessages.ts';

test('a trip into a hub town’s forest reads back from the gear, and none outside one', () => {
  const builder = new flatbuffers.Builder(64);
  const trek = GearTrek.createGearTrek(builder, builder.createString('underbough'), 2900, 3, 4, true);
  Gear.startGear(builder);
  Gear.addTrek(builder, trek);
  builder.finish(Gear.endGear(builder));
  const read = gearOf(Gear.getRootAsGear(new flatbuffers.ByteBuffer(builder.asUint8Array())));
  assert.deepEqual(read.trek, { hub: 'underbough', week: 2900, depth: 3, from: 4, dungeon: true });
  const bare = new flatbuffers.Builder(16);
  Gear.startGear(bare);
  bare.finish(Gear.endGear(bare));
  const none = gearOf(Gear.getRootAsGear(new flatbuffers.ByteBuffer(bare.asUint8Array())));
  assert.equal(none.trek, null);
  assert.equal(none.forestQuest, null);
});

test('a questline under way in the forest reads back with its step', () => {
  const builder = new flatbuffers.Builder(64);
  const quest = GearForestQuest.createGearForestQuest(builder, builder.createString('underbough'), 2900, 2, 1);
  Gear.startGear(builder);
  Gear.addForestQuest(builder, quest);
  builder.finish(Gear.endGear(builder));
  const read = gearOf(Gear.getRootAsGear(new flatbuffers.ByteBuffer(builder.asUint8Array())));
  assert.deepEqual(read.forestQuest, { hub: 'underbough', week: 2900, from: 2, step: 'cache' });
});

test('the forest’s asks cross as the rules number them', async () => {
  // Written by `cargo test -p protocol` (asks_written_tests.rs), each ask's number by its name there.
  const written = await readFile(new URL('../../../target/protocol/asks.json', import.meta.url), 'utf8');
  const asks = JSON.parse(written) as Record<string, number>;
  assert.deepEqual(
    [ASKS.setOut, ASKS.forestOn, ASKS.forestBack, ASKS.forestHome, ASKS.forestDungeon, ASKS.forestRead, ASKS.turnBack],
    ['SET_OUT', 'GO_ON', 'GO_BACK', 'GO_HOME', 'DUNGEON', 'READ', 'TURN_BACK'].map((name) => asks[`FOREST_${name}`]),
  );
});
