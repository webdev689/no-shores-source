import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { swordsman } from './animaRoomForTests.ts';
import { Crosshair, crosshairOf } from './reticle.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

test("under the Lashes the crosshair's brackets close in Cosmic while a foe stands in the crack's cone and reach", () => {
  const { fighting, tick, room } = swordsman(compiled, 3);
  fighting.cast({ spell: SPELLS.shadowLashes, aim: null });
  for (let count = 0; count < 30; count += 1) tick();
  const crosshair = new Crosshair();
  const look = () => {
    const own = fighting.own;
    crosshair.update(crosshairOf('melee', true, own, fighting.reach, fighting), own, null, [], 1, 0);
    return crosshair.look;
  };
  assert.deepEqual([look()?.reach, look()?.cosmic], [true, true], 'the foe a pace ahead');
  room.clearFoes();
  for (let count = 0; count < 40; count += 1) tick();
  assert.deepEqual([look()?.reach, look()?.cosmic], [false, true], 'open with none');
});

test("aloft, the crosshair marks an orb's hit as it marks a shot's", () => {
  const { fighting, tick } = swordsman(compiled, 1);
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  const crosshair = new Crosshair();
  const marks = new Set<string>();
  for (let count = 0; count < 240; count += 1) {
    tick();
    const own = fighting.own;
    const events = fighting.takeEvents();
    crosshair.update(crosshairOf('melee', true, own, fighting.reach), own, null, events, fighting.player, 1 / 60);
    const mark = crosshair.look?.mark;
    if (mark) marks.add(mark.kind);
  }
  assert.ok(marks.has('hit') || marks.has('kill'), `marked: ${[...marks].join(', ') || 'nothing'}`);
});
