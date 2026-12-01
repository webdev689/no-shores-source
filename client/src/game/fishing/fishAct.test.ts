import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { ENDINGS, PHASES, actView, lineOut } from './fishAct.ts';

test("the page reads every field of the room's act where the rules lay it", async () => {
  // fishing_door_tests.rs writes it: an act mid-fight, its numbers and its fields by name.
  const text = await readFile(new URL('../../../../target/fishing/act_fields.json', import.meta.url), 'utf8').catch(
    () => {
      throw new Error('run `cargo test -p room-wasm` first: it writes target/fishing/act_fields.json');
    },
  );
  const { numbers, phase, ending, ...fields } = JSON.parse(text) as Record<string, number | boolean> & {
    numbers: number[];
    phase: number;
    ending: number;
  };
  const view = actView(numbers);
  assert.equal(view.phase, PHASES[phase]);
  assert.equal(view.ending, ENDINGS[ending]);
  for (const [name, value] of Object.entries(fields)) assert.equal(view[name as keyof typeof view], value, name);
  assert.equal(lineOut(numbers), view.phase !== 'done');
});
