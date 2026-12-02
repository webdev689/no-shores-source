import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { LATE, TICK, swordsman } from './animaRoomForTests.ts';
import { OwnOrbs, foreseenOrb } from './ownOrbs.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

type Point = readonly [number, number, number];
const heading = (from: Point, to: Point): number => Math.atan2(to[0] - from[0], -(to[1] - from[1]));

/** A Tempest cast with the room's word reaching the page `LATE` ticks after it is sent; its first orb followed, drawn
 *  as the page draws it and as the room's word alone has it, tick by tick, the look swung a radian east at `turnAt`
 *  ticks into its flight. Answers both paths, and the places the page drew for each predicted tick. */
function flight(turnAt: number) {
  const { fighting, tick } = swordsman(compiled, 1, { foe: false });
  const own = new OwnOrbs();
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  const ownOrb = () =>
    [...fighting.spells.spells.values()].find((spell) => spell.kind === SPELLS.orb && spell.caster === fighting.player);
  for (let count = 0; count < 120 && !ownOrb(); count += 1) tick();
  const first = ownOrb();
  assert.ok(first, 'an orb loosed');
  const drawn: Point[] = [];
  const said: Point[] = [];
  const foreseen = new Map<number, Point>();
  const shown = new Map<number, Point>();
  const truth = new Map<number, Point>();
  for (let count = 0; count < 50; count += 1) {
    const yaw = count >= turnAt ? 1 : 0;
    tick({}, { controls: { yaw } });
    const spell = fighting.spells.spells.get(first.id);
    if (!spell) break;
    truth.set(fighting.roomTick, spell.at);
    const place = own.place(fighting, spell, TICK)?.at;
    const ahead = foreseenOrb(fighting, spell)?.at;
    assert.ok(place && ahead, 'the own orb foreseen');
    drawn.push(place);
    said.push(spell.at);
    foreseen.set(fighting.roomTick + fighting.ticksAhead, ahead);
    shown.set(fighting.roomTick + fighting.ticksAhead, place);
  }
  return { drawn, said, foreseen, shown, truth };
}

test('the own orb drawn turns after the aim within a tick, where the room word alone turns it a round trip later', () => {
  const turnAt = 10;
  const { drawn, said } = flight(turnAt);
  const turnOf = (path: Point[], tick: number) => {
    const [before, now, after] = [path[tick - 1], path[tick], path[tick + 1]];
    return before && now && after ? Math.abs(heading(now, after) - heading(before, now)) : 0;
  };
  // Drawn: the tick the look swings, its next step already turns (6 rad/s, a tenth of a radian a tick).
  assert.ok(turnOf(drawn, turnAt + 1) > 0.05, `drawn turns at once: ${turnOf(drawn, turnAt + 1)}`);
  // The room's word: straight on for the ticks its word takes to come.
  for (let tick = turnAt; tick < turnAt + LATE - 4; tick += 1)
    assert.ok(turnOf(said, tick) < 1e-6, `the room's word still straight at ${tick}: ${turnOf(said, tick)}`);
});

test("the own orb foreseen for a tick stands where the room's word later puts it, and is drawn near it", () => {
  const { foreseen, shown, truth } = flight(10);
  let compared = 0;
  for (const [tick, place] of foreseen) {
    const room = truth.get(tick);
    if (!room) continue;
    compared += 1;
    const apart = Math.hypot(place[0] - room[0], place[1] - room[1], place[2] - room[2]);
    // An orb flies 0.3 m a tick: a foresight a tick out of step is caught.
    assert.ok(
      apart < 0.05,
      `tick ${tick}: foreseen ${place.join(', ')} against the room's ${room.join(', ')}: ${apart} m`,
    );
    const drawn = shown.get(tick) ?? place;
    const off = Math.hypot(drawn[0] - room[0], drawn[1] - room[1], drawn[2] - room[2]);
    assert.ok(off < 0.3, `tick ${tick}: drawn ${off} m from the room's`);
  }
  assert.ok(compared >= 10, `compared ${compared} ticks`);
});
