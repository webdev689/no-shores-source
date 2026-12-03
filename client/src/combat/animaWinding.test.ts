import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { swordsman } from './animaRoomForTests.ts';
import { type Frame, WINDING_TICKS, windingOf } from './spellPlaces.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** The first tick after casting `spell` (of the Art worn, `art`, at level 1) its drawing begins to wind down, and the
 *  first the bar's Anima pulses its last seconds: the player's own in the room's late-word rig. */
function windDown(spell: number, art: number) {
  const { fighting, tick } = swordsman(compiled, art, { foe: false, level: 1 });
  fighting.cast({ spell, aim: null });
  let [sputter, pulse] = [-1, -1];
  for (let count = 0; count < 700 && (sputter < 0 || pulse < 0); count += 1) {
    tick();
    const own = fighting.own;
    // The frame as the page's spell looks see it: the player's own fighter as predicted (`spellLooks.ts` playersOf).
    const frame = { own: fighting.player, players: own ? [{ id: fighting.player, statuses: own.statuses }] : [] };
    const kept = [...fighting.spells.spells.values()].find(
      (each) => each.caster === fighting.player && each.kind === spell,
    );
    if (sputter < 0 && kept && windingOf(frame as unknown as Frame, kept) > 0) sputter = count;
    const left = fighting.abilities?.outLeftS;
    if (pulse < 0 && left !== undefined && left * 60 < WINDING_TICKS) pulse = count;
  }
  return { sputter, pulse };
}

for (const [name, spell, art] of [
  ['storm', SPELLS.tempest, 1],
  ['lashes', SPELLS.shadowLashes, 3],
  ['Sunwell', SPELLS.sunwell, 2],
] as const)
  test(`the player's own ${name} winds down on the tick the bar's pulse begins`, () => {
    const { sputter, pulse } = windDown(spell, art);
    assert.ok(sputter > 0 && pulse > 0, `both began: ${sputter}, ${pulse}`);
    assert.ok(Math.abs(sputter - pulse) <= 1, `the sputter at ${sputter}, the pulse at ${pulse}`);
  });
