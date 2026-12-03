import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fighting } from '../combat/fighting.ts';
import type { Flashes } from '../combat/flashes.ts';
import type { Cards } from '../player/cards.ts';
import { plainDress } from '../player/dressing.ts';
import { CARD_NEAREST_M } from '../player/figures.ts';
import { Walker } from '../player/walker.ts';
import type { Body } from '../rules/movementRules.ts';
import { liftIn } from '../combat/hover.ts';
import { SPELLS } from '../network/artMessages.ts';
import { figureWhere, figuresEye, ownCard } from './footFigures.ts';

const body = { x: 0, y: 0, z: 0, facing: 0, mode: 'ground', over: null } as unknown as Body;

/** A walker standing at the origin, its camera in its head. */
function inTheirOwnEyes(): Walker {
  const player = { body, previous: body, blend: 1, mounted: false, view: { shown: 0 } } as unknown as Walker['player'];
  const you = { id: 1, dress: plainDress('human', 0.3), facing: 0 } as unknown as ConstructorParameters<
    typeof Walker
  >[1];
  const hands = { strokes: () => 0 } as unknown as ConstructorParameters<typeof Walker>[2];
  return new Walker(player, you, hands, { card: () => ({}) } as unknown as Cards);
}

test("the player's own figure is drawn from a cutscene's eye whatever their own view, and never through their eyes", () => {
  const walker = inTheirOwnEyes();
  assert.equal(walker.inFirstPerson, true);
  const fight = { player: 1, own: null, others: new Map() } as unknown as Fighting;
  const flashes = { flashOf: () => undefined } as unknown as Flashes;
  const feel = { shift: () => [0, 0, 0] as const, smear: () => null, drawnAt: new Map() };
  const own = (eye: ReturnType<typeof figuresEye>) => ownCard(walker, fight, flashes, undefined, eye, feel);
  assert.equal(own(figuresEye(null, [3, 0, 1.6], true)), null, 'through their own eyes, no figure');
  assert.notEqual(own(figuresEye([3, 0, 1.6], [0, 0, 1.6], true)), null, 'a cutscene sees them');
});

test("every figure is placed for a cutscene's eye while one holds the camera, none kept off its lens", () => {
  assert.deepEqual(figuresEye([5, 6, 2], [1, 2, 1.6], true), { x: 5, y: 6, nearest: 0, held: true });
  assert.deepEqual(figuresEye(null, [1, 2, 1.6], true), { x: 1, y: 2, nearest: CARD_NEAREST_M, held: false });
  assert.deepEqual(figuresEye(undefined, [1, 2, 1.6], false), { x: 1, y: 2, nearest: 0, held: false });
});

test("the player's own figure is lit while they are Hasted, and not once it runs out", () => {
  const walker = inTheirOwnEyes();
  const flashes = { flashOf: () => undefined } as unknown as Flashes;
  const feel = { shift: () => [0, 0, 0] as const, smear: () => null, drawnAt: new Map() };
  const hastedFor = (haste: number) => {
    const statuses = { crit: 0, expose: 0, charge: 0, haste, linked: 0, veiled: 0, chargeImmune: 0 };
    const fight = { player: 1, own: { statuses }, others: new Map() } as unknown as Fighting;
    return ownCard(walker, fight, flashes, undefined, figuresEye([3, 0, 1.6], [0, 0, 1.6], true), feel)?.hasted;
  };
  assert.equal(hastedFor(300), true);
  assert.equal(hastedFor(0), false);
});

test("the player's own figure aloft carries how high it hangs, so its shade lies on the ground beneath it", () => {
  const walker = inTheirOwnEyes();
  const flashes = { flashOf: () => undefined } as unknown as Flashes;
  const feel = { shift: () => [0, 0, 0] as const, smear: () => null, drawnAt: new Map() };
  const fight = { player: 1, own: null, others: new Map() } as unknown as Fighting;
  const card = (lift: number) => {
    Object.assign(walker.player, { lift });
    return ownCard(walker, fight, flashes, undefined, figuresEye([3, 0, 1.6], [0, 0, 1.6], true), feel);
  };
  assert.equal(card(1.2)?.lift, 1.2);
  assert.equal(card(1.2)?.hovers, undefined, 'a figure aloft is shaded and casts its shadow, unlike a drop');
  assert.equal(card(0)?.lift, 0);
});

test('a word said over a player a Tempest holds aloft stands where the figure is drawn', () => {
  const statuses = { crit: 0, expose: 0, charge: 0, haste: 0, linked: 0, veiled: 0, tempest: 300, lashes: 0 };
  const own = { x: 2, y: 3, z: 0, statuses };
  const spells = { spells: new Map([[9, { kind: SPELLS.tempest, caster: 1, age: 100 }]]) };
  const fight = { player: 1, own, others: new Map(), roomTick: 500, spells } as unknown as Fighting;
  const lifted = liftIn(fight, 1, 3);
  assert.ok(lifted > 1);
  assert.deepEqual(figureWhere(fight)(1), [2, 3, lifted]);
});

test("the player's own hands are read off the card on the screen: the last whole one while the next composes", () => {
  const card = {};
  const walker = new Walker(
    { body, previous: body, blend: 1, mounted: false, view: { shown: 0 } } as unknown as Walker['player'],
    { id: 1, dress: plainDress('human', 0.3), facing: 0 } as unknown as ConstructorParameters<typeof Walker>[1],
    { strokes: () => 0 } as unknown as ConstructorParameters<typeof Walker>[2],
    // The forge has only the resting card: the crack's is still composing, so the last shows on.
    { card: () => card } as unknown as Cards,
  );
  const flashes = { flashOf: () => undefined } as unknown as Flashes;
  const drawnAt = new Map();
  const feel = { shift: () => [0, 0, 0] as const, smear: () => null, drawnAt };
  const statuses = { crit: 0, expose: 0, charge: 0, haste: 0, linked: 0, veiled: 0, tempest: 0, lashes: 300 };
  const fight = { player: 1, own: { statuses }, others: new Map() } as unknown as Fighting;
  const eye = figuresEye([3, 0, 1.6], [0, 0, 1.6], true);
  ownCard(walker, fight, flashes, undefined, eye, feel);
  assert.equal(drawnAt.get(1)?.shown?.anim, 'idle');
  walker.look = { anim: 'lashr', frame: 2, facing: 0 };
  ownCard(walker, fight, flashes, undefined, eye, feel);
  assert.deepEqual([drawnAt.get(1)?.shown?.anim, drawnAt.get(1)?.shown?.frame], ['idle', 0], 'the card still shown');
});
