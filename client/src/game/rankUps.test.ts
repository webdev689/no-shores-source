import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import freesound from '../../../content/audio/freesound.json' with { type: 'json' };
import bank from '../../../content/audio/sounds.json' with { type: 'json' };
import type { GearShip } from '../network/shipMessages.ts';
import type { GearState } from '../network/gearMessages.ts';
import { readFromRoom } from '../network/messages.ts';
import { RECORDED } from './uiSounds.ts';
import { RankWatch, characterLine, characterShare, levelRules, shipLine, shipShare } from './rankUps.ts';

const bytes = await readFile(
  new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url),
).catch(() => {
  throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
});
const module = await WebAssembly.compile(bytes);

/** The gear message the room wrote (gear_wire_tests.rs writes it), as the page reads it. */
async function writtenGear(): Promise<GearState> {
  const read = readFromRoom(
    new Uint8Array(
      await readFile(new URL('../../../target/protocol/gear.bin', import.meta.url)).catch(() => {
        throw new Error('gear.bin is not written: run `cargo test -p protocol`');
      }),
    ),
  );
  if (read?.kind !== 'gear') throw new Error('gear.bin holds no gear message');
  return read;
}
const gear = await writtenGear();
const ship: GearShip = gear.ship ?? {
  ...{ xp: 0n, level: 1, prestige: 0, attack: 0, defense: 0, toNext: 0, toNextNeeds: 0, stocks: [] },
  ...{ hands: 0, handsMost: 0, officers: [], offers: [], trim: [], pledge: 0, fleet: [], sailed: 0, dresses: [] },
};
/** The written message at a character's level and a ship's, a fresh message each. */
const message = (level: number, shipLevel = 1): GearState => ({ ...gear, level, ship: { ...ship, level: shipLevel } });

test('a rise is read only between two messages of one room, never on its first, a reconnect or another room', () => {
  const watch = new RankWatch();
  const [foot, sea] = [{}, {}];
  assert.deepEqual(watch.look(foot, message(9), false), [], 'the first message after loading');
  const same = message(9);
  assert.deepEqual(watch.look(foot, same, false), []);
  assert.deepEqual(watch.look(foot, same, false), [], 'the same message read again');
  assert.deepEqual(watch.look(foot, message(10), false), [{ kind: 'character', from: 9, to: 10 }]);
  // Another room (a character chosen loads the page again, so a new room is the only other source).
  assert.deepEqual(watch.look(sea, message(12), false), [], 'the first message of another room');
  assert.deepEqual(watch.look(sea, message(12), false), []);
  // A reconnect: the message held while it rejoins, then the room's first again, are no rise.
  const held = message(12);
  watch.look(sea, held, false);
  assert.deepEqual(watch.look(sea, held, true), []);
  assert.deepEqual(watch.look(sea, held, false), [], 'the message held through the reconnect');
  assert.deepEqual(watch.look(sea, message(14), false), [], 'the first message after it');
  assert.deepEqual(watch.look(sea, message(15), false), [{ kind: 'character', from: 14, to: 15 }]);
  assert.deepEqual(watch.look(null, null, false), [], 'between rooms');
});

test('several levels at once are one rise, and a character and a ship rising together the character first', () => {
  const watch = new RankWatch();
  const room = {};
  watch.look(room, message(4, 6), false);
  assert.deepEqual(watch.look(room, message(7, 6), false), [{ kind: 'character', from: 4, to: 7 }]);
  assert.deepEqual(watch.look(room, message(8, 9), false), [
    { kind: 'character', from: 7, to: 8 },
    { kind: 'ship', from: 6, to: 9 },
  ]);
  assert.deepEqual(watch.look(room, { ...message(8), ship: null }, false), [], 'no ship sent');
  assert.deepEqual(watch.look(room, message(8, 12), false), [], 'the first ship heard of is no rise');
});

test('the last line names what the rules open at the level, else an emblem earned there, else the plain rise', () => {
  const rules = levelRules(module, true);
  assert.equal(characterLine(9, 10, rules), 'ELITE SEAS OPEN', 'a sea before a playlist and an emblem');
  assert.equal(characterLine(19, 20, rules), 'ABYSS SEAS OPEN');
  assert.equal(characterLine(23, 24, rules), 'THE ELITE DUNGEON OF THE WEEK OPENS');
  assert.equal(characterLine(24, 25, rules), 'A BREACH AT NORMAL OPENS', 'the rules’ Breach, before an emblem');
  assert.equal(characterLine(4, 5, rules), 'DECKHAND EMBLEM EARNED');
  assert.equal(characterLine(2, 3, rules), 'ATTACK AND DEFENCE RISE');
  assert.equal(characterLine(3, 12, rules), 'ELITE SEAS OPEN', 'several levels: the highest thing opened');
  assert.equal(characterLine(9, 16, rules), 'FIRST MATE EMBLEM EARNED', 'the highest level’s, over a lower gate');
  assert.equal(characterLine(9, 10, null), 'BOATSWAIN EMBLEM EARNED', 'the rules unread: the emblem alone');
  assert.equal(shipLine(6, 7), 'THE SHIPYARD SELLS THE SCHOONER');
  assert.equal(shipLine(6, 14), 'THE SHIPYARD SELLS THE BRIG');
  assert.equal(shipLine(7, 8), 'SHIP POWER RISES');
});

test('the bar fills toward the next level to 20, then the next Fruit; a ship past its XP levels stands full', () => {
  assert.equal(characterShare({ ...gear, level: 7, toNext: 0.4, fruitGrowing: null }), 0.4);
  assert.equal(characterShare({ ...gear, level: 22, toNext: 0.9, fruitGrowing: 0.25 }), 0.25, 'toward the Fruit');
  assert.equal(characterShare({ ...gear, level: 3, toNext: 1.4, fruitGrowing: null }), 1, 'kept to the bar');
  assert.deepEqual(shipShare({ ...ship, level: 12, toNext: 0.6 }), { share: 0.6, still: false });
  assert.deepEqual(shipShare({ ...ship, level: 20, toNext: 0.3 }), { share: 1, still: true });
});

test("both rank-up sounds are cues the interface plays, each the owner's pick and published", () => {
  const cues = new Map(freesound.cues.map((cue) => [cue.id, cue]));
  const published = bank.sounds as Record<string, { freesound?: number }>;
  assert.equal(RECORDED.rankUp, 'ui.rankup');
  assert.equal(RECORDED.shipRankUp, 'ui.rankup.ship');
  for (const id of [RECORDED.rankUp, RECORDED.shipRankUp]) {
    const picked = id ? (cues.get(id) as { picked?: number } | undefined)?.picked : undefined;
    assert.ok(picked, `${id} picked`);
    assert.equal(published[id as string]?.freesound, picked, `${id} published as picked`);
  }
});
