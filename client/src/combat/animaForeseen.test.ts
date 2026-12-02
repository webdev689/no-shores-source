import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { RELEASE_TICKS, TAKES_HOLD, lastingAt } from './animaHold.ts';
import { LATE, swordsman } from './animaRoomForTests.ts';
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

/** The bar's Anima, tick by tick from the input that casts `spell` (Tempest, of the Art worn, `art`) at level 1: its
 *  share, whether it shows the Anima out, and whether the room's snapshots hold the player's Anima (`storm`). */
function barAfterTempest(spell: number = SPELLS.tempest, art = 1, mounted = false) {
  const { fighting, tick } = swordsman(compiled, art, { foe: false, level: 1 });
  fighting.cast({ spell, aim: null });
  const bar: { share: number; out: boolean; storm: boolean; leftS?: number }[] = [];
  for (let count = 0; count < 420; count += 1) {
    tick({}, { controls: { mounted } });
    const storm = [...fighting.spells.spells.values()].some(
      (kept) => kept.caster === fighting.player && kept.kind === spell,
    );
    const abilities = fighting.abilities;
    bar.push({
      share: abilities?.animaShare ?? -1,
      out: abilities?.out !== undefined,
      storm,
      leftS: abilities?.outLeftS,
    });
  }
  return bar;
}

test('the bar drains its Anima from the release the page foresees, not a round trip later', () => {
  const bar = barAfterTempest();
  const held = RELEASE_TICKS + 2;
  const { leftS, ...shown } = bar[held] ?? { share: -1, out: false, storm: true };
  assert.deepEqual(shown, { share: 0, out: true, storm: false }, 'out before the room says so');
  // Its seconds left, which the bar's diamond pulses over the last of: a level-1 Tempest's 4.8 s, a tick or two gone.
  assert.ok(leftS !== undefined && leftS > 4.7 && leftS <= 4.8, `${leftS} s left`);
});

test('the bar drains the Sunwell from the release the page foresees too, and counts it down without a jump', () => {
  const bar = barAfterTempest(SPELLS.sunwell, 2);
  const { leftS, ...shown } = bar[RELEASE_TICKS + 2] ?? { share: -1, out: false, storm: true };
  assert.deepEqual(shown, { share: 0, out: true, storm: false }, 'out before the room says so');
  // A level-1 Sunwell's 7.2 s, a tick or two gone.
  assert.ok(leftS !== undefined && leftS > 7.1 && leftS <= 7.2, `${leftS} s left`);
  const left = bar.flatMap((each) => (each.leftS === undefined ? [] : [each.leftS]));
  const rises = left.flatMap((seconds, index) => (index > 0 && seconds > (left[index - 1] ?? 0) + 0.05 ? [index] : []));
  assert.deepEqual(rises, [], "never rising as the room's word takes over");
  const gaps = bar.slice(RELEASE_TICKS + 2, 300).flatMap((each, index) => (each.out ? [] : [index]));
  assert.deepEqual(gaps, [], 'out without a break as the word comes');
});

test('a Sunwell cast on foot drains the bar from its release though its caster mounts, as the room releases it', () => {
  const shown = barAfterTempest(SPELLS.sunwell, 2, true)[RELEASE_TICKS + 2];
  assert.deepEqual([shown?.share, shown?.out, shown?.storm], [0, true, false]);
});

test("the bar's seconds left count down without a jump as the room's word on the Anima takes over", () => {
  const left = barAfterTempest().flatMap((each) => (each.leftS === undefined ? [] : [each.leftS]));
  const rises = left.flatMap((seconds, index) => (index > 0 && seconds > (left[index - 1] ?? 0) + 0.05 ? [index] : []));
  assert.ok(left.length > 200, 'out for its time');
  assert.deepEqual(rises, [], 'never rising, which the bar would take for Dread');
});

test('after an Anima ends the bar charges it again only from its end, as the room does', () => {
  const bar = barAfterTempest();
  const ended = bar.findIndex((each, index) => index > 0 && !each.storm && bar[index - 1]?.storm === true);
  assert.ok(ended > 0, 'the storm ended');
  const later = bar[ended + 60];
  // A tick's charge of a 500 s recharge: the room's, counted from the end; a second's worth of slack for the word.
  const most = ((60 + 60 + LATE) / (500 * 60)) * 1.01;
  assert.ok(later && later.share <= most, `a second after its end: ${later?.share} of the Anima, at most ${most}`);
});

test("the player's own fighter is read once a predicted fighter, however often a frame asks for it", () => {
  const { fighting, tick } = swordsman(compiled, 1, { foe: false });
  const first = fighting.own;
  assert.equal(fighting.own, first, 'the same reading twice');
  tick();
  assert.notEqual(fighting.own, first, 'a new reading once stepped');
});
