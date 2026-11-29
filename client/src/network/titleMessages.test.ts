import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import triumphs from '../../../content/gear/triumphs.json' with { type: 'json' };
import { ASKS } from './gearMessages.ts';
import { readFromRoom } from './messages.ts';

const written = async (name: string) =>
  new Uint8Array(
    await readFile(new URL(`../../../target/protocol/${name}`, import.meta.url)).catch(() => {
      throw new Error(`run \`cargo test -p protocol\` first: it writes target/protocol/${name}`);
    }),
  );

test('the titles earned and worn, each triumph’s progress and the Compendium’s record read back as the room wrote them', async () => {
  // title_wire_tests.rs writes it: Saltwarden and Fathomless earned, Saltwarden worn, brineglass gathered twice, Aurem
  // held, and a Magic Elite bow, Rare guns and the named Gullwing held, recorded by the room's own keys.
  const gear = readFromRoom(await written('gear_titles.bin'));
  assert.equal(gear?.kind, 'gear');
  if (gear?.kind !== 'gear') return;
  const place = (id: string) => triumphs.titles.findIndex((title) => title.id === id);
  assert.deepEqual(gear.titles, [place('saltwarden'), place('fathomless')]);
  assert.equal(gear.title, place('saltwarden'), 'by its place, none worn left out');
  const every = triumphs.titles.flatMap((title) => title.triumphs.map((triumph) => triumph.id));
  assert.equal(gear.triumphs?.length, every.length, 'every title’s triumphs in the file’s order');
  assert.equal(gear.triumphs?.[every.indexOf('brineglass')], 2);
  for (const key of ['material:aurem', 'item:elite:bow', 'module:guns:rare', 'named:gullwing'])
    assert.ok(gear.collected?.includes(key), key);
});

test('a character wearing no title reads with none', async () => {
  const gear = readFromRoom(await written('gear.bin'));
  if (gear?.kind !== 'gear') return assert.fail('gear');
  assert.equal('title' in gear, false);
  assert.deepEqual(gear.titles, []);
});

test('the ask that wears a title carries the number the protocol reads it by', async () => {
  // asks_written_tests.rs writes each ask's number by its name in the protocol.
  const asks = JSON.parse(new TextDecoder().decode(await written('asks.json'))) as Record<string, number>;
  assert.equal(ASKS.wearTitle, asks.WEAR_TITLE);
});
