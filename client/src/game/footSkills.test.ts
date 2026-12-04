import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { EVENT } from '../combat/cues.ts';
import type { Fighting } from '../combat/fighting.ts';
import type { FightEvent, SeenPlayer } from '../network/messages.ts';
import type { Placed } from '../player/figures.ts';
import type { Walker } from '../player/walker.ts';
import { ACT_NUMBERS, type FishingRules } from '../rules/fishingRules.ts';
import type { CombatRules } from '../rules/combatRules.ts';
import { FootSkills } from './footSkills.ts';
import { LANDS_S } from './skills/swing.ts';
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

test("another player's work is heard where their figure stands, a blow at a time as it is seen swinging", () => {
  const fight = { askGear: () => undefined, angling: null } as unknown as Fighting;
  const skills = new FootSkills(fight, RULES as unknown as CombatRules);
  const figure = { x: 3, y: 4, z: 1, anim: 'fell' } as Placed;
  let worked: number | null = 0.01;
  const players = { placed: new Map([[7, figure]]), workedFor: () => worked };
  const seen = { player: 1, others: new Map([[7, { work: 0 } as SeenPlayer]]) };
  assert.deepEqual(skills.heard(players, seen, []), [{ cue: 'swing.heavy', at: [3, 4, 1] }], 'its first swing');
  worked = LANDS_S + 0.01;
  assert.deepEqual(skills.heard(players, seen, []), [{ cue: 'skill.chop', at: [3, 4, 1] }], 'its blow landing');
  worked = 0.01;
  figure.anim = 'idle';
  assert.deepEqual(skills.heard(players, seen, []), [], 'a figure standing as it is: nothing');
  figure.anim = 'angle';
  const angling = { player: 1, others: new Map([[7, { work: 3 } as SeenPlayer]]) };
  assert.deepEqual(skills.heard(players, angling, []), [], "a line is the rod's");
});

test("another player's tree creaking and their act done are heard at their figure as the room tells them", async () => {
  const written = await readFile(new URL('../../../target/protocol/room-numbers.json', import.meta.url), 'utf8');
  const { acts } = JSON.parse(written) as { acts: { creaked: number; worked: number } };
  assert.deepEqual(acts, { creaked: EVENT.creaked, worked: EVENT.worked }, "the room's numbers");
  const fight = { askGear: () => undefined, angling: null } as unknown as Fighting;
  const skills = new FootSkills(fight, RULES as unknown as CombatRules);
  const players = { placed: new Map([[7, { x: 3, y: 4, z: 1, anim: 'idle' } as Placed]]), workedFor: () => null };
  const told = (kind: number, striker: number, amount: number) => ({ kind, striker, amount }) as FightEvent;
  const events = [
    told(EVENT.creaked, 7, 0),
    told(EVENT.worked, 7, 1),
    told(EVENT.worked, 7, 2),
    told(EVENT.worked, 1, 0),
    told(EVENT.hit, 7, 0),
  ];
  assert.deepEqual(skills.heard(players, { player: 1, others: new Map() }, events), [
    { cue: 'skill.tree.creak', at: [3, 4, 1] },
    { cue: 'skill.rock.break', at: [3, 4, 1] },
  ]);
});
