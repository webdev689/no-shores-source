import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { WEAPON_CAUGHT } from './anglerMessages.ts';
import { answerText } from '../player/refusals.ts';
import { readFromRoom } from './messages.ts';
import { TOLD } from './seaHarbour.ts';

test("every line the room sends reads back whole from its snapshot, a node's or the sea's", async () => {
  // angler_wire_tests.rs writes it: two lines, the first out at sea, the second into the room's node 2, and a third
  // landed: a trophy Storm Marlin, the biggest yet, cast with the third skin.
  const bytes = await readFile(new URL('../../../target/protocol/anglers.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/anglers.bin');
  });
  const message = readFromRoom(new Uint8Array(bytes));
  if (message?.kind !== 'snapshot') return assert.fail('a snapshot');
  const [sea, pond, landed] = message.anglers ?? [];
  if (!sea || !pond || !landed) return assert.fail('three lines');
  assert.deepEqual(
    Array.from(sea.act),
    Array.from({ length: 47 }, (_unused, index) => index * 0.5),
  );
  assert.deepEqual([sea.player, sea.from, sea.node], [3, [4.5, -2.25, 1], null]);
  assert.deepEqual([pond.player, pond.from, pond.node], [7, [10, 12, 0.5], 2]);
  assert.deepEqual([sea.caught, sea.sizeCm, sea.trophy, sea.record, sea.skin], [null, 0, false, false, 0]);
  assert.deepEqual([landed.caught, landed.sizeCm, landed.trophy, landed.record, landed.skin], [18, 412, true, true, 3]);
  assert.deepEqual(message.schools, [], 'no schools on land');
});

test("a sea's snapshot reads back its lines off decks and the schools its ship is told of", async () => {
  // angler_wire_tests.rs writes it: one line off player 4's deck that brought up a weapon, and two schools.
  const bytes = await readFile(new URL('../../../target/protocol/sea_anglers.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/sea_anglers.bin');
  });
  const message = readFromRoom(new Uint8Array(bytes));
  if (message?.kind !== 'snapshot') return assert.fail('a snapshot');
  const [line] = message.anglers ?? [];
  assert.deepEqual([line?.player, line?.caught, line?.skin, line?.node], [4, WEAPON_CAUGHT, 2, null]);
  assert.deepEqual(message.schools, [
    [1_500.5, 2_250.25],
    [9_000, 4_000],
  ]);
});

test("fishing's numbers the page copies are the room's, and each refusal says its own words", async () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs).
  const written = await readFile(new URL('../../../target/protocol/room-numbers.json', import.meta.url), 'utf8');
  const { fishing } = JSON.parse(written) as {
    fishing: { weaponCaught: number; castRefused: number; noWater: number; shipNotAtRest: number; fishShort: number };
  };
  assert.deepEqual([WEAPON_CAUGHT, TOLD.CAST_REFUSED], [fishing.weaponCaught, fishing.castRefused]);
  assert.equal(answerText(fishing.noWater), 'Cast at the water.');
  assert.equal(answerText(fishing.shipNotAtRest), 'Bring the ship to rest.');
  assert.equal(answerText(fishing.fishShort), 'Not enough fish.');
});
