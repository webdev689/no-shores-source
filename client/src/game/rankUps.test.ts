import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import freesound from '../../../content/audio/freesound.json' with { type: 'json' };
import bank from '../../../content/audio/sounds.json' with { type: 'json' };
import type { GearShip } from '../network/shipMessages.ts';
import type { GearState } from '../network/gearMessages.ts';
import { readFromRoom } from '../network/messages.ts';
import { RECORDED } from './uiSounds.ts';
import { RankWatch, barOf, characterLine, characterShare, levelRules, shipLine, shipShare } from './rankUps.ts';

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
  assert.equal(characterLine(4, 5, rules), 'ATTACK AND DEFENCE RISE', 'no emblem at 5');
  assert.equal(characterLine(2, 3, rules), 'ATTACK AND DEFENCE RISE');
  assert.equal(characterLine(3, 12, rules), 'ELITE SEAS OPEN', 'several levels: the highest thing opened');
  assert.equal(characterLine(19, 30, rules), 'FIRST MATE EMBLEM EARNED', 'the highest level’s, over a lower gate');
  assert.equal(characterLine(9, 10, null), 'DECKHAND EMBLEM EARNED', 'the rules unread: the emblem alone');
  assert.equal(characterLine(19, 20, null), 'BOATSWAIN EMBLEM EARNED');
  assert.equal(shipLine(6, 7), 'THE SHIPYARD SELLS THE SCHOONER');
  assert.equal(shipLine(6, 14), 'THE SHIPYARD SELLS THE BRIG');
  assert.equal(shipLine(7, 8), 'SHIP POWER RISES');
  assert.equal(shipLine(9, 10), 'CAPTAIN EMBLEM EARNED', 'a ship’s emblem where no hull is sold');
  assert.equal(shipLine(29, 30), 'ADMIRAL EMBLEM EARNED');
  assert.equal(shipLine(19, 20), 'THE SHIPYARD SELLS THE FRIGATE');
  // Hard opens at 29 only once Normal is won, which the page is not told: it is never named.
  assert.equal(characterLine(27, 28, rules), 'THE ABYSS DUNGEON OF THE WEEK OPENS');
  assert.equal(characterLine(28, 29, rules), 'ATTACK AND DEFENCE RISE');
  assert.equal(characterLine(29, 30, rules), 'FIRST MATE EMBLEM EARNED');
});

test('a character who has not played the prologue is told only of what they may enter: the seas, never a Breach', () => {
  const rules = levelRules(module, false);
  assert.equal(characterLine(9, 10, rules), 'ELITE SEAS OPEN', 'the seas ask no prologue');
  assert.equal(characterLine(23, 24, rules), 'ATTACK AND DEFENCE RISE', 'the week’s dungeon still shut');
  assert.equal(characterLine(24, 25, rules), 'ATTACK AND DEFENCE RISE', 'no Breach before the prologue');
});

/** A message of the room's stand-in character (`claimed` false), or of the player's own. */
const ofStandIn = (level: number): GearState => ({
  ...message(level),
  quest: { ...(gear.quest as NonNullable<GearState['quest']>), claimed: false },
});
const ofOwn = (level: number, shipLevel = 1): GearState => ({
  ...message(level, shipLevel),
  quest: { ...(gear.quest as NonNullable<GearState['quest']>), claimed: true },
});

test('the stand-in a land room joins with, then the player’s own character, is no rise, on a reconnect too', () => {
  const watch = new RankWatch();
  const room = {};
  assert.deepEqual(watch.look(room, ofStandIn(1), false), [], 'the stand-in first');
  assert.deepEqual(watch.look(room, ofOwn(25), false), [], 'the own character after it');
  assert.deepEqual(watch.look(room, ofOwn(26), false), [{ kind: 'character', from: 25, to: 26 }]);
  // The connection drops and comes back: its welcome clears `rejoining`, then the stand-in, then the own again.
  const held = ofOwn(26);
  watch.look(room, held, false);
  watch.look(room, held, true);
  assert.deepEqual(watch.look(room, held, false), []);
  assert.deepEqual(watch.look(room, ofStandIn(1), false), []);
  assert.deepEqual(watch.look(room, ofOwn(26), false), [], 'the claimed word after the stand-in');
  // On a fresh page too (no level heard before), the stand-in's level 1 is no level to rise from.
  const fresh = new RankWatch();
  fresh.look(room, ofStandIn(1), false);
  assert.deepEqual(fresh.look(room, ofOwn(25), false), []);
});

test('a player the accounts never answer stays the stand-in, and rises from its levels as any', () => {
  const watch = new RankWatch();
  const room = {};
  watch.look(room, ofStandIn(1), false);
  assert.deepEqual(watch.look(room, ofStandIn(2), false), [{ kind: 'character', from: 1, to: 2 }]);
});

test('a level past 20 lost with the armour and had again is no rise; only one past the highest heard', () => {
  const watch = new RankWatch();
  const room = {};
  watch.look(room, ofOwn(25, 25), false);
  assert.deepEqual(watch.look(room, ofOwn(22, 22), false), [], 'the armour and the modules taken off');
  assert.deepEqual(watch.look(room, ofOwn(25, 25), false), [], 'put back: levels already had');
  assert.deepEqual(watch.look(room, ofOwn(22, 22), false), []);
  assert.deepEqual(watch.look(room, ofOwn(26, 26), false), [
    { kind: 'character', from: 25, to: 26 },
    { kind: 'ship', from: 25, to: 26 },
  ]);
  // Another room keeps what was heard: the page's highest.
  assert.deepEqual(watch.look({}, ofOwn(22), false), []);
  // Another hull sailed is a ship of its own: no rise from the last hull's level.
  const other = (level: number): GearState => ({ ...ofOwn(26), ship: { ...ship, sailed: ship.sailed + 1, level } });
  assert.deepEqual(watch.look({}, ofOwn(26, 22), false), []);
  assert.deepEqual(watch.look({}, other(25), false), [], 'a hull not heard of before');
  assert.equal(barOf(other(25), ofOwn(26, 22), true).rose, false);
});

test('the bar runs to its end for a level by XP, past 20 for a Fruit grown, and never for a level from armour', () => {
  const heard = (level: number, earned: bigint, fruit: number | null): GearState => ({
    ...message(level),
    xp: earned,
    fruitGrowing: fruit,
    toNext: 0.5,
  });
  assert.equal(barOf(heard(8, 9_000n, null), heard(7, 8_000n, null), false).rose, true, 'a level by XP');
  assert.equal(barOf(heard(20, 200_000n, 0), heard(19, 199_000n, null), false).rose, true, 'to 20');
  assert.equal(barOf(heard(25, 230_000n, 0.5), heard(24, 230_000n, 0.5), false).rose, false, 'a level from the armour');
  const grown = barOf(heard(24, 251_000n, 0.02), heard(24, 249_000n, 0.95), false);
  assert.deepEqual(grown, { kind: 'character', share: 0.02, still: false, rose: true }, 'a Fruit grown');
  assert.equal(barOf(heard(24, 249_500n, 0.97), heard(24, 249_000n, 0.95), false).rose, false, 'growing');
  assert.equal(barOf(heard(8, 9_000n, null), null, false).rose, false, 'no message before');
  // At sea, the own ship's bar: a level from its XP runs it; past its XP levels it stands still, full.
  const sail = (level: number): GearState => ({ ...message(5), ship: { ...ship, level, toNext: 0.3 } });
  assert.deepEqual(barOf(sail(8), sail(7), true), { kind: 'ship', share: 0.3, still: false, rose: true });
  assert.deepEqual(barOf(sail(21), sail(20), true), { kind: 'ship', share: 1, still: true, rose: false });
  assert.deepEqual(
    barOf(sail(20), sail(19), true),
    { kind: 'ship', share: 1, still: true, rose: true },
    'its last XP level',
  );
  // Aboard a company member's ship: the character's bar.
  assert.equal(barOf(sail(8), sail(7), false).kind, 'character');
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
