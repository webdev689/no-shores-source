import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SPELLS } from '../network/artMessages.ts';
import type { FighterView, Statuses } from '../rules/fighters.ts';
import { startMovementRules } from '../rules/movementRules.ts';
import type { Cards } from './cards.ts';
import { plainDress } from './dressing.ts';
import type { InputFrame } from './input.ts';
import { newPlayer } from './player.ts';
import { Walker } from './walker.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/movement_wasm.wasm', import.meta.url);
const rules = await startMovementRules(
  await readFile(MODULE).catch(() => {
    throw new Error('movement_wasm.wasm is not built: run `npm run wasm` first');
  }),
);
const NONE: Statuses = {
  crit: 0,
  expose: 0,
  charge: 0,
  haste: 0,
  linked: 0,
  veiled: 0,
  tempest: 0,
  lashes: 0,
  chargeImmune: 0,
};
const fighter = (statuses: Partial<Statuses>): FighterView => ({
  ...{ x: 0, y: 0, z: 0, facing: 0, mode: 'ground', crouched: false, aim: 0, side: 'players', arms: 0 },
  ...{ health: 100, healthMax: 100, grace: 100, graceMax: 100, target: null },
  action: { kind: 'idle' },
  statuses: { ...NONE, ...statuses },
});
const still: InputFrame = {
  held: () => false,
  pressed: () => false,
  released: () => false,
  ...{ lookX: 0, lookY: 0, wheel: 0, locked: true },
};

/** A walker with its sword drawn, and every dress and move the forge is asked to compose ahead (`warmed`, by the
 *  dress and glow it keys them on) and to show (`asked`). */
const armed = () => {
  rules.setCourse([]);
  const warmed = new Map<string, Set<string>>();
  const asked: string[] = [];
  const forge = {
    frames: () => 4,
    draws: () => true,
    drawsWhole: () => true,
    walking: () => null,
    pump: () => undefined,
    warm: (dress: unknown, anims: () => readonly string[], glow = 0) => {
      const key = JSON.stringify([dress, glow]);
      if (!warmed.has(key)) warmed.set(key, new Set(anims()));
    },
    card: (_id: unknown, dress: unknown, anim: string, _view: unknown, _frame: unknown, _flip: unknown, glow = 0) => {
      asked.push(JSON.stringify([[dress, glow], anim]));
      return null;
    },
  };
  const hands = { swing: null, muzzle: null, cancel: () => undefined, update: () => undefined, strokes: () => 0 };
  const dress = plainDress('human', 0.3);
  const drawn = { ...dress, outfit: { ...dress.outfit, right: 'sword_iron', drawn: true } };
  const you = { id: 1, x: 0, y: 0, z: 0, facing: 0, dress: drawn, anim: 'idle', frame: null, spin: false };
  const pieces = [you, hands] as unknown as [
    ConstructorParameters<typeof Walker>[1],
    ConstructorParameters<typeof Walker>[2],
  ];
  const walker = new Walker({ ...newPlayer(rules, 0, 0), drawn: true }, ...pieces, forge as unknown as Cards);
  return { walker, warmed, asked };
};
const shown = (own: FighterView, anima: FightShownAnima = null) => ({
  own,
  begun: false,
  dropped: false,
  loosed: false,
  aiming: false,
  anima,
});
type FightShownAnima = { kind: 'hover'; share: number } | null;

test('an Anima that holds the hands has its first frame composed ahead in the bare dress it shows, from the charge on', () => {
  for (const [spell, statuses, anima] of [
    [SPELLS.tempest, { tempest: 300 }, { kind: 'hover', share: 0 }],
    [SPELLS.shadowLashes, { lashes: 300 }, null],
  ] as const) {
    const { walker, warmed, asked } = armed();
    walker.beginCast(2, spell);
    walker.show(still, 1 / 60, 0, shown(fighter({})));
    const charged = new Map(warmed);
    // The room's word: the Anima holds, the weapon put away and the figure bare beneath it.
    walker.show(still, 1 / 60, 1 / 60, shown(fighter(statuses), anima));
    walker.figure(0, 0, undefined, [0, 0, 0], true);
    const [[key, anim]] = asked.map((card) => JSON.parse(card) as [unknown, string]);
    assert.equal(walker.shownDress.outfit.bare, true, 'shown bare');
    assert.ok(charged.get(JSON.stringify(key))?.has(anim), `${anim} composed ahead in the dress and glow it shows`);
  }
});
