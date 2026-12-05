import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPELLS, type SeenSpell } from '../network/artMessages.ts';
import { HOVER_M, LASH_HALF_CONE, LASH_REACH_M, RAISED_HAND, gripAt, inWorld } from '../player/animaPoses.ts';
import { FIELD_OF_VIEW } from '../editor/orbit.ts';
import type { Action } from '../rules/fighters.ts';
import { PLATE_OVER_M } from './plateSight.ts';
import { BOSS_RANK, rankSize } from '../rules/roster.ts';
import { Sparks } from './sparks.ts';
import { type Drawn, SpellLooks } from './spellLooks.ts';
import { CHEST_M } from './spellPlaces.ts';
import { SMEARED } from './lashDrawers.ts';
import { MARK_FLOATS } from './marks.ts';
import {
  EYE,
  NONE,
  OWN,
  type Point,
  TICK,
  fightOf,
  nearestTo,
  pointsIn,
  pointsOf,
  spellOf,
  withSpells,
} from './spellRig.ts';

/** Every land a look lays from now on: its kind and where. */
function landsOf(looks: SpellLooks): { kind: string; at: Point }[] {
  const added: { kind: string; at: Point }[] = [];
  const lands = (looks as unknown as { lands: { add: (kind: string, at: Point, ...more: unknown[]) => void } }).lands;
  const add = lands.add.bind(lands);
  lands.add = (kind, place, ...more) => {
    added.push({ kind, at: place });
    add(kind, place, ...more);
  };
  return added;
}

const looksOf = () => new SpellLooks(new Sparks(() => 0.5), () => 0.5);
const storm = (more: Partial<SeenSpell> = {}) =>
  spellOf(SPELLS.tempest, 1, { id: 30, at: [0, -0.55, 2.55], age: 60, life: 480, ...more });
const lashes = (more: Partial<SeenSpell> = {}) =>
  spellOf(SPELLS.shadowLashes, 3, { id: 31, at: [0, 0, 1.1], age: 60, life: 600, ...more });
/** The player's own raised hand over `feet` aiming north, `up` metres aloft. */
const raised = (feet: Point, up: number): Point => {
  const hand = inWorld(feet, 0, RAISED_HAND);
  return [hand[0], hand[1], hand[2] + up];
};

test('through a close or steep third-person camera the own storm still crackles in the hand: only first person hides it', () => {
  const fight = fightOf({ spells: withSpells(storm()), own: { ...NONE, tempest: 400 } });
  // The boom pulled in by a wall, pitched steeply down: the eye half a metre across from the feet.
  const eye: Point = [0, 0.5, 3.5];
  const looks = looksOf();
  const third = looks.marks(fight, eye, 0, 3, null, { firstPerson: false });
  assert.ok(nearestTo(third, raised([0, 0, 0], HOVER_M)) < 0.15, 'the ball in the raised hand');
  const first = looksOf().marks(fight, eye, 0, 3, null, { firstPerson: true });
  assert.ok(nearestTo(first, raised([0, 0, 0], HOVER_M)) > 0.5, 'through their own eyes, the first person’s hand');
});

test('before the forge points come the own storm stands in the predicted body’s raised hand, not the room’s lagging one', () => {
  // The room still has the caster two metres back, where they stood a round trip ago.
  const fight = fightOf({ spells: withSpells(storm({ at: [2, -0.55, 2.55] })), own: { ...NONE, tempest: 400 } });
  const out = looksOf().marks(fight, EYE, 0, 3);
  assert.ok(nearestTo(out, raised([0, 0, 0], HOVER_M)) < 0.15, 'at the predicted hand');
  assert.ok(nearestTo(out, [2, -0.55, 2.55]) > 0.5, 'not at the room’s');
});

test('the own lashes end as the page ends them, in smoke at the grips, and the room’s end adds nothing', () => {
  const looks = looksOf();
  const added = landsOf(looks);
  const fight = fightOf({ spells: withSpells(lashes({ age: 560 })), own: { ...NONE, lashes: 40 } });
  looks.marks(fight, EYE, TICK, 1);
  added.length = 0;
  // The page's own Shadow Lashes run out a prediction's lead before the room's.
  Object.assign(fight, fightOf({ spells: withSpells(lashes({ age: 561 })), own: NONE, tick: 101 }));
  const ended = looks.marks(fight, EYE, TICK, 1 + TICK);
  const grips = [true, false].map((left) => inWorld([0, 0, 0], 0, gripAt(left, null)));
  for (const grip of grips) assert.ok(nearestTo(ended, grip) > 0.3, 'no lash drawn on from the grip');
  const smoke = added.filter((land) => land.kind === 'smoke');
  assert.equal(smoke.length, 2, 'a puff of smoke a hand');
  for (const grip of grips)
    assert.ok(
      smoke.some(({ at }) => Math.hypot(at[0] - grip[0], at[1] - grip[1], at[2] - grip[2]) < 0.05),
      'at the grip',
    );
  added.length = 0;
  Object.assign(fight, fightOf({ spells: withSpells(), own: NONE, tick: 102 }));
  looks.marks(fight, EYE, TICK, 1 + 2 * TICK);
  assert.deepEqual(added, [], 'nothing more as the room lets them go');
});

test('the own lashes are drawn from the page’s own start, a lead before the room’s word, and start once', () => {
  const looks = looksOf();
  const added = landsOf(looks);
  const fight = fightOf({ spells: withSpells(), own: { ...NONE, lashes: 600 } });
  const early = looks.marks(fight, EYE, TICK, 1);
  const grip = inWorld([0, 0, 0], 0, gripAt(false, null));
  assert.ok(nearestTo(early, grip) < 0.1, 'the lashes in the hands at once');
  assert.equal(added.filter((land) => land.kind === 'smoke').length, 2, 'rising in smoke');
  added.length = 0;
  Object.assign(fight, fightOf({ spells: withSpells(lashes({ age: 2 })), own: { ...NONE, lashes: 590 }, tick: 110 }));
  looks.marks(fight, EYE, TICK, 1 + 10 * TICK);
  assert.deepEqual(
    added.filter((land) => land.kind === 'smoke'),
    [],
    'no second start as the room’s word comes',
  );
});

test('the own resting lashes trail behind the way the figure runs, not behind the look', () => {
  // Aiming north, running east.
  const fight = fightOf({ spells: withSpells(lashes()), own: { ...NONE, lashes: 500 } });
  const figures = new Map([[OWN, { feet: [0, 0, 0] as const, anim: 'run', flip: false, facing: Math.PI / 2 }]]);
  const drawn: Drawn = { foes: new Map(), others: new Map(), figures };
  const points = pointsOf(looksOf().marks(fight, [0, 10, 3], 0, 3, drawn));
  const west = Math.min(...points.map((point) => point[0]));
  const south = Math.max(...points.map((point) => point[1]));
  assert.ok(west < -1.5, `trailing west, behind the run: ${west}`);
  assert.ok(south < 1, `not south, behind the look: ${south}`);
});

test('the lashes’ release puffs once a hand, at the grips the lashes are drawn from', () => {
  const looks = looksOf();
  const added = landsOf(looks);
  const others = new Map([[2, { body: { x: 0, y: 0, z: 0, facing: 0 }, fighter: null }]]);
  const out = looks.marks(fightOf({ spells: withSpells(lashes({ caster: 2, age: 1 })), others }), EYE, TICK, 1);
  const smoke = added.filter((land) => land.kind === 'smoke');
  assert.equal(smoke.length, 2, 'one a hand');
  for (const { at } of smoke) assert.ok(nearestTo(out, at) < 0.1, 'where a lash leaves the hand');
});

test('an Anima come upon long after its cast starts without its arrival’s pop, smoke or burst', () => {
  for (const spell of [storm({ caster: 2, age: 300 }), lashes({ caster: 2, age: 300 })]) {
    const sparks = new Sparks(() => 0.5);
    const looks = new SpellLooks(sparks, () => 0.5);
    const added = landsOf(looks);
    const others = new Map([[2, { body: { x: 3, y: 0, z: 0, facing: 0 }, fighter: null }]]);
    looks.marks(fightOf({ spells: withSpells(spell), others }), EYE, 0, 1);
    assert.deepEqual(
      added.filter((land) => land.kind !== 'zap'),
      [],
      `spell ${spell.kind} arrives quietly`,
    );
  }
  const well = spellOf(SPELLS.sunwell, 2, { caster: 2, age: 300, life: 720, radius: 4 });
  const sparks = new Sparks(() => 0.5);
  const others = new Map([[2, { body: { x: 3, y: 0, z: 0, facing: 0 }, fighter: null }]]);
  new SpellLooks(sparks, () => 0.5).marks(fightOf({ spells: withSpells(well), others }), EYE, 0, 1);
  assert.equal(sparks.flying.length, 0, 'no sun bursting');
});

const crackAt = (elapsed: number): Action =>
  ({ kind: 'attack', stroke: 1, elapsed, strike: 9, end: 24, swing: 'plain', leftHand: false }) as const;
const foeAt = (id: number, x: number, y: number) => ({
  id,
  view: { x, y, z: 0, side: 'foes', action: { kind: 'idle' } },
});

test('the own crack keeps the foe and the aim it had at its blow, however the look turns after', () => {
  // A foe ahead to the north, another to the east.
  const foes = new Map([
    [50, foeAt(50, 0, -3)],
    [51, foeAt(51, 3, 0)],
  ]);
  const own = { ...NONE, lashes: 500 };
  const looks = looksOf();
  const fight = fightOf({ spells: withSpells(lashes()), own, action: crackAt(9), foes });
  looks.marks(fight, [6, 3, 2], TICK, 1);
  Object.assign(fight, fightOf({ spells: withSpells(lashes()), own, action: crackAt(11), foes, aim: Math.PI / 2 }));
  const turned = looks.marks(fight, [6, 3, 2], TICK, 1 + 2 * TICK);
  // Its forked tip there, the prongs 0.4 m either side.
  assert.ok(nearestTo(turned, [0, -3, CHEST_M]) < 0.45, 'out to the foe it struck');
  assert.ok(nearestTo(turned, [3, 0, CHEST_M]) > 0.5, 'not the one the look turned to');
  // Striking none, it reaches out along the aim it had.
  const missed = looksOf();
  const empty = fightOf({ spells: withSpells(lashes()), own, action: crackAt(9) });
  missed.marks(empty, [6, 3, 2], TICK, 1);
  Object.assign(empty, fightOf({ spells: withSpells(lashes()), own, action: crackAt(11), aim: Math.PI / 2 }));
  const reached = missed.marks(empty, [6, 3, 2], TICK, 1 + 2 * TICK);
  assert.ok(nearestTo(reached, [0, -LASH_REACH_M, CHEST_M]) < 0.45, 'out to its reach to the north');
  assert.ok(nearestTo(reached, [LASH_REACH_M, 0, CHEST_M]) > 0.5, 'not to the east');
});

test('a long lead never lends the own lash the previous crack’s foe', () => {
  // Two foes ahead; the room's word on the first crack, 30 ticks behind, says it struck the farther one (come a little
  // late, past its own flash there).
  const foes = new Map([
    [50, foeAt(50, 0.3, -3)],
    [51, foeAt(51, 1.5, -3)],
  ]);
  const own = { ...NONE, lashes: 500 };
  const looks = looksOf();
  const fight = fightOf({ spells: withSpells(lashes()), own, foes });
  let out: number[] = [];
  for (let predicted = 0; predicted <= 39; predicted++) {
    const action = crackAt(predicted < 24 ? predicted : predicted - 24);
    const tick = 1000 + predicted - 30;
    const word = predicted >= 39 ? [spellOf(SPELLS.crack, 3, { id: 70, age: 4, life: 15, seeks: 51 })] : [];
    Object.assign(fight, fightOf({ spells: withSpells(lashes(), ...word), own, action, foes, tick }));
    out = looks.marks(fight, [6, 3, 2], TICK, 1 + predicted * TICK);
  }
  // Four ticks past its blow, the lash is falling back from its foe.
  const [struck, last] = [nearestTo(out, [0.3, -3, CHEST_M]), nearestTo(out, [1.5, -3, CHEST_M])];
  assert.ok(struck < 0.6 && last > struck + 0.3, `out to the foe this crack struck: ${struck} against ${last}`);
});

test('through the caster’s own eyes an orb leaving the hand is drawn small near the eye, as the pops are', () => {
  const fists: readonly [Point, Point] = [
    [-0.2, -0.5, 1.3],
    [0.2, -0.5, 1.3],
  ];
  const orb = spellOf(SPELLS.orb, 1, { id: 40, at: [0.2, -0.6, 1.3], age: 0, life: 240 });
  const marksOf = (...spells: SeenSpell[]) =>
    pointsOf(
      looksOf().marks(
        fightOf({ spells: withSpells(storm(), ...spells), own: { ...NONE, tempest: 400 } }),
        [0, 0, 1.6],
        0,
        3,
        null,
        {
          hands: fists,
          firstPerson: true,
        },
      ),
    );
  // The orb's own, not the storm's in the hand it leaves.
  const storms = new Set(marksOf().map((point) => point.join(',')));
  const near = marksOf(orb)
    .filter((point) => !storms.has(point.join(',')))
    .filter((point) => Math.hypot(point[0] - 0.2, point[1] + 0.5, point[2] - 1.3) < 0.5);
  assert.ok(near.length > 0, 'drawn');
  const wide = Math.max(...near.map((point) => Math.hypot(point[0] - 0.2, point[1] + 0.5, point[2] - 1.3)));
  assert.ok(wide < 0.08, `a fist's size at most: ${wide}`);
});

test('the resting lashes lie on the ground beneath them, down a slope as up it', () => {
  const fight = fightOf({ spells: withSpells(lashes()), own: { ...NONE, lashes: 500 } });
  // The ground falls a metre for every two to the south, behind the caster.
  const groundAt = (_east: number, y: number) => -y / 2;
  const points = pointsOf(looksOf().marks(fight, [6, 3, 2], 0, 3, null, { groundAt }));
  const tips = points.filter((point) => point[1] > 1.8);
  assert.ok(tips.length > 0);
  for (const [x, y, z] of tips) assert.ok(Math.abs(z - groundAt(x, y)) < 0.15, `on the ground: ${z} at ${y}`);
});

test('Mend, Vanish and the Dawnflare cast aloft are laid up where the figure hangs', () => {
  for (const kind of [SPELLS.mend, SPELLS.vanish, SPELLS.dawnflare]) {
    const spell = spellOf(kind, kind === SPELLS.vanish ? 3 : 2, { at: [0, 0, CHEST_M], heads: [0, -9, CHEST_M] });
    const heightOf = (tempest: number) => {
      const looks = looksOf();
      const fight = fightOf({ own: { ...NONE, tempest } });
      // Risen: the player's own Tempest holds them from their predicted release on; then the spell is cast.
      for (let tick = 100; tick < 120; tick++)
        looks.marks(Object.assign(fight, { roomTick: tick }), EYE, 0, tick * TICK);
      const cast = { roomTick: 120, spells: withSpells(spell) };
      looks.marks(Object.assign(fight, cast), EYE, 0, 120 * TICK);
      const out = looks.marks(Object.assign(fight, { roomTick: 121 }), EYE, 0, 121 * TICK);
      // Its own, not the storm's in the hand.
      const points = pointsIn(out, kind === SPELLS.vanish ? 3 : 1);
      return points.reduce((sum, point) => sum + point[2], 0) / Math.max(1, points.length);
    };
    const rise = heightOf(300) - heightOf(0);
    assert.ok(Math.abs(rise - HOVER_M) < 0.1, `spell ${kind} up by the hover: ${rise}`);
  }
});

test('the orb’s diamond stands clear over its foe’s plate, whatever the foe’s height', () => {
  // The plate and its clearance at their tallest, on the smallest screen the hud lays them on (pixels).
  const [PLATE_PX, SCREEN_PX] = [60, 720];
  for (const rank of [0, BOSS_RANK]) {
    const foes = new Map([[50, { id: 50, rank, type: 1, view: { x: 0, y: -6, z: 0 } }]]);
    const orb = spellOf(SPELLS.orb, 1, { id: 40, at: [0, -1, 1.3], age: 30, life: 240, seeks: 50 });
    const fight = fightOf({ spells: withSpells(orb), foes, feet: [9, 9, 0] });
    const eye: Point = [0, 6, 1.6];
    const out = pointsOf(looksOf().marks(fight, eye, 0, 3)).filter((point) => Math.abs(point[1] + 6) < 0.3);
    const lowest = Math.min(...out.map((point) => point[2]));
    const size = rankSize(rank);
    const metresPerPixel = (2 * 12 * Math.tan(FIELD_OF_VIEW / 2)) / SCREEN_PX;
    const plateTop = PLATE_OVER_M * size + PLATE_PX * metresPerPixel;
    assert.ok(lowest > plateTop, `rank ${rank}: the diamond's foot ${lowest} m over the plate's top ${plateTop} m`);
  }
});

test('in first person a crack reads out from the knuckles to its reach through the swing, never a loop at the fist', () => {
  const fists: readonly [Point, Point] = [
    [-0.2, -0.5, 1.3],
    [0.2, -0.5, 1.3],
  ];
  const fight = fightOf({ spells: withSpells(lashes()), own: { ...NONE, lashes: 500 }, action: crackAt(5) });
  const marks = looksOf().marks(fight, [0, 0, 1.6], 0, 3, null, { hands: fists, firstPerson: true });
  // The right hand's, cracking; the left's lies at rest, ahead and to its left.
  const out = pointsOf(marks).filter((point) => point[0] > -0.05);
  const farthest = Math.max(...out.map((point) => -point[1]));
  assert.ok(farthest > LASH_REACH_M / 2, `mid-swing, the lash reaches out ahead: ${farthest} m`);
  for (const point of out) assert.ok(point[2] < 3.2, `and stays in the view: ${point[2]}`);
});

test("another player's orb draws no diamond over its foe: only the player's own orbs show theirs", () => {
  const foes = new Map([[50, { id: 50, rank: 0, type: 1, view: { x: 0, y: -6, z: 0 } }]]);
  const orb = spellOf(SPELLS.orb, 1, { id: 40, at: [0, -1, 1.3], age: 30, life: 240, seeks: 50, caster: 2 });
  const others = new Map([[2, { body: { x: 9, y: 9, z: 0, facing: 0 }, fighter: null }]]);
  const out = pointsOf(looksOf().marks(fightOf({ spells: withSpells(orb), foes, others }), [0, 6, 1.6], 0, 3));
  assert.equal(out.filter((point) => Math.abs(point[1] + 6) < 0.3 && point[2] > 1.5).length, 0);
});

/** The own lashes' marks, the player aiming north at the origin, with `action`, seen from `eye`, in `view`. */
const lashMarks = (action: Action, eye: Point = [6, 3, 2], view = {}, more: Partial<SeenSpell> = {}) =>
  pointsOf(
    looksOf().marks(
      fightOf({ spells: withSpells(lashes(more)), own: { ...NONE, lashes: 500 }, action }),
      eye,
      0,
      3,
      null,
      view,
    ),
  );
/** The own lashes' marks as `lashMarks` lays them, less the afterimage the pose before leaves. */
const lashOnly = (action: Action) => {
  const out = looksOf().marks(
    fightOf({ spells: withSpells(lashes()), own: { ...NONE, lashes: 500 }, action }),
    [6, 3, 2],
    0,
    3,
  );
  return pointsOf(out).filter((_point, vertex) => Math.abs((out[vertex * MARK_FLOATS + 6] ?? 0) - SMEARED) > 1e-6);
};
/** How far `point` stands to the right of the upright plane through the origin along the aim north. */
const across = (point: Point) => point[0];

test('a crack rolls out from the hand as a wave, its tip snapping onto the line last, on the blow', () => {
  const grip = inWorld([0, 0, 0], 0, gripAt(false, { left: false, share: 8 / 24, lands: 9 / 24 }));
  const tip: Point = [0, -LASH_REACH_M, CHEST_M];
  // A tick before the blow: the lash near the hand lies on the line out to the tip, the tip not yet.
  const before = lashOnly(crackAt(8)).filter((point) => point[0] > 0.1);
  const onLine = (point: Point) => {
    const along = Math.max(0, Math.min(1, (grip[1] - point[1]) / (grip[1] - tip[1])));
    const line = [
      grip[0] + (tip[0] - grip[0]) * along,
      grip[1] + (tip[1] - grip[1]) * along,
      grip[2] + (tip[2] - grip[2]) * along,
    ];
    return Math.hypot(point[0] - (line[0] ?? 0), point[1] - (line[1] ?? 0), point[2] - (line[2] ?? 0));
  };
  const nearHand = before.filter((point) => Math.hypot(point[0] - grip[0], point[1] - grip[1]) < 0.8);
  assert.ok(nearHand.length > 0 && nearHand.every((point) => onLine(point) < 0.35), 'the hand’s end rolled out');
  assert.ok(
    nearestTo(
      before.flatMap((point) => [...point, 0, 0, 0, 0]),
      tip,
    ) > 0.5,
    'the tip still coming',
  );
  const blow = lashMarks(crackAt(9));
  assert.ok(
    nearestTo(
      blow.flatMap((point) => [...point, 0, 0, 0, 0]),
      tip,
    ) < 0.45,
    'snapped out on the blow, its prongs 0.4 m either side',
  );
});

test('the cracking lash leaves the fist itself on every tick of its wind-up, in third person and first', () => {
  const near = (points: readonly Point[], place: Point) =>
    nearestTo(
      points.flatMap((point) => [...point, 0, 0, 0, 0]),
      place,
    );
  for (let tick = 0; tick < 9; tick++) {
    const grip = inWorld([0, 0, 0], 0, gripAt(false, { left: false, share: tick / 24, lands: 9 / 24 }));
    assert.ok(near(lashOnly(crackAt(tick)), grip) < 0.05, `at the fist on tick ${tick}`);
    const own = lashMarks(crackAt(tick), OWN_EYE, { hands: FISTS, firstPerson: true });
    assert.ok(near(own, FISTS[1]) < 0.05, `at the first person's fist on tick ${tick}`);
  }
});

test('a crack recoils in an S over its follow-through, either side of its line', () => {
  // Its stem, short of the fork, whose prongs spread either side of their own; measured off the chord from the hand.
  const grip = inWorld([0, 0, 0], 0, gripAt(false, { left: false, share: 19 / 24, lands: 9 / 24 }));
  const stem = lashMarks(crackAt(19)).filter(
    (point) => point[1] < -0.3 && Math.hypot(point[0] - grip[0], point[1] - grip[1]) < 2,
  );
  const end = stem.reduce((far, point) =>
    Math.hypot(point[0] - grip[0], point[1] - grip[1]) > Math.hypot(far[0] - grip[0], far[1] - grip[1]) ? point : far,
  );
  const [alongX, alongY] = [end[0] - grip[0], end[1] - grip[1]];
  const length = Math.hypot(alongX, alongY);
  const off = stem.map((point) => ((point[0] - grip[0]) * -alongY + (point[1] - grip[1]) * alongX) / length);
  assert.ok(Math.max(...off) > 0.08 && Math.min(...off) < -0.08, 'bowed either side of the chord');
});

test('a thin arc of dusk flashes across the cone at the crack’s full reach for a few frames from the blow', () => {
  const edge = (side: number): Point => [
    Math.sin(side * LASH_HALF_CONE) * LASH_REACH_M,
    -Math.cos(side * LASH_HALF_CONE) * LASH_REACH_M,
    CHEST_M,
  ];
  const flat = (points: Point[]) => points.flatMap((point) => [...point, 0, 0, 0, 0]);
  const flashed = flat(lashMarks(crackAt(11)));
  for (const side of [-1, 1]) assert.ok(nearestTo(flashed, edge(side)) < 0.15, `at the cone's ${side} edge`);
  const after = flat(lashMarks(crackAt(14)));
  for (const side of [-1, 1]) assert.ok(nearestTo(after, edge(side)) > 0.5, 'gone four frames on');
  // Through the caster's own eyes it lies on the ground, never across the horizon at the chest.
  const own = flat(lashMarks(crackAt(11), [0, 0, 1.6], { hands: FISTS, firstPerson: true }));
  const ground = (side: number): Point => [edge(side)[0], edge(side)[1], 0.05];
  for (const side of [-1, 1]) assert.ok(nearestTo(own, ground(side)) < 0.15, `on the ground at its ${side} edge`);
});

const FISTS: readonly [Point, Point] = [
  [-0.2, -0.5, 1.3],
  [0.2, -0.5, 1.3],
];
const OWN_EYE: Point = [0, 0, 1.6];

test('through the caster’s own eyes a crack leaves no smear, and near the eye a lash is its body and light alone', () => {
  const laid = (eye: Point, view = {}) =>
    looksOf().marks(
      fightOf({ spells: withSpells(lashes()), own: { ...NONE, lashes: 500 }, action: crackAt(6) }),
      eye,
      0,
      3,
      null,
      view,
    );
  // Each vertex's opacity, and how far it stands from `eye`.
  const vertices = (out: readonly number[], eye: Point) =>
    pointsOf(out).map((point, vertex) => ({
      opacity: out[vertex * MARK_FLOATS + 6] ?? 0,
      apart: Math.hypot(point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]),
    }));
  const smeared = (opacity: number) => Math.abs(opacity - SMEARED) < 1e-6;
  assert.ok(
    vertices(laid([6, 3, 2]), [6, 3, 2]).some(({ opacity }) => smeared(opacity)),
    'seen from aside, the pose before smeared',
  );
  const own = vertices(laid(OWN_EYE, { hands: FISTS, firstPerson: true }), OWN_EYE);
  assert.ok(own.length > 0 && !own.some(({ opacity }) => smeared(opacity)), 'no smear through the own eyes');
  const near = own.filter(({ apart }) => apart < 1.1);
  assert.ok(near.length > 0 && near.every(({ opacity }) => opacity >= 1), 'nothing see-through near the eye');
});

test('through the caster’s own eyes the lashes at rest drape from the knuckles down to the ground 3 to 4 m ahead, in view', () => {
  const lash = lashMarks({ kind: 'idle' }, OWN_EYE, { hands: FISTS, firstPerson: true });
  const ahead = (point: Point) => -point[1];
  const farthest = lash.reduce((far, point) => (ahead(point) > ahead(far) ? point : far));
  assert.ok(ahead(farthest) > 3 && ahead(farthest) < 4, `out to ${ahead(farthest)} m`);
  assert.ok(Math.abs(farthest[2]) < 0.1, `on the ground: ${farthest[2]}`);
  for (const point of lash.filter((each) => ahead(each) > 1)) {
    const down = Math.atan2(OWN_EYE[2] - point[2], ahead(point));
    assert.ok(down <= FIELD_OF_VIEW / 2 + 0.02, `in a level look's view: ${point.join(', ')}`);
  }
});

test('through the caster’s own eyes the lashes uncoil from the fists as they are cast', () => {
  const view = { hands: FISTS, firstPerson: true };
  // Off the ground: the sigil flaring at the feet as they are cast is not theirs.
  const reach = (age: number) =>
    Math.max(
      ...lashMarks({ kind: 'idle' }, OWN_EYE, view, { age })
        .filter((point) => point[2] > 0.06)
        .map((point) => -point[1]),
    );
  assert.ok(reach(1) < 1, `short as they are cast: ${reach(1)}`);
  assert.ok(reach(60) > 3, `uncoiled a second on: ${reach(60)}`);
});

test('a lash forks over its last third, its prongs spreading 0.4 m either side', () => {
  const tips = lashMarks({ kind: 'idle' }, [0, 10, 3]).filter((point) => point[1] > 2.2);
  const [west, east] = [Math.min(...tips.map(across)), Math.max(...tips.map(across))];
  assert.ok(east - west > 0.7, `the prongs ${east - west} m apart`);
});
