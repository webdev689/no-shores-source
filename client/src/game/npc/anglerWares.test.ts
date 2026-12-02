import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import angler from '../../../../content/fishing/angler.json' with { type: 'json' };
import { ASKS } from '../../network/gearMessages.ts';
import { readFromRoom } from '../../network/messages.ts';
import { answerText } from '../../player/gear.ts';
import { FISH } from '../fishing/fishWords.ts';
import { answeredWith } from './npcLines.ts';
import { ANGLER_WARES } from './anglerWares.ts';
import { rowsOf } from './npcWares.ts';

const written = async (name: string) =>
  new Uint8Array(
    await readFile(new URL(`../../../../target/protocol/${name}`, import.meta.url)).catch(() => {
      throw new Error(`run \`cargo test -p protocol\` first: it writes target/protocol/${name}`);
    }),
  );

test('the Angler’s wares are priced in the room’s fish counts, held ones held, and each asks by its place', async () => {
  // fish_wire_tests.rs writes it: two Copper Bream and a Storm Marlin, the Driftwood and the Gilded skins bought.
  const gear = readFromRoom(await written('gear_fish.bin'));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  const rows = rowsOf('angler', gear);
  assert.deepEqual(
    rows.map((row) => row.heading),
    ['For a home', 'For the ship', 'Dyes', 'Emblem', 'Rod skins', 'Your fish'],
  );
  const wares = rows.slice(0, -1).flatMap((row) => row.wares);
  assert.equal(wares.length, angler.wares.length, 'every ware once');
  const marlin = wares.find((ware) => ware.name === 'Mounted Storm Marlin');
  const marlinAt = FISH.findIndex((fish) => fish.id === 'storm_marlin');
  const swordfishAt = FISH.findIndex((fish) => fish.id === 'pale_swordfish');
  assert.deepEqual(marlin?.fish, [
    { fish: marlinAt, count: 1, held: 1 },
    { fish: swordfishAt, count: 1, held: 0 },
  ]);
  assert.equal(marlin?.short, true, 'no Pale Swordfish: short, red');
  const place = ANGLER_WARES.findIndex((ware) => ware.id === 'mounted-storm-marlin');
  assert.deepEqual(marlin?.ask, { kind: ASKS.buyFromAngler, column: place });
  for (const name of ['Driftwood', 'Gilded']) {
    const held = wares.find((ware) => ware.name === name);
    assert.deepEqual([held?.note, held?.ask, held?.fish], ['Held', null, undefined], `${name} held once`);
  }
  const whalebone = wares.find((ware) => ware.name === 'Whalebone');
  assert.equal(whalebone?.note, '');
  assert.ok(whalebone?.ask, 'a skin not held is bought');
  const fish = rows.at(-1)?.wares ?? [];
  assert.deepEqual(
    fish.map((ware) => [ware.name, ware.note]),
    [
      ['Copper Bream', 'Held ×2'],
      ['Storm Marlin', 'Held ×1'],
    ],
  );
});

test('the Angler’s asks carry the numbers the protocol reads them by, and her refusal reads', async () => {
  // asks_written_tests.rs writes each ask's number by its name in the protocol.
  const asks = JSON.parse(new TextDecoder().decode(await written('asks.json'))) as Record<string, number>;
  assert.equal(ASKS.buyFromAngler, asks.BUY_FROM_ANGLER);
  assert.equal(ASKS.wearRodSkin, asks.WEAR_ROD_SKIN);
  assert.equal(answerText(204), 'Not enough fish.', 'gear::Refusal::FishShort, plus one');
  assert.equal(answeredWith({ from: 0, asked: 1 }, 1, 204), 'Short', 'she says her line for too few fish');
});
