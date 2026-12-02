import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FightEffects } from './fightEffects.ts';
import { liftIn } from './hover.ts';
import type { Fighting } from './fighting.ts';
import { SPELLS } from '../network/artMessages.ts';
import { SpellEffects } from './spellEffects.ts';

const TICK = 1 / 60;

/** A fight holding one foe `side`, `kind`, standing at (0, -6), and the player's own arrow just let go north at it. */
function fightWith(side: 'foes' | 'players', kind: string): Fighting {
  const view = { id: 7, x: 0, y: -6, z: 0, side, action: { kind } };
  return {
    foes: new Map([[7, { id: 7, view }]]),
    others: new Map(),
    own: null,
    player: 1,
    roomTick: 0,
    shots: [],
    aimRing: null,
    castSent: null,
    spells: { spells: new Map(), arts: new Map() },
    fired: [{ ranged: 1, at: [0, 0, 1.4], velocity: [0, -45, 0] }],
    takeShots: () => [],
  } as unknown as Fighting;
}

/** The surfaces the player's arrow struck over a third of a second, the foe drawn where it stands. */
function struckIn(fight: Fighting): string[] {
  const effects = new FightEffects();
  const drawn = { foes: new Map([[7, { x: 0, y: -6, z: 0 }]]), others: new Map() };
  const where = {
    eye: [0, 10, 1.5] as const,
    blocks: [],
    bodies: [[0, -6, 0] as const],
    muzzleOf: () => [0, 0, 1.4] as const,
    drawn,
  };
  const struck: string[] = [];
  for (let tick = 0; tick < 18; tick++) {
    effects.marks(fight, TICK, where);
    struck.push(...effects.shotsHeard.struck.map((one) => one.surface));
  }
  return struck;
}

test("the player's own arrow stops in a living foe, and flies on past a dead one and one of the players' side", () => {
  assert.deepEqual(struckIn(fightWith('foes', 'idle')), ['body']);
  assert.deepEqual(struckIn(fightWith('foes', 'dead')), []);
  assert.deepEqual(struckIn(fightWith('players', 'idle')), []);
});

test("the player's own hit foreseen flashes its foe as it lands, and the room's word on it flashes nothing more", () => {
  const hit = { tick: 1n, kind: 1, how: 1, striker: 1, defender: 7, amount: 10, stroke: 3 };
  const heard: { foreseen: unknown[]; told: unknown[] } = { foreseen: [hit], told: [] };
  const fight = {
    ...fightWith('foes', 'idle'),
    takeEvents: () => heard.told.splice(0),
    takeForeseen: () => heard.foreseen.splice(0),
  } as unknown as Fighting;
  const effects = new FightEffects();
  effects.events(fight, TICK);
  assert.ok(effects.flashes.flashOf(7), 'flashed as the blow landed');
  for (let frame = 0; frame < 20; frame += 1) effects.events(fight, TICK);
  assert.equal(effects.flashes.flashOf(7), undefined, 'its flash over');
  heard.told.push({ ...hit, felt: true });
  effects.events(fight, TICK);
  assert.equal(effects.flashes.flashOf(7), undefined, "no flash again on the room's word");
});

test('a hovering storm bobs on the page’s clock, as its figure does, whatever the effects’ own has run', () => {
  const spells = new SpellEffects();
  const storm = { id: 9, kind: SPELLS.tempest, caster: 1, art: 1, at: [0, -0.55, 2.55] as const, heads: null };
  spells.take([{ ...storm, seeks: null, age: 60, life: 480, radius: 30 }]);
  const statuses = { crit: 0, expose: 0, charge: 0, haste: 0, linked: 0, veiled: 0, tempest: 400, lashes: 0 };
  const own = { x: 0, y: 0, z: 0, aim: 0, statuses: { ...statuses, chargeImmune: 0 }, action: { kind: 'idle' } };
  const fight = { ...fightWith('foes', 'idle'), fired: [], own, spells, takeEvents: () => [], takeForeseen: () => [] };
  const where = { eye: [0, 10, 1.5] as const, blocks: [], bodies: [], muzzleOf: () => [0, 0, 1.4] as const, clock: 2 };
  const [fresh, run] = [new FightEffects(), new FightEffects()];
  run.events(fight as unknown as Fighting, 0.77);
  const [first, second] = [fresh, run].map((effects) => [...effects.marks(fight as unknown as Fighting, 0, where)]);
  assert.deepEqual(first, second);
});

test('a blow on a player a Tempest holds aloft lands on the figure as drawn, up there, not on the ground beneath', () => {
  const statuses = { crit: 0, expose: 0, charge: 0, haste: 0, linked: 0, veiled: 0, tempest: 300, lashes: 0 };
  const own = { x: 0, y: 0, z: 0, aim: 0, statuses: { ...statuses, chargeImmune: 0 }, action: { kind: 'idle' } };
  const hit = { tick: 1n, kind: 1, how: 1, striker: 7, defender: 1, amount: 10, stroke: 3 };
  const fight = {
    ...fightWith('foes', 'idle'),
    roomTick: 500,
    own,
    spells: { spells: new Map([[9, { kind: SPELLS.tempest, caster: 1, age: 100 }]]), arts: new Map() },
    takeEvents: () => [hit],
    takeForeseen: () => [],
  } as unknown as Fighting;
  // The page works out the figure's lift first, as it draws it (`playerFight.ts`).
  const lifted = liftIn(fight, 1, 3);
  assert.ok(lifted > 1);
  const effects = new FightEffects();
  effects.events(fight, TICK);
  const landed = (effects as unknown as { impacts: { landed: { feet: readonly number[] }[] } }).impacts.landed;
  assert.ok(Math.abs((landed[0]?.feet[2] ?? 0) - lifted) < 1e-9, `where the figure hangs: ${landed[0]?.feet[2]}`);
});

test("a kill is told near the player's own eyes only through them, within 6 m of the eye", () => {
  const fight = { ...fightWith('foes', 'idle'), fired: [], takeEvents: () => [], takeForeseen: () => [] };
  const effects = new FightEffects();
  let told: { nearEye?: (at: readonly [number, number, number]) => boolean } = {};
  const kills = (effects as unknown as { kills: { update: (...args: unknown[]) => void } }).kills;
  kills.update = (_events, _seconds, given) => (told = given as typeof told);
  const nearFoe = (firstPerson: boolean) => {
    const where = { eye: [0, -1, 1.6] as const, blocks: [], bodies: [], muzzleOf: () => [0, 0, 1.4] as const };
    effects.marks(fight as unknown as Fighting, TICK, { ...where, firstPerson });
    effects.events(fight as unknown as Fighting, TICK);
    return [told.nearEye?.([0, -6, 1]), told.nearEye?.([0, -9, 1])];
  };
  assert.deepEqual(nearFoe(true), [true, false], 'through their own eyes: the foe 5 m off, not one 8 m off');
  assert.deepEqual(nearFoe(false), [false, false], 'in third person, none');
});
