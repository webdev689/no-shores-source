import { builtFile } from '../../../server/builtForTests.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SPELLS, type SeenSpell } from '../network/artMessages.ts';
import { STATUS_FLOATS, UNTRIMMED_FLOATS } from '../rules/fighters.ts';
import { MARK_FLOATS } from './marks.ts';
import { Sparks } from './sparks.ts';
import type { SpellEffects } from './spellEffects.ts';
import {
  EYE,
  NONE,
  OTHER,
  OWN,
  type Point,
  TICK,
  coloursIn,
  fightOf,
  lightOf,
  meanHeight,
  nearestTo,
  pointsIn,
  pointsOf,
  spellOf,
  stopsOf,
  withSpells,
} from './spellRig.ts';
import { SpellLooks, castLookOf, elementOfArt, hastedIn, veiledIn } from './spellLooks.ts';
import { BREACH_BELL, BREACH_WATCHER } from './crackReach.ts';
import { BLAZE, facesLeft, lashEnd, lashed, onBody } from './spellPlaces.ts';
import {
  CRACK_KEYS,
  CRACK_TICKS,
  GRIP_REST,
  HOVER_M,
  LASH_REACH_M,
  cracking,
  gripAt,
  inWorld,
} from '../player/animaPoses.ts';
import { CORE_PIXELS, PRONG, STRETCHES, crack, heldCrack } from './lashDrawers.ts';
import { type Where, landed } from './spellDrawers.ts';
import { Lands } from './spellLands.ts';
import { Laid } from './spellPixels.ts';
import { CHEST_M as CHEST, type Frame } from './spellPlaces.ts';
import type { Action } from '../rules/fighters.ts';

test("each Art's spells take its element: Storm's Volt, Divine's Blaze, Shadow's Cosmic", () => {
  assert.equal(elementOfArt(1), 2);
  assert.equal(elementOfArt(2), 1);
  assert.equal(elementOfArt(3), 3);
  assert.equal(elementOfArt(9), 0);
  assert.equal(elementOfArt(undefined), 0);
});

test("Arc Lash's bolts fan through its cone ahead, each within its reach", () => {
  const from: Point = [2, 3, 1.1];
  const bearing = Math.PI / 2;
  const angles = [0, 1, 2, 3, 4].map((bolt) => {
    const end = lashEnd(from, bearing, 7, bolt, 99);
    const apart = Math.hypot(end[0] - from[0], end[1] - from[1]);
    assert.ok(apart <= 7 + 1e-9 && apart >= 7 * 0.75 - 1e-9);
    return Math.atan2(end[0] - from[0], -(end[1] - from[1]));
  });
  for (const angle of angles) assert.ok(Math.abs(angle - bearing) <= (35 * Math.PI) / 180, 'inside the 70° cone');
  assert.ok((angles[0] ?? 0) < (angles[4] ?? 0), 'fanned from one side to the other');
});

test('a picture flying across the view to the left is mirrored; one flying right is not', () => {
  const [eye, place]: Point[] = [
    [0, 10, 0],
    [0, 0, 0],
  ];
  assert.equal(facesLeft(eye, place, [1, 0]), false, 'an eye to the south looking north has the east on its right');
  assert.equal(facesLeft(eye, place, [-1, 0]), true);
});

test("a crack is told by its pace once the lashes are gone, Hasted or not; a weapon's swing is not", () => {
  const swing = (strike: number, end: number) => ({ kind: 'attack', strike, end });
  assert.ok(cracking(0, swing(9, 24)));
  assert.ok(cracking(0, swing(7, 18)), 'Hasted: 9 and 24 ticks at 1.3 times');
  assert.ok(!cracking(0, swing(14, 36)), 'the quickest weapon');
  assert.ok(!cracking(0, swing(11, 28)), 'the quickest weapon, Hasted');
  assert.ok(cracking(100, swing(14, 36)), 'any swing while the lashes are held');
});

test("a lash's grip hangs at the hip at rest, is thrown back over the shoulder as its crack begins, left mirrored", () => {
  assert.deepEqual(gripAt(false, null), GRIP_REST);
  assert.deepEqual(gripAt(true, null), [-GRIP_REST[0], GRIP_REST[1], GRIP_REST[2]], 'the left is the right mirrored');
  assert.deepEqual(
    gripAt(false, { left: false, share: 0.05, lands: 0.375 }),
    CRACK_KEYS[0],
    'thrown back as it begins',
  );
  assert.deepEqual(
    gripAt(false, { left: false, share: 0.4, lands: 0.375 }),
    CRACK_KEYS[2],
    'cracked out as its blow lands',
  );
  assert.deepEqual(
    gripAt(true, { left: false, share: 0.4, lands: 0.375 }),
    [-GRIP_REST[0], GRIP_REST[1], GRIP_REST[2]],
    'the other',
  );
  const [x, y, z] = inWorld([5, 5, 1], 0, [0.3, 0.45, 1.1]);
  assert.ok(Math.abs(x - 5.3) < 1e-9 && Math.abs(y - 4.55) < 1e-9, 'aiming north: right is east, ahead is north');
  assert.ok(Math.abs(z - 2.1) < 1e-9);
});

test("a Charged foe's crackle stands just in front of its figure's card, across it and up it", () => {
  const feet: Point = [0, 0, 0];
  const eye: Point = [0, 10, 1.6];
  const [middle, left, top] = [onBody(feet, eye, 0.5, 0), onBody(feet, eye, 0, 1), onBody(feet, eye, 1, 1)];
  assert.ok(Math.abs(middle[1] - 0.45) < 1e-9 && Math.abs(middle[0]) < 1e-9, 'toward the eye, past the card');
  assert.ok(Math.abs(Math.abs(left[0] - top[0]) - 0.7) < 1e-9, 'a body across');
  assert.ok(Math.abs(top[2] - 1.7) < 1e-9);
});

test("Arc Lash's bolts find the foes in its cone and reach, nearest first", () => {
  const foes = [
    { id: 1, feet: [0, -5, 0] as Point },
    { id: 2, feet: [0, -2, 0] as Point },
    { id: 3, feet: [5, 0, 0] as Point },
    { id: 4, feet: [0, -9, 0] as Point },
  ];
  assert.deepEqual(
    lashed(foes, [0, 0, 1.1], 0, 7).map((foe) => foe.id),
    [2, 1],
  );
});

test("every spell is drawn, each in its element's own stops alone", () => {
  const kinds: [number, number, Partial<SeenSpell>][] = [
    [SPELLS.tempest, 1, {}],
    [SPELLS.quicken, 1, {}],
    [SPELLS.arcLash, 1, { heads: [0, -7, 1] }],
    [SPELLS.sunwell, 2, { radius: 10 }],
    [SPELLS.mend, 2, {}],
    [SPELLS.dawnflare, 2, { heads: [10, 0, 1] }],
    [SPELLS.shadowLashes, 3, {}],
    [SPELLS.duskDaggers, 3, {}],
    [SPELLS.duskDaggers, 3, { age: 0 }],
    [SPELLS.vanish, 3, {}],
    [SPELLS.orb, 1, {}],
    [SPELLS.crack, 3, { heads: [0, -5.5, 1.1], age: 1 }],
  ];
  for (const [kind, art, more] of kinds) {
    const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
    const out = looks.marks(fightOf({ spells: withSpells(spellOf(kind, art, more)), feet: [4, 4, 0] }), EYE, 0, 3);
    assert.ok(out.length > 0, `spell ${kind} lays marks`);
    assert.equal(out.length % MARK_FLOATS, 0);
    const look = elementOfArt(art);
    if (!look) throw new Error('every Art glows');
    const stops = stopsOf(look);
    for (const colour of coloursIn(out)) assert.ok(stops.has(colour), `spell ${kind} keeps to its stops`);
  }
});

test('Dusk Daggers lies as a ring on the ground with its blades whirling over it', () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const out = looks.marks(fightOf({ spells: withSpells(spellOf(SPELLS.duskDaggers, 3)) }), EYE, 0, 3);
  const heights = new Set<number>();
  for (let start = 0; start < out.length; start += MARK_FLOATS) heights.add(Math.round((out[start + 2] ?? 0) * 10));
  assert.ok(heights.has(10), 'on the ground');
  assert.ok(
    [...heights].some((height) => height >= 15),
    'blades over it',
  );
});

test('Dusk Daggers rain in from on high as they land, then whirl at their height', () => {
  const highest = (age: number) => {
    const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
    const out = looks.marks(fightOf({ spells: withSpells(spellOf(SPELLS.duskDaggers, 3, { age })) }), EYE, 0, 3);
    return Math.max(
      ...Array.from({ length: out.length / MARK_FLOATS }, (unused, index) => out[index * MARK_FLOATS + 2] ?? 0),
    );
  };
  assert.ok(highest(0) > highest(30) + 2, `${highest(0)} over ${highest(30)}`);
  assert.ok(highest(30) < 3, 'whirling at about a body high');
});

test('Arc Lash jolts each foe it strikes: a ring at its feet as its bolts reach', () => {
  const nearFeet = (foes: Map<number, object>) => {
    const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
    const spells = withSpells(spellOf(SPELLS.arcLash, 1, { at: [0, 0, 1.1], heads: [0, -7, 1.1], age: 6 }));
    // What a frame's drawers mark is laid from the next.
    looks.marks(fightOf({ spells, foes }), EYE, 0, 3);
    const out = looks.marks(fightOf({ spells, foes }), EYE, TICK, 3 + TICK);
    let count = 0;
    for (let start = 0; start < out.length; start += MARK_FLOATS) {
      const [x, y, z] = [out[start] ?? 0, out[start + 1] ?? 0, out[start + 2] ?? 0];
      const apart = Math.hypot(x - 2, y + 4);
      if (z < 0.1 && apart > 0.4 && apart < 0.7) count++;
    }
    return count;
  };
  const [bare, struck] = [nearFeet(new Map()), nearFeet(new Map([[7, { id: 7, view: { x: 2, y: -4, z: 0 } }]]))];
  assert.ok(struck > bare + 40, `a ring round its feet: ${struck} against ${bare}`);
});

test("the Dawnflare's lane burns: a flame standing on a bed of embers, cooling to char, then gone", () => {
  const lands = new Lands();
  lands.add('lane', [0, -4, 0], BLAZE, 0, { to: [0, -4.6, 0], seed: 5 });
  const burning = (seconds: number) => {
    const [out, ground] = [new Laid(), new Laid()];
    const frame = { clock: seconds, eye: EYE, out, ground } as unknown as Frame;
    const jobs: { far: number; run: () => void }[] = [];
    lands.jobs(frame, jobs);
    for (const job of jobs) job.run();
    const standing = out.values.slice(0, out.length);
    const tall = Array.from(
      { length: standing.length / MARK_FLOATS },
      (unused, index) => standing[index * MARK_FLOATS + 2],
    );
    return {
      up: Math.max(0, ...tall.map((height) => height ?? 0)),
      bed: lightOf(ground.values.slice(0, ground.length)),
    };
  };
  const [young, old] = [burning(0.1), burning(1.4)];
  assert.ok(young.up > 0.4, `a flame stands on it: ${young.up} m`);
  assert.ok(young.bed > 0.25, `a bed of embers under it: ${young.bed}`);
  assert.equal(old.up, 0, 'its flame and embers gone near its end');
  assert.ok(old.bed > 0 && old.bed < young.bed * 0.6, `cooled to char: ${old.bed} against ${young.bed}`);
  assert.equal(burning(1.5).bed, 0, 'gone after its 1.5 s');
});

test('a spell is drawn gliding between its snapshots as the figures glide, never jumping to the newest', () => {
  const flare = (x: number) => spellOf(SPELLS.dawnflare, 2, { at: [x, 0, 1], heads: [10, 0, 1] });
  const eye: Point = [0.5, 1000, 1];
  // Its head: the bird's foremost cells, its trail and the flare it leaves from lying behind it.
  const foremost = (out: readonly number[]) =>
    Math.max(...Array.from({ length: out.length / MARK_FLOATS }, (unused, index) => out[index * MARK_FLOATS] ?? 0));
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const spells = withSpells(flare(0));
  const atFirst = foremost(looks.marks(fightOf({ spells, tick: 100, feet: [50, 50, 0] }), eye, 0, 2));
  const placed: number[] = [];
  for (let tick = 101; tick <= 106; tick++) {
    spells.take([flare(tick - 100)]);
    placed.push(foremost(looks.marks(fightOf({ spells, tick, feet: [50, 50, 0] }), eye, TICK, 2)) - atFirst);
  }
  for (let index = 1; index < placed.length; index++)
    assert.ok((placed[index] ?? 0) >= (placed[index - 1] ?? 0) - 1e-9, 'it moves on, never back');
  const last = placed.at(-1) ?? 0;
  assert.ok(last > 1 && last < 6, `behind the newest, as the figures are: ${last}`);
});

test('spells are drawn no longer once the room stops sending snapshots', () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const fight = fightOf({ spells: withSpells(spellOf(SPELLS.sunwell, 2, { radius: 10 })) });
  assert.ok(looks.marks(fight, EYE, 0.1, 1).length > 0);
  looks.marks(fight, EYE, 0.1, 1.1);
  assert.ok(looks.marks(fight, EYE, 0.1, 1.2).length > 0, 'a moment late');
  assert.equal(looks.marks(fight, EYE, 0.1, 1.3).length, 0, 'past a quarter of a second, gone');
});

test("the Sunwell's sun rides ahead of its caster, high in their view, never over their head", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const well = spellOf(SPELLS.sunwell, 2, { at: [0, 0, 0], radius: 10, age: 60, life: 720 });
  const out = looks.marks(fightOf({ spells: withSpells(well) }), [0, 3, 1.9], 0, 3);
  let highest = { y: 0, z: 0 };
  for (let start = 0; start < out.length; start += MARK_FLOATS)
    if ((out[start + 2] ?? 0) > highest.z) highest = { y: out[start + 1] ?? 0, z: out[start + 2] ?? 0 };
  assert.ok(highest.z > 3.5 && highest.z < 4.5, `the sun stands about 3.5 m up: ${highest.z}`);
  assert.ok(highest.y < -0.8, 'ahead of its caster (north, the way they aim)');
});

test("the Sunwell's ring goes with its caster as the page draws them, never a round trip behind", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const well = spellOf(SPELLS.sunwell, 2, { at: [0, 0, 0], radius: 10, age: 60, life: 720 });
  const out = looks.marks(fightOf({ spells: withSpells(well), feet: [20, 0, 0] }), [20, 14, 3], 0, 3);
  let [west, east] = [Infinity, -Infinity];
  for (let start = 0; start < out.length; start += MARK_FLOATS)
    if ((out[start + 2] ?? 1) < 0.1) [west, east] = [Math.min(west, out[start] ?? 0), Math.max(east, out[start] ?? 0)];
  assert.ok(Math.abs((west + east) / 2 - 20) < 0.5, `its ring round the caster at x 20: ${west} to ${east}`);
});

test("Tempest crackles in its hovering caster's raised hand over a ring of static on the ground below", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const storm = spellOf(SPELLS.tempest, 1, { at: [0, 0, 2.3], age: 60, life: 480 });
  const fight = fightOf({ spells: withSpells(storm), own: { ...NONE, tempest: 400 } });
  const out = looks.marks(fight, EYE, 0, 3);
  const heights: number[] = [];
  for (let start = 0; start < out.length; start += MARK_FLOATS) heights.push(out[start + 2] ?? 0);
  assert.ok(
    heights.some((z) => z < 0.1),
    'static on the ground',
  );
  assert.ok(
    heights.some((z) => z > 2),
    'the storm in the hand, held up by the hover',
  );
  for (const colour of coloursIn(out)) assert.ok(stopsOf(2).has(colour), 'in Volt');
});

test('the Shadow Lashes hang from their caster’s grips at rest and crack out to their reach as the swing lands', () => {
  const marks = (action: Action) => {
    const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
    const lashes = spellOf(SPELLS.shadowLashes, 3, { at: [0, 0, 1.1], age: 60, life: 600 });
    const fight = fightOf({ spells: withSpells(lashes), own: { ...NONE, lashes: 500 }, action });
    return looks.marks(fight, [6, 3, 2], 0, 3);
  };
  const northmost = (out: readonly number[]) => {
    let north = Infinity;
    for (let start = 0; start < out.length; start += MARK_FLOATS) north = Math.min(north, out[start + 1] ?? 0);
    return north;
  };
  const rest = marks({ kind: 'idle' });
  assert.ok(northmost(rest) > -1, 'at rest they trail behind, south of their caster');
  const swing = {
    kind: 'attack',
    stroke: 1,
    elapsed: 10,
    strike: 9,
    end: 24,
    swing: 'plain',
    leftHand: false,
  } as const;
  const cracked = northmost(marks(swing));
  assert.ok(cracked < -(LASH_REACH_M - 0.8), `cracked out north to its reach: ${cracked}`);
  for (const colour of coloursIn(rest)) assert.ok(stopsOf(3).has(colour), 'in Cosmic');
});

test('an orb that ends before its time bursts where it struck; the frame after, its nova is drawn', () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const orb = spellOf(SPELLS.orb, 1, { at: [0, -6, 1.1], age: 40, life: 240 });
  looks.marks(fightOf({ spells: withSpells(orb), tick: 100 }), EYE, TICK, 1);
  const after = looks.marks(fightOf({ spells: withSpells(), tick: 101 }), EYE, TICK, 1 + TICK);
  assert.ok(after.length > 0, 'its nova');
  for (const colour of coloursIn(after)) assert.ok(stopsOf(2).has(colour), 'in Volt');
});

test('Mend bursts in embers the frame it is first seen, and only then', () => {
  const sparks = new Sparks(() => 0.5);
  const looks = new SpellLooks(sparks, () => 0.5);
  const fight = fightOf({ spells: withSpells(spellOf(SPELLS.mend, 2)) });
  looks.marks(fight, EYE, 0, 1);
  const burst = sparks.flying.length;
  assert.ok(burst > 0);
  looks.marks(fight, EYE, 0, 1.1);
  assert.equal(sparks.flying.length, burst);
});

test('a Charged foe crackles, throwing sparks while the fight runs; its arcs are its card’s own', () => {
  const sparks = new Sparks(() => 0.5);
  const looks = new SpellLooks(sparks, () => 0.5);
  const foe = { id: 50, view: { x: 3, y: 0, z: 0 }, statuses: { expose: 0, charge: 60, chargeImmune: 0 } };
  const fight = fightOf({ foes: new Map([[50, foe]]) });
  assert.equal(looks.marks(fight, EYE, 0, 1).length, 0, 'no arcs in the air round it');
  assert.equal(sparks.flying.length, 0, 'none thrown while the fight waits');
  looks.marks(fightOf({ foes: new Map([[50, foe]]), tick: 101 }), EYE, 0.5, 1.5);
  assert.ok(sparks.flying.length > 0);
});

test('a Hasted player leaves no trail as they run, and is known as Hasted, so their figure is lit', () => {
  const hasted = { ...NONE, haste: 300 };
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  // Running a metre each twentieth of a second.
  for (const east of [0, 1, 2])
    assert.equal(looks.marks(fightOf({ own: hasted, feet: [east, 0, 0] }), EYE, 0.05, 1 + east / 20).length, 0);
  const fighter = new Float64Array(UNTRIMMED_FLOATS);
  fighter[UNTRIMMED_FLOATS - STATUS_FLOATS + 3] = 120;
  const others = new Map([[OTHER, { body: { x: 0, y: 0, z: 0, facing: 0 }, fighter }]]);
  assert.equal(hastedIn(fightOf({ others }), OTHER), true, 'another player');
  assert.equal(hastedIn(fightOf({ own: hasted }), OWN), true, 'the player');
  assert.equal(hastedIn(fightOf(), OWN), false);
});

test("a Linked player's motes rise off them", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const out = looks.marks(fightOf({ own: { ...NONE, linked: 100 } }), EYE, 0, 1);
  assert.ok(out.length > 0);
  for (const colour of coloursIn(out)) assert.ok(stopsOf(1).has(colour), 'in Blaze');
});

test("a Linked player's motes rise off them where they hover", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  // Risen: the player's own Tempest holds them from their predicted release on.
  const aloft = fightOf({ own: { ...NONE, linked: 100, tempest: 300 } });
  for (let tick = 100; tick < 120; tick++)
    looks.marks(Object.assign(aloft, { roomTick: tick }), EYE, TICK, tick * TICK);
  // The motes, not the storm the hover holds in the hand.
  const motes = pointsIn(looks.marks(Object.assign(aloft, { roomTick: 120 }), EYE, TICK, 120 * TICK), 1);
  const lowest = Math.min(...motes.map((point) => point[2]));
  assert.ok(motes.length > 0 && lowest > HOVER_M, `the lowest mote ${lowest} m up`);
});

test('a Veiled player is known as one, the player and the others alike', () => {
  const fighter = new Float64Array(UNTRIMMED_FLOATS);
  fighter[UNTRIMMED_FLOATS - STATUS_FLOATS + 5] = 120;
  const others = new Map([[OTHER, { body: { x: 0, y: 0, z: 0, facing: 0 }, fighter }]]);
  assert.equal(veiledIn(fightOf({ others }), OTHER), true);
  assert.equal(veiledIn(fightOf({ others }), OWN), false);
  assert.equal(veiledIn(fightOf({ own: { ...NONE, veiled: 30 } }), OWN), true);
  assert.equal(veiledIn(fightOf(), 77), false, 'no one by that number');
});

test("a player's cast glows in the Art of the last spell of theirs the room sent", () => {
  const spells = withSpells(spellOf(SPELLS.quicken, 1, { caster: OTHER }));
  assert.equal(castLookOf(fightOf({ spells }), OTHER), 2);
  spells.take([]);
  assert.equal(castLookOf(fightOf({ spells }), OTHER), 2, 'kept once the spell has gone');
  assert.equal(castLookOf(fightOf({ spells }), 9), 0, 'none before a spell');
});

test("the player's own Anima takes their screen as it is released: an edge frame and a push in, then quiet", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const fight = fightOf({ spells: withSpells(spellOf(SPELLS.shadowLashes, 3, { age: 2, life: 600 })) });
  looks.marks(fight, EYE, TICK, 1);
  assert.equal(looks.screen.look, 3);
  assert.ok(looks.screen.edge > 0 && looks.screen.edge <= 0.25, 'a faint frame, never a flash');
  assert.ok(looks.screen.push > 0 && looks.screen.push <= 0.05);
  for (let frame = 1; frame <= 20; frame++) looks.marks(fight, EYE, 0, 1 + frame * TICK);
  assert.deepEqual(looks.screen, { look: 0, edge: 0, push: 0, shake: 0 }, 'a third of a second on, quiet');
});

test("an Anima come upon after its cast has no moment; another player's takes no screen", () => {
  const late = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const well = spellOf(SPELLS.sunwell, 2, { age: 300, life: 720, radius: 10 });
  late.marks(fightOf({ spells: withSpells(well) }), EYE, TICK, 1);
  assert.equal(late.screen.look, 0);
  const others = new Map([[OTHER, { body: { x: 3, y: 0, z: 0, facing: 0 }, fighter: null }]]);
  const theirs = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const cast = spellOf(SPELLS.tempest, 1, { caster: OTHER, age: 1 });
  const out = theirs.marks(fightOf({ spells: withSpells(cast), others }), EYE, TICK, 1);
  assert.equal(theirs.screen.look, 0);
  assert.ok(out.length > 0, 'its ring and flourish are seen');
});

test("the player's own Anima cast lays its sigil at their feet as it charges", () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const fight = fightOf({ feet: [0, 0, 0] });
  (fight as unknown as { castSent: { spell: number; tick: number } }).castSent = { spell: SPELLS.sunwell, tick: 100 };
  const out = looks.marks(fight, EYE, TICK, 1);
  assert.ok(out.length > 0);
  for (let start = 0; start < out.length; start += MARK_FLOATS) {
    assert.ok(Math.hypot(out[start] ?? 0, out[start + 1] ?? 0) <= 1.6, 'within 3 m across its feet');
    assert.ok((out[start + 2] ?? 0) < 0.1, 'on the ground');
  }
});

test("Arc Lash's bolts pass a foe still arriving, as the room's spells do, and find it once it has landed", () => {
  const marksWith = (foes: Map<number, object>) => {
    const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
    const spells = withSpells(spellOf(SPELLS.arcLash, 1, { heads: [0, -7, 1] }));
    return looks.marks(fightOf({ spells, foes }), EYE, 0, 3);
  };
  const foe = { id: 7, view: { x: 0, y: -3, z: 0 } };
  const arriving = { ...foe, arrival: { kind: 1, from: 1, drops: 50, lands: 200 } };
  assert.deepEqual(marksWith(new Map([[7, arriving]])), marksWith(new Map()));
  assert.notDeepEqual(marksWith(new Map([[7, foe]])), marksWith(new Map()), 'a landed foe is found');
});

test('the own lash lands at once where its predicted crack strikes, never on an earlier crack’s foe', () => {
  const crackAt = (elapsed: number) =>
    ({ kind: 'attack', stroke: 1, elapsed, strike: 9, end: 24, swing: 'plain', leftHand: false }) as const;
  const foe = (id: number, x: number, y: number, side = 'foes') => ({
    id,
    view: { x, y, z: 0, side, action: { kind: 'idle' } },
  });
  // Aimed north: one foe 3 m ahead, another 45° off to the east, both in the cone and the reach.
  // A crewman on the players' side stands dead ahead, nearer the aim than either: no lash lands on an ally.
  const foes = new Map([
    [49, foe(49, 0, -2, 'players')],
    [50, foe(50, 0.3, -3)],
    [51, foe(51, 3, -3)],
  ]);
  const lashes = spellOf(SPELLS.shadowLashes, 3, { at: [0, 0, 1.1], age: 60, life: 600 });
  const marks = (...cracks: SeenSpell[]) => {
    const own = { ...NONE, lashes: 500 };
    const fight = fightOf({ spells: withSpells(lashes, ...cracks), own, action: crackAt(11), foes });
    return new SpellLooks(new Sparks(() => 0.5), () => 0.5).marks(fight, [6, 3, 2], 0, 3);
  };
  const chestOf = (x: number, y: number): Point => [x, y, CHEST];
  // The room's word on the crack before, 20 ticks old, struck the other foe: this crack's blow landed 2 ticks ago.
  const earlier = spellOf(SPELLS.crack, 3, { id: 70, age: 20, life: 15, seeks: 51 });
  const predicted = marks(earlier);
  // At its forked tip, the prongs 0.4 m either side.
  assert.ok(nearestTo(predicted, chestOf(0.3, -3)) < 0.45, 'out to the foe nearest the aim, at once');
  assert.ok(nearestTo(predicted, chestOf(3, -3)) > 0.5, "not the earlier crack's foe");
  // The room's word on this very crack corrects it where it differs.
  const said = marks(earlier, spellOf(SPELLS.crack, 3, { id: 71, age: 1, life: 15, seeks: 51 }));
  assert.ok(nearestTo(said, chestOf(3, -3)) < 0.45, "the room's word on this crack");
});

test("the own lash's predicted foe is the room's: none it passes by, and on a tie the first by number", () => {
  const crackAt = {
    kind: 'attack',
    stroke: 1,
    elapsed: 11,
    strike: 9,
    end: 24,
    swing: 'plain',
    leftHand: false,
  } as const;
  const foe = (id: number, x: number, y: number, type = 1) => ({
    id,
    type,
    view: { x, y, z: 0, side: 'foes', action: { kind: 'idle' } },
  });
  // Aimed north. Dead ahead stand a Breach's bell and its Watcher, a crewman who gave up, and one across a boss's
  // ring; 45 degrees off either side, two foes alike, the higher numbered met first.
  const foes = new Map([
    [40, foe(40, 0, -3, 46)],
    [41, foe(41, 0, -3.5, 41)],
    [42, foe(42, 0.1, -4)],
    [43, foe(43, 0, -5)],
    [61, foe(61, 2, -2)],
    [60, foe(60, -2, -2)],
  ]);
  const lashes = spellOf(SPELLS.shadowLashes, 3, { at: [0, 0, 1.1], age: 60, life: 600 });
  const fight = fightOf({ spells: withSpells(lashes), own: { ...NONE, lashes: 500 }, action: crackAt, foes });
  Object.assign(fight, { inBreach: true, spared: new Set([42]), bossRing: [0, 0, 4.6] });
  const marks = new SpellLooks(new Sparks(() => 0.5), () => 0.5).marks(fight, [6, 3, 2], 0, 3);
  assert.ok(nearestTo(marks, [-2, -2, CHEST]) < 0.45, 'out to the first of the two alike');
  for (const [x, y] of [
    [0, -3],
    [0, -3.5],
    [0.1, -4],
    [0, -5],
    [2, -2],
  ] as const)
    assert.ok(nearestTo(marks, [x, y, CHEST]) > 0.3, `not to the foe at ${x}, ${y}`);
});

test('a lash tapers in steps from the hand to its prongs, its running light a figure pixel across', () => {
  let [glow, body] = [Infinity, Infinity];
  for (const stretch of [...STRETCHES, PRONG]) {
    assert.ok(stretch.glow <= glow && stretch.body <= body, 'never wider further from the hand');
    assert.ok(stretch.glow > stretch.body && stretch.body >= 1, 'its glow wider than its body of dusk');
    [glow, body] = [stretch.glow, stretch.body];
  }
  assert.ok(STRETCHES[0].body > PRONG.body, 'wider at the hand than at the prongs');
  assert.equal(CORE_PIXELS, 1);
});

test("a crack's poses are held as a figure's frames: four winding up, the blow until it follows through, three back", () => {
  for (const [strike, end] of [CRACK_TICKS, [7, 18]]) {
    const lands = strike / end;
    const poses: number[] = [];
    for (let tick = 0; tick <= end * 8; tick++) {
      const { now, before } = heldCrack({ left: false, share: tick / (end * 8), lands });
      if (poses.at(-1) !== now.share) {
        assert.ok(now.share >= (poses.at(-1) ?? 0), 'never back to an earlier pose');
        assert.equal(before === null, poses.length === 0, 'a pose before it from the second on');
        poses.push(now.share);
      }
    }
    assert.equal(poses.length, 8, `poses of a ${strike}/${end} crack: ${poses.join(', ')}`);
    assert.equal(poses[4], lands, 'the blow held');
  }
});

test("the Shadow Lashes' look holds a twelfth of a second at a time, in Cosmic, cracking or not", () => {
  const swing = { kind: 'attack', stroke: 1, elapsed: 5, strike: 9, end: 24, swing: 'plain', leftHand: false } as const;
  for (const action of [{ kind: 'idle' } as const, swing]) {
    const marksAt = (clock: number) => {
      const lashes = spellOf(SPELLS.shadowLashes, 3, { at: [0, 0, 1.1], age: 60, life: 600 });
      const fight = fightOf({ spells: withSpells(lashes), own: { ...NONE, lashes: 500 }, action });
      return new SpellLooks(new Sparks(() => 0.5), () => 0.5).marks(fight, [6, 3, 2], 0, clock);
    };
    const held = marksAt(3 + 0.1 / 12);
    assert.deepEqual(marksAt(3 + 0.9 / 12), held, 'the same within a twelfth of a second');
    assert.notDeepEqual(marksAt(3 + 1.1 / 12), held, 'stepped the twelfth after');
    for (const colour of coloursIn(held)) assert.ok(stopsOf(3).has(colour), `in Cosmic: ${colour}`);
  }
});

test('through the caster’s own eyes a lash flung back over the shoulder never passes behind the eye', () => {
  const swing = { kind: 'attack', stroke: 1, elapsed: 1, strike: 9, end: 24, swing: 'plain', leftHand: false } as const;
  const lashes = spellOf(SPELLS.shadowLashes, 3, { at: [0, 0, 1.1], age: 60, life: 600 });
  const fight = fightOf({ spells: withSpells(lashes), own: { ...NONE, lashes: 500 }, action: swing });
  // The eye at the head, aimed north; the fists half a metre ahead of it.
  const eye: Point = [0, 0, 1.6];
  const fists: readonly [Point, Point] = [
    [-0.2, -0.5, 1.3],
    [0.2, -0.5, 1.3],
  ];
  const out = new SpellLooks(new Sparks(() => 0.5), () => 0.5).marks(fight, eye, 0, 3, null, {
    hands: fists,
    firstPerson: true,
  });
  assert.ok(out.length > 0);
  for (let start = 0; start < out.length; start += MARK_FLOATS)
    assert.ok((out[start + 1] ?? 0) <= -0.3, `every joint ahead of the eye: ${out[start + 1]}`);
});

test('Arc Lash cast aloft leaves the caster’s chest up where a Tempest holds the figure', () => {
  const lash = spellOf(SPELLS.arcLash, 1, { at: [0, 0, CHEST], heads: [0, -7, CHEST], age: 3, life: 30, radius: 7 });
  const marksOf = (...spells: SeenSpell[]) => {
    const aloft = fightOf({ spells: withSpells(...spells), own: { ...NONE, tempest: 300 } });
    const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
    // Risen: the player's own Tempest holds them from their predicted release on.
    for (let tick = 100; tick < 120; tick++) looks.marks(Object.assign(aloft, { roomTick: tick }), EYE, 0, tick * TICK);
    return pointsOf(looks.marks(Object.assign(aloft, { roomTick: 120 }), EYE, 0, 120 * TICK));
  };
  // The lash's own, not the storm's the hover holds in the hand.
  const storm = new Set(marksOf().map((point) => point.join(',')));
  const out = marksOf(lash).filter((point) => !storm.has(point.join(',')));
  const nearest = (to: Point) =>
    Math.min(...out.map((point) => Math.hypot(...point.map((axis, index) => axis - (to[index] ?? 0)))));
  assert.ok(nearest([0, 0, CHEST + HOVER_M]) < 0.3, 'from the chest aloft');
  assert.ok(nearest([0, 0, CHEST]) > 0.6, 'not from the ground beneath');
});

test('the storm’s closing pop is at the settled hand, not a hover’s height over it', () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const storm = spellOf(SPELLS.tempest, 1, { at: [0, -0.55, 1.35 + HOVER_M], age: 470, life: 480 });
  looks.marks(fightOf({ spells: withSpells(storm), tick: 100 }), EYE, TICK, 1);
  const after = looks.marks(fightOf({ spells: withSpells(), tick: 101 }), EYE, TICK, 1 + TICK);
  assert.ok(after.length > 0, 'its pop');
  assert.ok(Math.abs(meanHeight(after) - 1.35) < 0.15, `at the hand as the figure has settled: ${meanHeight(after)}`);
});

test('the own storm pops where its ball was last drawn as the page lands its caster, and not again as the room ends', () => {
  const looks = new SpellLooks(new Sparks(() => 0.5), () => 0.5);
  const storm = (age: number) => spellOf(SPELLS.tempest, 1, { at: [0, -0.55, 1.35 + HOVER_M], age, life: 480 });
  const pops = () =>
    (looks as unknown as { lands: { all: { kind: string; at: Point }[] } }).lands.all.filter(
      (land) => land.kind === 'pop',
    );
  let tick = 100;
  const frame = (spells: SpellEffects, tempest: number) =>
    looks.marks(fightOf({ spells, own: { ...NONE, tempest }, tick }), EYE, TICK, 1 + (tick++ - 100) * TICK);
  for (let count = 0; count < 30; count++) frame(withSpells(storm(400 + count)), 60);
  // The page's own Tempest runs out a prediction's lead before the room's storm does.
  frame(withSpells(storm(430)), 0);
  assert.equal(pops().length, 1, 'it pops as the caster lands');
  assert.ok((pops()[0]?.at[2] ?? 0) > 2, `where the ball was, held up by the hover: ${pops()[0]?.at[2]}`);
  frame(withSpells(), 0);
  assert.equal(pops().length, 1, 'and not again as the room lets it go');
});

test("a crack's struck foe has one star, where the hit lands; a crack striking nothing flashes its own", () => {
  const kinds: string[] = [];
  const lands = { add: (kind: string) => kinds.push(kind) } as unknown as Lands;
  const frame = { foes: [{ id: 50, feet: [0, -3, 0] }], eye: EYE, clock: 1, out: new Laid(), sparks: new Sparks() };
  const struck = spellOf(SPELLS.crack, 3, { seeks: 50, heads: [0, -4, 1.1], age: 0 });
  crack(frame as unknown as Frame, struck, { at: [0, 0, 1], first: true } as unknown as Where, lands);
  landed(frame as unknown as Frame, new Set([SPELLS.crack]), [0, -3, 0], 3, lands);
  assert.deepEqual(kinds, ['impact'], 'one star');
  kinds.length = 0;
  crack(
    frame as unknown as Frame,
    { ...struck, seeks: null },
    { at: [0, 0, 1], first: true } as unknown as Where,
    lands,
  );
  assert.deepEqual(kinds, ['impact'], 'its own where it struck nothing');
});

test("the page's copies of a crack's pace and the Breach's bell and Watcher are the room's own", () => {
  // Written by `cargo test -p room` (public/page_numbers_tests.rs): combat's LASH_TICKS, the foes' BELL and IDOL.
  const written = JSON.parse(
    readFileSync(builtFile(new URL('../../../target/protocol/room-numbers.json', import.meta.url)), 'utf8'),
  ) as { crackTicks: number[]; breachBell: number; breachWatcher: number };
  assert.deepEqual([...CRACK_TICKS], written.crackTicks);
  assert.deepEqual([BREACH_BELL, BREACH_WATCHER], [written.breachBell, written.breachWatcher]);
});
