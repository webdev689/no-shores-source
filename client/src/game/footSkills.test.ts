import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Fighting } from '../combat/fighting.ts';
import type { Walker } from '../player/walker.ts';
import { ACT_NUMBERS, type FishingRules } from '../rules/fishingRules.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import { FootSkills } from './footSkills.ts';
import type { NodeLook } from './skills/nodeShapes.ts';

/** Rules standing in for the room's: an act winds while Use is held; the sea lies nowhere. */
const RULES = {
  fishStep: (act: Float64Array | null) => Float64Array.from(act ?? new Float64Array(ACT_NUMBERS)),
  seaAhead: () => false,
} satisfies Pick<FishingRules, 'fishStep' | 'seaAhead'>;
const POND = { index: 2, x: 1, y: 0, z: 0, skill: 3 };
const FERN: NodeLook = { index: 5, skill: 'gathering', shape: null, heights: [], leaves: null, face: [0, 1, 0] };
const HERE = { feet: [0, 0, 0] as const, able: true, mounted: false, menu: false, island: false, social: false };
const MOVES = { drawsWhole: () => false, frames: () => 1 };

test('Use held through an act to its end casts no line until it is let go and pressed again', () => {
  const fight = { askGear: () => undefined, angling: null } as unknown as Fighting;
  const skills = new FootSkills(fight, RULES as unknown as CombatRules);
  const walker = {} as Walker;
  const here = { ...HERE, gear: { nodes: [POND], full: [] } };
  const offer = (held: boolean, sequence: number) => {
    skills.offer(here, held, null, walker, MOVES);
    skills.fishing.tick(sequence, 0, 0, false);
  };
  skills.act.flow.begin(FERN, 0, null);
  offer(true, 1);
  skills.act.flow.stop();
  offer(true, 2);
  assert.equal(skills.fishing.out, false, 'the reap ended, Use still held: no cast');
  offer(false, 3);
  offer(true, 4);
  assert.equal(skills.fishing.out, true, 'let go and pressed again: the cast');
});
