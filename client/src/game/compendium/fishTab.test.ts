import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readFromRoom } from '../../network/messages.ts';
import { fishSections } from './fishTab.ts';

test("the Fish tab lists every kind under its waters, dark until caught, the room's counts and biggest on it", async () => {
  // fish_wire_tests.rs writes it: two Copper Bream (the bigger 44 cm) and a 488 cm Storm Marlin.
  const bytes = await readFile(new URL('../../../../target/protocol/gear_fish.bin', import.meta.url)).catch(() => {
    throw new Error('run `cargo test -p protocol` first: it writes target/protocol/gear_fish.bin');
  });
  const gear = readFromRoom(new Uint8Array(bytes));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  const sections = fishSections({ gear });
  assert.deepEqual(
    sections.map((section) => [section.heading, section.entries.length]),
    [
      ['Cold shores', 4],
      ['Mild shores', 4],
      ['Warm shores', 4],
      ['Off the deck', 6],
      ['Every water', 1],
    ],
  );
  const entries = sections.flatMap((section) => section.entries);
  const bream = entries.find((entry) => entry.name === 'Copper Bream');
  assert.deepEqual(
    [bream?.found, bream?.held, bream?.words, bream?.source],
    [true, 2, 'Biggest 44 cm.', 'Mild shores'],
  );
  const marlin = entries.find((entry) => entry.name === 'Storm Marlin');
  assert.deepEqual(
    [marlin?.found, marlin?.words, marlin?.source],
    [true, 'Biggest 4.9 m.', 'Off the deck, in a storm'],
  );
  const squid = entries.find((entry) => entry.name === 'Lantern Squid');
  assert.deepEqual([squid?.found, squid?.source], [false, 'Off the deck, at night']);
  assert.equal(entries.filter((entry) => entry.found).length, 2);
});

test('a kind once caught stays lit after every one of it is traded to the Angler', () => {
  const traded = {
    fish: Array.from({ length: 19 }, () => 0),
    fishBiggest: [...Array.from({ length: 18 }, () => 0), 488],
  };
  const entries = fishSections({ gear: traded as never }).flatMap((section) => section.entries);
  const marlin = entries.find((entry) => entry.name === 'Storm Marlin');
  assert.deepEqual([marlin?.found, marlin?.held, marlin?.words], [true, 0, 'Biggest 4.9 m.']);
});
