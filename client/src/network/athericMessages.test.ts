import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as flatbuffers from 'flatbuffers';
import { Gear, GearAthericBounty } from '../../../generated/messages/ts/overlook/wire.ts';
import { athericBountiesOf } from './athericMessages.ts';

test('the Atheric bounties read back from the gear, each with its step, count and pieces, and none from bare gear', () => {
  const builder = new flatbuffers.Builder(64);
  const pieces = GearAthericBounty.createPiecesVector(builder, [builder.createString('reef_iron')]);
  const held = GearAthericBounty.createGearAthericBounty(
    builder,
    builder.createString('the_reefwall'),
    0,
    1,
    false,
    pieces,
  );
  const done = GearAthericBounty.createGearAthericBounty(builder, builder.createString('saltfang'), 0, 0, true, 0);
  const bounties = Gear.createAthericBountiesVector(builder, [held, done]);
  Gear.startGear(builder);
  Gear.addAthericBounties(builder, bounties);
  builder.finish(Gear.endGear(builder));
  const read = athericBountiesOf(Gear.getRootAsGear(new flatbuffers.ByteBuffer(builder.asUint8Array())));
  assert.deepEqual(read.athericBounties, [
    { id: 'the_reefwall', step: 0, count: 1, finished: false, pieces: ['reef_iron'] },
    { id: 'saltfang', step: 0, count: 0, finished: true, pieces: [] },
  ]);
  const bare = new flatbuffers.Builder(16);
  Gear.startGear(bare);
  bare.finish(Gear.endGear(bare));
  assert.deepEqual(athericBountiesOf(Gear.getRootAsGear(new flatbuffers.ByteBuffer(bare.asUint8Array()))), {
    athericBounties: [],
  });
});
