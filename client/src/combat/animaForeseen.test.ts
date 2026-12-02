import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { RELEASE_TICKS, TAKES_HOLD, lastingAt } from './animaHold.ts';
import { swordsman } from './animaRoomForTests.ts';
import { GROUND_SPELL } from './casting.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** The ticks of Tempest the page shows its player holding, tick by tick from the input that casts `spell` (seen, or
 *  not, as a Lodestone's grounding is), with `art` worn; `held` names the ticks after the cast the room's clock
 *  stands still while the page steps on (a catch-up burst). */
function aloftAfter(
  art: number,
  spell: number,
  { seen = true, held = new Set<number>(), ticks = 160, level = 5 } = {},
) {
  const { fighting, tick } = swordsman(compiled, art, { foe: false, level });
  fighting.cast({ spell, aim: null }, seen);
  const shown: number[] = [];
  for (let count = 0; count < ticks; count += 1) {
    tick({}, { held: held.has(count) });
    shown.push(fighting.own?.statuses?.tempest ?? 0);
  }
  return shown;
}

test("a Lodestone's grounding, sent on Tempest's key, is never foreseen lifting its bearer aloft", () => {
  // Before the room's word on it: the room grounds it for a bearer, and the page never shows them aloft for it.
  const beforeWord = aloftAfter(1, GROUND_SPELL, { seen: false }).slice(0, 40);
  assert.ok(
    beforeWord.every((ticks) => ticks === 0),
    `aloft before the word: ${beforeWord.join(' ')}`,
  );
});

test('an Anima of an Art not worn is foreseen taking hold of nothing, as the room releases none', () => {
  const shown = aloftAfter(3, SPELLS.tempest);
  assert.ok(
    shown.every((ticks) => ticks === 0),
    `aloft: ${shown.join(' ')}`,
  );
});

test("Tempest foreseen at the worn Art's level lasts as the room's word then says, with no jump as the word comes", () => {
  const shown = aloftAfter(1, SPELLS.tempest, { level: 1 });
  const first = shown.findIndex((ticks) => ticks > 0);
  assert.ok(first > 0 && first <= RELEASE_TICKS + 2, `taken hold at the release: tick ${first}`);
  const life = TAKES_HOLD.get(SPELLS.tempest)?.ticks ?? 0;
  assert.ok(Math.abs((shown[first] ?? 0) - Math.round(life * lastingAt(1))) <= 2, `level 1's time: ${shown[first]}`);
  for (let index = first + 1; index < shown.length; index += 1) {
    const step = (shown[index - 1] ?? 0) - (shown[index] ?? 0);
    assert.ok(
      step >= 0 && step <= 2,
      `counted down a tick a tick: ${shown[index - 1]} then ${shown[index]} at ${index}`,
    );
  }
});

test('Tempest foreseen stays shown through a catch-up burst until the room has stepped the release', () => {
  // The room stands still for ten ticks just before the release, as a tab that slept leaves it: the page runs on.
  const held = new Set(Array.from({ length: 10 }, (unused, index) => index + 4));
  const shown = aloftAfter(1, SPELLS.tempest, { held });
  const first = shown.findIndex((ticks) => ticks > 0);
  const gaps = shown
    .slice(first)
    .map((ticks, index) => [ticks, index + first])
    .filter(([ticks]) => ticks === 0);
  assert.ok(first > 0, 'it took hold');
  assert.deepEqual(gaps, [], 'never dropped and shown again');
});
