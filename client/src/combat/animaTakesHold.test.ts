import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { swordsman } from './animaRoomForTests.ts';
import { HOW } from './cues.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** The weapon's hits the page foresees for a sword swung `after` ticks after the Anima `spell` is cast (none cast at
 *  null), over the next two seconds. */
function foreseenAfterCasting(art: number, spell: number | null, after: number): number {
  const { fighting, tick } = swordsman(compiled, art);
  assert.equal(fighting.abilities?.animaShare, 1, 'the Anima filled');
  fighting.takeForeseen();
  if (spell !== null) fighting.cast({ spell, aim: null });
  for (let count = 0; count < after; count += 1) tick();
  tick({ swing: true, swingPressed: true });
  let foreseen = 0;
  for (let count = 0; count < 120; count += 1) {
    // The weapon's hits alone: a crack's is foreseen as a spell's (`crackFelt.test.ts`).
    foreseen += fighting.takeForeseen().filter((event) => event.how === HOW.swing).length;
    tick();
  }
  return foreseen;
}

test('a sword swung on foot is foreseen striking the foe ahead, the test of the two below', () => {
  assert.equal(foreseenAfterCasting(1, null, 8), 1);
});

test('a sword swung just before Tempest takes hold is foreseen striking nothing, as the room lands no blow aloft', () => {
  assert.equal(foreseenAfterCasting(1, SPELLS.tempest, 8), 0);
});

test('a sword swung just before the Shadow Lashes take hold is foreseen as no weapon hit: the room lands a crack', () => {
  assert.equal(foreseenAfterCasting(3, SPELLS.shadowLashes, 8), 0);
});
