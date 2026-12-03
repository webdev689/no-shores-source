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
import { HOW } from './cues.ts';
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
/** How late the room's word reaches the page: a server's round trip. */
const LATE = 24;

/** The weapon hits the page foresees for a swing begun `before` ticks before the Shadow Lashes end, a sword in hand
 *  and a foe a pace ahead, over the next second. The room's own word on the lashes' time is read as it is sent. */
function foreseenSwingingBeforeTheLashesEnd(before: number): number {
  const coming: { snapshot: Snapshot; left: number }[] = [];
  let lashesLeft: number | null = null;
  const room = LocalRoom.open(compiled, course.start, course.blocks, (snapshot: Snapshot) => {
    const lashes = snapshot.spells.find((spell) => spell.kind === SPELLS.shadowLashes);
    lashesLeft = lashes ? lashes.life - lashes.age : null;
    coming.push({ snapshot, left: LATE });
  });
  const rules = startCombatRules(compiled);
  rules.setCourse(course.blocks);
  const fighting = new Fighting(rules, room);
  fighting.arms = rules.armsCode('sword_iron', null, true);
  room.pump(TICK);
  const steps = fighting.steps({ tickSeconds: TICK } as unknown as MovementRules);
  const tick = (buttons: Partial<FightButtons> = {}) => {
    fighting.press({ ...UNPRESSED, ...buttons });
    steps.step({} as Body, STILL);
    for (const each of coming) each.left -= 1;
    while (coming[0] && coming[0].left <= 0) fighting.receive(coming.shift()!.snapshot);
    room.pump(TICK);
  };
  room.standFoe(8, 1, course.start.x, course.start.y - 0.8, Math.PI, 1);
  for (const ask of [{ kind: ASKS.wearArt, column: 3 }, { kind: ASKS.grantArts }]) {
    fighting.askGear(ask);
    for (let count = 0; count < LATE + 15; count += 1) tick();
  }
  assert.equal(fighting.abilities?.animaShare, 1, 'the Anima filled');
  fighting.cast({ spell: SPELLS.shadowLashes, aim: null });
  for (let count = 0; count < 2400 && (lashesLeft === null || lashesLeft > before); count += 1) tick();
  assert.equal(lashesLeft, before, 'the lashes out, about to end');
  fighting.takeForeseen();
  tick({ swing: true, swingPressed: true });
  let foreseen = 0;
  for (let count = 0; count < 60; count += 1) {
    // The weapon's hits alone: the crack's own are foreseen as a spell's (`crackFelt.test.ts`).
    foreseen += fighting.takeForeseen().filter((event) => event.how === HOW.swing).length;
    tick();
  }
  return foreseen;
}

test('a crack begun as the Shadow Lashes end is foreseen as no weapon hit, whatever reaches the page', () => {
  // With 6 to 9 ticks left by the room's word as it is sent, the crack's blow lands after the page's lashes end.
  for (const before of [6, 9]) assert.equal(foreseenSwingingBeforeTheLashesEnd(before), 0, `${before} ticks left`);
});
