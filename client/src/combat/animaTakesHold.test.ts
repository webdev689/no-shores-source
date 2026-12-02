import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import course from '../../../content/testground/course.json' with { type: 'json' };
import { SPELLS } from '../network/artMessages.ts';
import { ASKS } from '../network/gearMessages.ts';
import { LocalRoom } from '../network/localRoom.ts';
import type { Snapshot } from '../network/roomConnection.ts';
import { startCombatRules } from '../rules/combatRules.ts';
import type { Body, Controls, MovementRules } from '../rules/movementRules.ts';
import { type FightButtons, Fighting } from './fighting.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
const TICK = 1 / 60;
const STILL: Controls = { forward: 0, sideways: 0, yaw: 0, run: false, jump: false, crouch: false, mounted: false };
const UNPRESSED: FightButtons = { swing: false, shoot: false, guard: false, dodge: false, pitch: 0 };
/** How late the room's word reaches the page: a server's round trip, longer than an Anima's release. */
const LATE = 24;

/** A fight on the Test Ground with a sword in hand, the room's word reaching it `LATE` ticks after it is sent, a foe
 *  standing a pace ahead, and `art` worn with its Anima filled. */
function swordsman(art: number) {
  let fight: Fighting | null = null;
  const coming: { snapshot: Snapshot; left: number }[] = [];
  const room = LocalRoom.open(compiled, course.start, course.blocks, (snapshot: Snapshot) =>
    coming.push({ snapshot, left: LATE }),
  );
  const rules = startCombatRules(compiled);
  rules.setCourse(course.blocks);
  const fighting = new Fighting(rules, room);
  fight = fighting;
  fighting.arms = rules.armsCode('sword_iron', null, true);
  room.pump(TICK);
  const steps = fighting.steps({ tickSeconds: TICK } as unknown as MovementRules);
  const tick = (buttons: Partial<FightButtons> = {}) => {
    fighting.press({ ...UNPRESSED, ...buttons });
    steps.step({} as Body, STILL);
    for (const each of coming) each.left -= 1;
    while (coming[0] && coming[0].left <= 0) fight?.receive(coming.shift()!.snapshot);
    room.pump(TICK);
  };
  room.standFoe(8, 1, course.start.x, course.start.y - 0.8, Math.PI, 1);
  for (const ask of [{ kind: ASKS.wearArt, column: art }, { kind: ASKS.grantArts }]) {
    fighting.askGear(ask);
    for (let count = 0; count < LATE + 15; count += 1) tick();
  }
  return { fighting, tick };
}

/** The weapon hits the page foresees for a sword swung `after` ticks after the Anima `spell` is cast (none cast at
 *  null), over the next two seconds. */
function foreseenAfterCasting(art: number, spell: number | null, after: number): number {
  const { fighting, tick } = swordsman(art);
  assert.equal(fighting.abilities?.animaShare, 1, 'the Anima filled');
  fighting.takeForeseen();
  if (spell !== null) fighting.cast({ spell, aim: null });
  for (let count = 0; count < after; count += 1) tick();
  tick({ swing: true, swingPressed: true });
  let foreseen = 0;
  for (let count = 0; count < 120; count += 1) {
    foreseen += fighting.takeForeseen().length;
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
