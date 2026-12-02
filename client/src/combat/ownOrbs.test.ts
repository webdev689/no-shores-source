import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import { ASKS } from '../network/gearMessages.ts';
import { LATE, TICK, swordsman } from './animaRoomForTests.ts';
import { OwnOrbs, foreseenOrb, ownLoosings } from './ownOrbs.ts';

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
    const place = own.frame(fighting, [...fighting.spells.spells.values()], TICK).places.get(first.id);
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

/** A Tempest cast with Pursuit set in the Core or not, the room's word 24 ticks late: each own orb the room looses is
 *  drawn leaving the hand within a tick of it and where the room's stands the tick after, no two drawn as one, none
 *  jumping, and no more drawn than it loosed. */
function loosedOnTheBeat(pursuit: boolean): void {
  const { fighting, tick } = swordsman(compiled, 1, { foe: false });
  if (pursuit) {
    fighting.askGear({ kind: ASKS.setCore, column: 1, slot: 0, node: 0 });
    for (let count = 0; count < LATE + 15; count += 1) tick();
  }
  const own = new OwnOrbs();
  let standIn: number | null = null;
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  // Each drawn own orb by the predicted tick it was drawn for; each the room loosed, by the tick and its hand.
  const drawn = new Map<number, { id: number; at: Point }[]>();
  const loosed = new Map<number, { tick: number; at: Point }>();
  // Where the room's word put each of its orbs at each room tick.
  const truth = new Map<string, Point>();
  // The tracks the drawn orbs make: one the room took over keeps its track.
  const track = new Map<number, number>();
  for (let count = 0; count < 150; count += 1) {
    tick({}, { controls: { yaw: count > 60 ? 0.4 : 0 } });
    const said = [...fighting.spells.spells.values()];
    // The Tempest held before the room's word on it, as the drawing stands one in (`SpellLooks.withOwn`).
    const held = (fighting.own?.statuses?.tempest ?? 0) > 0;
    const storm = said.some((spell) => spell.kind === SPELLS.tempest);
    standIn = held && !storm ? (standIn ?? fighting.roomTick) : null;
    if (standIn !== null) {
      const age = fighting.roomTick - standIn;
      const [kind, caster, life] = [SPELLS.tempest, fighting.player, age + 1];
      said.push({ id: -kind, kind, caster, art: 1, at: [0, 0, 0], heads: null, seeks: null, age, life, radius: 0 });
    }
    const { spells, places, handed } = own.frame(fighting, said, TICK);
    for (const [theirs, foreseen] of handed) track.set(theirs, track.get(foreseen) ?? foreseen);
    for (const spell of said) if (spell.kind === SPELLS.orb) truth.set(`${spell.id}:${fighting.roomTick}`, spell.at);
    for (const spell of said)
      if (spell.kind === SPELLS.orb && !loosed.has(spell.id))
        loosed.set(spell.id, { tick: fighting.roomTick - spell.age, at: spell.age === 0 ? spell.at : [NaN, NaN, NaN] });
    const ours = spells.filter((spell) => spell.kind === SPELLS.orb && spell.caster === fighting.player);
    for (const spell of ours) if (!track.has(spell.id)) track.set(spell.id, spell.id);
    const placeOf = (id: number): Point => places.get(id) ?? [NaN, NaN, NaN];
    drawn.set(
      fighting.roomTick + fighting.ticksAhead,
      ours.map((spell) => ({ id: track.get(spell.id) ?? spell.id, at: placeOf(spell.id) })),
    );
  }
  const apart = (one: Point, other: Point) => Math.hypot(one[0] - other[0], one[1] - other[1], one[2] - other[2]);
  let met = 0;
  for (const [id, { tick: loosedAt, at: hand }] of loosed) {
    if (!drawn.has(loosedAt - 1) || Number.isNaN(hand[0])) continue;
    met += 1;
    const ticks = [loosedAt - 1, loosedAt, loosedAt + 1];
    const near = ticks.some((when) => (drawn.get(when) ?? []).some((orb) => apart(orb.at, hand) < 0.5));
    assert.ok(
      near,
      `the room's orb ${id} loosed at ${loosedAt} from ${hand.join(', ')} is drawn leaving the hand then`,
    );
    // The tick after, it flies where the room's does: loosed on the room's own tick, not a tick behind it.
    const after = truth.get(`${id}:${loosedAt + 1}`);
    const onPath = after && (drawn.get(loosedAt + 1) ?? []).some((orb) => apart(orb.at, after) < 0.05);
    assert.ok(onPath, `the room's orb ${id} is drawn where the room has it the tick after its loosing`);
  }
  assert.ok(met >= 3, `orbs met leaving the hand: ${met}`);
  for (const [when, orbs] of drawn) {
    for (const [index, orb] of orbs.entries())
      for (const other of orbs.slice(index + 1))
        assert.ok(apart(orb.at, other.at) > 1, `tick ${when}: two own orbs drawn as one: ${orb.id} and ${other.id}`);
    // A track that goes on goes on from where it was: no jump, and no second orb in its place.
    for (const orb of orbs) {
      const before = drawn.get(when - 1)?.find((other) => other.id === orb.id);
      if (before)
        assert.ok(apart(before.at, orb.at) < 0.6, `tick ${when}: orb ${orb.id} jumped ${apart(before.at, orb.at)} m`);
    }
  }
  // Each track first drawn by a tick the room has since spoken of is one of the room's orbs.
  const first = new Map<number, number>();
  for (const [when, orbs] of drawn)
    for (const orb of orbs) first.set(orb.id, Math.min(first.get(orb.id) ?? when, when));
  const heard = [...first.values()].filter((when) => when <= fighting.roomTick).length;
  assert.ok(heard <= loosed.size, `${heard} own orbs drawn for the room's ${loosed.size}`);
  const beats = [...loosed.values()].map((orb) => orb.tick);
  assert.equal(beats[2]! - beats[1]!, pursuit ? 24 : 30, `the room's beat: ${beats.join(', ')}`);
}

test('each own orb leaves the hand within a tick of the room loosing it, and none is drawn twice', () => {
  loosedOnTheBeat(false);
});

test('with Pursuit, each own orb leaves the hand on its sooner beat, and none is drawn twice', () => {
  loosedOnTheBeat(true);
});

test('an own orb seeks a foe in its path once it has landed, and none still arriving', () => {
  const { fighting, tick, foe } = swordsman(compiled, 1);
  assert.ok(foe !== null, 'a foe ahead');
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  const ownOrb = () =>
    [...fighting.spells.spells.values()].find((spell) => spell.kind === SPELLS.orb && spell.caster === fighting.player);
  for (let count = 0; count < 120 && !ownOrb(); count += 1) tick();
  const orb = ownOrb();
  const kept = fighting.foes.get(foe);
  assert.ok(orb && kept, 'an orb and its foe');
  assert.equal(foreseenOrb(fighting, orb)?.seeks, foe, 'the landed foe sought');
  fighting.foes.set(foe, { ...kept, arrival: { kind: 1, from: 0, drops: 10, lands: 40 } });
  assert.equal(foreseenOrb(fighting, orb)?.seeks, null, 'one still arriving is not');
});

/** The orbs foreseen leaving the hand once the room's every word says the player lies dead, as a death leaves them,
 *  from `after` ticks past the first orb loosed. */
function foreseenDead(after: number): number {
  const { fighting, tick } = swordsman(compiled, 1, { foe: false });
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  const ownOrb = () =>
    [...fighting.spells.spells.values()].some((spell) => spell.kind === SPELLS.orb && spell.caster === fighting.player);
  for (let count = 0; count < 120 && !ownOrb(); count += 1) tick();
  for (let count = 0; count < after; count += 1) tick();
  const heard = fighting.receive.bind(fighting);
  const dead = { kind: 'dead', ticks: 0, fell: false } as const;
  fighting.receive = (snapshot) =>
    heard({
      ...snapshot,
      players: snapshot.players.map((seen) => (seen.player === fighting.player ? { ...seen, standing: dead } : seen)),
    });
  let foreseen = 0;
  for (let count = 0; count < 40; count += 1) {
    tick();
    if (fighting.standing.kind === 'dead') foreseen += ownLoosings(fighting).loosings.length;
  }
  assert.equal(fighting.standing.kind, 'dead', 'the death word heard');
  return foreseen;
}

test("no own orb is foreseen leaving the hand once the room's word says the player is dead", () => {
  // Dying anywhere in a beat: with one inside the page's lead, its inputs replayed on the death word lie dead.
  for (const after of [6, 18]) assert.equal(foreseenDead(after), 0, `dead ${after} ticks after an orb`);
});

test("the own orbs are stepped once a tick: the frames between ask the room's rule nothing more", () => {
  const { fighting, tick } = swordsman(compiled, 1);
  const own = new OwnOrbs();
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  for (let count = 0; count < 100; count += 1) tick();
  const steer = fighting.rules.steerOrb;
  assert.ok(steer, "the rule's door");
  let asked = 0;
  fighting.rules.steerOrb = (orb) => ((asked += 1), steer(orb));
  tick();
  const said = [...fighting.spells.spells.values()];
  own.frame(fighting, said, TICK / 4);
  const first = asked;
  for (let frame = 0; frame < 3; frame += 1) own.frame(fighting, said, TICK / 4);
  assert.ok(first > 0, 'the first frame of a tick steps the orbs');
  assert.equal(asked, first, 'three more frames in the tick step nothing');
});

test('an own orb that meets its foe is spent there and bursts where it is drawn, never flying through it', () => {
  const { fighting, tick, room } = swordsman(compiled, 1, { foe: false });
  tick();
  const own = fighting.own;
  assert.ok(own, 'the player');
  // Under the hand's line, 10 m ahead: each orb seeks it and dives into it.
  const [foeX, foeY] = [own.x + 0.28, own.y - 10];
  const foe = room.standFoe(8, 1, foeX, foeY, Math.PI, 30);
  const orbs = new OwnOrbs();
  let standIn: number | null = null;
  fighting.cast({ spell: SPELLS.tempest, aim: null });
  const track = new Map<number, number>();
  const last = new Map<number, Point>();
  const ended = new Set<number>();
  const whereFoe = new Map<number, readonly [number, number]>();
  const lastSpell = new Map<number, { readonly age: number; readonly life: number }>();
  let beyond = 0;
  let drawn = 0;
  for (let count = 0; count < 150; count += 1) {
    tick();
    const said = [...fighting.spells.spells.values()];
    // The Tempest held before the room's word on it, as the drawing stands one in.
    const held = (fighting.own?.statuses?.tempest ?? 0) > 0 && !said.some((spell) => spell.kind === SPELLS.tempest);
    standIn = held ? (standIn ?? fighting.roomTick) : null;
    if (standIn !== null) {
      const [kind, caster, age] = [SPELLS.tempest, fighting.player, fighting.roomTick - standIn];
      said.push({
        id: -kind,
        kind,
        caster,
        art: 1,
        at: [0, 0, 0],
        heads: null,
        seeks: null,
        age,
        life: age + 1,
        radius: 0,
      });
    }
    const { spells, places, handed } = orbs.frame(fighting, said, TICK);
    for (const [theirs, foreseen] of handed) track.set(theirs, track.get(foreseen) ?? foreseen);
    const ours = spells.filter((spell) => spell.kind === SPELLS.orb && spell.caster === fighting.player);
    const now = new Set<number>();
    for (const spell of ours) {
      const id = track.get(spell.id) ?? spell.id;
      track.set(spell.id, id);
      assert.ok(!ended.has(id), `orb ${id} drawn again after its end`);
      const place = places.get(spell.id);
      if (!place) continue;
      drawn += 1;
      now.add(id);
      last.set(id, place);
      lastSpell.set(id, spell);
      // Past the foe while it lives, as the page keeps it: beyond its far side along the orbs' way north.
      const met = fighting.foes.get(foe)?.view;
      if (met && met.action.kind !== 'dead' && place[1] < met.y - 1 && Math.abs(place[0] - met.x) < 1.5) beyond += 1;
      if (met) whereFoe.set(id, [met.x, met.y]);
    }
    for (const id of last.keys()) if (!now.has(id)) ended.add(id);
  }
  assert.ok(drawn > 50 && ended.size >= 3, `orbs drawn ${drawn} times, ${ended.size} ended`);
  assert.equal(beyond, 0, 'no own orb drawn past its foe');
  // Each ended where it met the foe: at its body, within its reach, drawn ending early, so it bursts.
  for (const id of ended) {
    const spell = lastSpell.get(id);
    assert.ok(spell && spell.age < spell.life - 2, `orb ${id} bursts: ${spell?.age} of ${spell?.life}`);
    const [end, met] = [last.get(id) ?? [NaN, NaN, NaN], whereFoe.get(id) ?? [NaN, NaN]];
    assert.ok(
      Math.hypot(end[0] - met[0], end[1] - met[1]) < 1,
      `orb ${id} ended at ${end.join(', ')} by ${met.join(', ')}`,
    );
  }
});
