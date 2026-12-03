import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { swordsman } from './animaRoomForTests.ts';
import { EVENT, HOW, notABlow } from './cues.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

test("the player's own crack is foreseen striking the foe in its cone as it lands, felt as their blow, its word not", () => {
  const { fighting, tick, foe } = swordsman(compiled, 3);
  fighting.cast({ spell: SPELLS.shadowLashes, aim: null });
  for (let count = 0; count < 30; count += 1) tick();
  assert.ok((fighting.own?.statuses?.lashes ?? 0) > 0, 'the Lashes held');
  [fighting.takeForeseen(), fighting.takeEvents()];
  tick({ swing: true, swingPressed: true });
  const foreseen: { at: number; defender: number; blow: boolean }[] = [];
  const told: { at: number; felt: boolean }[] = [];
  for (let count = 1; count < 60; count += 1) {
    for (const event of fighting.takeForeseen())
      foreseen.push({ at: count, defender: event.defender, blow: event.how === HOW.spell && !notABlow(event) });
    for (const event of fighting.takeEvents())
      if (event.kind === EVENT.hit && event.how === HOW.spell && event.striker === fighting.player)
        told.push({ at: count, felt: event.felt === true });
    tick();
  }
  assert.equal(foreseen.length, 1, 'one foe struck, foreseen once');
  assert.deepEqual(
    foreseen.map(({ defender, blow }) => ({ defender, blow })),
    [{ defender: foe, blow: true }],
  );
  assert.equal(told.length, 1, "the room's word on it");
  assert.ok((foreseen[0]?.at ?? Infinity) < (told[0]?.at ?? 0), 'foreseen before the word');
  assert.equal(told[0]?.felt, true, 'the word felt already');
});
