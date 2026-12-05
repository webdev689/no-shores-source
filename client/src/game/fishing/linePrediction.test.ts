import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { startCombatRules } from '../../rules/combatRules.ts';
import { LinePrediction } from './linePrediction.ts';

const compiled = new WebAssembly.Module(
  await readFile(new URL('../../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url)).catch(
    () => {
      throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
    },
  ),
);

test("the page's line set to the room's word and stepped on matches the room's own, however late the word", () => {
  // The room's line, stepped on every input, and the page's, told the room's act a few inputs late.
  const rules = startCombatRules(compiled);
  const room = new LinePrediction(rules);
  const page = new LinePrediction(rules);
  const pressed = (sequence: number) => ({ held: sequence < 50 || sequence % 3 !== 0, attack: sequence % 41 === 0 });
  room.cast(1, false, 3);
  page.cast(1, false, 3);
  const told: Float64Array[] = [];
  for (let sequence = 2; sequence <= 400; sequence++) {
    const { held, attack } = pressed(sequence);
    room.step(sequence, held, attack, 3 + sequence * 0.001);
    page.step(sequence, held, attack, 3 + sequence * 0.001);
    told.push(Float64Array.from(room.act ?? []));
    // The room's word on input `sequence - 6`, as a link six inputs behind brings it.
    const word = told[sequence - 8];
    if (word) page.heard(word, sequence - 6);
    assert.deepEqual(Array.from(page.act ?? []), Array.from(room.act ?? []), `input ${sequence}`);
  }
});

test("the room taking a cast it holds no line for lets the page's go", () => {
  const page = new LinePrediction(startCombatRules(compiled));
  page.cast(10, false, 0);
  page.heard(null, 9);
  assert.ok(page.out, 'not yet taken');
  page.heard(null, 10);
  assert.equal(page.act, null);
});

test("a room joined again, its count of inputs begun again, holds no line: the page's goes", () => {
  const page = new LinePrediction(startCombatRules(compiled));
  page.cast(500, false, 0);
  page.heard(null, 499);
  assert.ok(page.out, 'not yet taken by the room left');
  page.heard(null, 3);
  assert.equal(page.act, null, 'the new room holds none');
  page.cast(5, false, 0);
  page.heard(null, 4);
  assert.ok(page.out, 'a cast in the new room is played ahead as ever');
});
