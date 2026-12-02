import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { state } from '../network/gearForTests.ts';
import { type CombatRules, startCombatRules } from '../rules/combatRules.ts';
import type { Block } from '../rules/movementRules.ts';
import { findUse } from './finds.ts';
import { useAt } from './footGear.ts';
import { isleUses } from './isleLaw.ts';
import { holdAt } from './passages/passageReach.ts';
import type { PassagePlan } from '../rules/passageRules.ts';
import type { IsleHeld } from './isles.ts';
import { judgeReachBy, reaches } from './reach.ts';
import { QUESTS } from './quests/questBook.ts';
import { PublicView } from './publicView.ts';
import { BreachView } from './breachView.ts';
import { STONE } from '../network/breachMessages.ts';
import { DROPPED, type GearAsk, type GearDrop, type GearState } from '../network/gearMessages.ts';
import type { QuestState } from '../network/questMessages.ts';

const MODULE = new URL('../../../target/wasm32-unknown-unknown/release/room_wasm.wasm', import.meta.url);
const compiled = new WebAssembly.Module(
  await readFile(MODULE).catch(() => {
    throw new Error('room_wasm.wasm is not built: run `npm run wasm` first');
  }),
);

/** A post standing from far under to far over the ground, 0.2 m across, at (x, y). */
const post = (x: number, y: number): Block => ({
  minX: x - 0.1,
  minY: y - 0.1,
  maxX: x + 0.1,
  maxY: y + 0.1,
  top: 100,
  bottom: -100,
});

/** The room's own rules on open ground with `blocks` standing, judging every reach while `check` runs. */
function judgedBy(blocks: readonly Block[], check: (rules: CombatRules) => void): void {
  const rules = startCombatRules(compiled);
  rules.setGround(null);
  rules.setCourse(blocks);
  judgeReachBy(rules);
  try {
    check(rules);
  } finally {
    judgeReachBy(null);
  }
}

const ask = (_asked: GearAsk) => undefined;

test("the page judges reach by the room's own rules: a wall, a floor's height or a hung thing's far side refuses", () => {
  const wall = { minX: 1, minY: -5, maxX: 1.5, maxY: 5, top: 3, bottom: 0 };
  judgedBy([wall], (rules) => {
    assert.equal(rules.reaches([0, 0, 0], [3, 0, 0]), false, 'through the wall');
    assert.equal(rules.reaches([0, 0, 0], [1, 0, 1]), true, 'hung on its near face');
    assert.equal(rules.reaches([2.5, 0, 0], [1, 0, 1]), false, 'from its far side');
    assert.equal(rules.reaches([0, 3, 0], [0, 6, 0]), true, 'past its end, in the open');
    assert.equal(rules.reaches([0, 3, 0], [0, 4, 3.2]), false, 'a storey up');
    assert.equal(rules.reachesBox([3, 0, 0], [1.5, -0.5, 2, 0.5, 0, 1]), true, 'a box against the wall, its side');
    assert.equal(rules.reachesBox([0, 0, 0], [1.5, -0.5, 2, 0.5, 0, 1]), false, 'the same box past the wall');
    assert.equal(rules.groundAt(4, 4), 0, 'open ground');
  });
  assert.equal(reaches([0, 0, 0], [3, 0, 0]), true, 'with no room on foot, by the level alone');
  assert.equal(reaches([0, 0, 0], [3, 0, 3.2]), false);
});

test('a chest or a container behind a post is not offered, and in the open it is', () => {
  const gear = state({
    chests: [{ number: 7, at: [10, 0, 0], facing: 0, vault: false }],
    searchables: [{ number: 9, box: [0, 20, 1, 21], foot: 0, top: 1.8, model: 41003 }],
  });
  judgedBy([post(9, 0), post(0.5, 21.5)], () => {
    assert.equal(findUse([8, 0, 0], gear, ask), null, 'the chest behind the post');
    assert.equal(findUse([0.5, 22, 0], gear, ask), null, 'the container behind the post');
  });
  judgedBy([], () => {
    assert.equal(findUse([8, 0, 0], gear, ask)?.words, 'Hold to open the chest');
    assert.match(findUse([0.5, 22, 0], gear, ask)?.words ?? '', /^Hold to search/);
  });
});

test('a node or a chapter of lore behind a post, or a storey down, is not offered, and in the open it is', () => {
  const gear = {
    nodes: [{ index: 3, x: 10, y: 0, resource: 0 }],
    resources: [0],
    loreHere: [{ chapter: 7, at: [0, 10] as const }],
  } as unknown as GearState;
  judgedBy([post(9, 0), post(0, 9)], () => {
    assert.equal(useAt(8, 0, {}, gear, ask, undefined, 0), null, 'the node behind the post');
    assert.equal(useAt(0, 8, {}, gear, ask, undefined, 0), null, 'the lore behind the post');
  });
  judgedBy([], () => {
    assert.match(useAt(8, 0, {}, gear, ask, undefined, 0)?.words ?? '', /^Hold to gather/);
    assert.match(useAt(0, 8, {}, gear, ask, undefined, 0)?.words ?? '', /^Read /);
    assert.equal(useAt(8, 0, {}, gear, ask, undefined, 3.2), null, 'from a storey up');
  });
});

test("a quest's search point behind a post, or a storey down, is not offered, and in the open it is", () => {
  const quest = QUESTS.findIndex((each) => each.id === 'stormcallers') + 1;
  const task = QUESTS[quest - 1]?.tasks.findIndex((each) => each.goals.some((goal) => goal.kind === 'puzzle')) ?? -1;
  const step: QuestState = { quest, task, counts: [], done: [0, 0, 0, 0], choices: [0, 0, 0], at: null };
  const gear = { nodes: [], resources: [], loreHere: [], quest: { ...step, points: [{ x: 10, y: 0, lit: false }] } };
  const held = gear as unknown as GearState;
  judgedBy([post(9, 0)], () => assert.equal(useAt(8, 0, {}, held, ask, undefined, 0), null, 'behind the post'));
  judgedBy([], () => {
    assert.match(useAt(8, 0, {}, held, ask, undefined, 0)?.words ?? '', /^Use the /);
    assert.equal(useAt(8, 0, {}, held, ask, undefined, 3.2), null, 'from a storey up');
  });
});

test('a wreck behind a post is not offered; its own hull over its heap never hides it', () => {
  const held = {
    seen: { at: [0, 0] },
    plan: {
      wrecks: [[10, 0, 0]],
      door: { at: [500, 500], facing: 0, style: 'caverns' },
      hoard: null,
      cache: [500, 500],
    },
    chart: { held: false, dug: false, wrong: false },
  } as unknown as IsleHeld;
  const gear = { gear: { scavenged: [] as number[], answered: 0 } as unknown as GearState };
  const uses = isleUses(held, () => undefined, gear, { continent: 'continent-4', seas: 'normal' });
  const hull = { minX: 9, minY: -1, maxX: 11, maxY: 1, top: 1.2, bottom: -0.5 };
  judgedBy([hull, post(8.2, 0)], () => assert.equal(uses(7.5, 0, ask, 0), null, 'behind the post'));
  judgedBy([hull], () => assert.equal(uses(7.5, 0, ask, 0)?.words, 'Scavenge the wreck'));
});

test("a passage's dead lamp behind a post is not held at; its own plinth never hides it", () => {
  const plan = {
    pieces: [{ module: 'kindle', kind: 'kindle', number: 0, at: [10, 0, 0], facing: 0 }],
  } as unknown as PassagePlan;
  const plinth = { minX: 9.5, minY: -0.5, maxX: 10.5, maxY: 0.5, top: 1.4, bottom: -0.5 };
  judgedBy([plinth, post(8.5, 0)], () => assert.equal(holdAt(plan, 7.5, 0, 0), null, 'behind the post'));
  judgedBy([plinth], () => assert.deepEqual(holdAt(plan, 7.5, 0, 0), { kindle: 0 }));
  judgedBy([plinth], () => assert.equal(holdAt(plan, 7.5, 0, 3.2), null, 'from a storey up'));
});

test("a public event's chest and the Breach's Lodestone behind a post are not offered, and in the open they are", () => {
  const events = Object.create(PublicView.prototype) as PublicView;
  Object.assign(events, { present: true, opened: new Map(), breach: null });
  const chest = { kind: DROPPED.chest, id: 4, at: [10, 0, 0], flying: 0, tier: 1 } as unknown as GearDrop;
  const breach = Object.create(BreachView.prototype) as BreachView;
  Object.assign(breach, { plan: {}, word: { seen: { stone: STONE.lying, stoneAt: [0, 10, 0], lyingTicks: 60 } } });
  judgedBy([post(9, 0), post(0, 9)], () => {
    assert.equal(events.use([chest], [8, 0, 0], ask, 0), null, 'the chest behind the post');
    assert.equal(breach.urgent([0, 8, 0], ask), null, 'the Lodestone behind the post');
  });
  judgedBy([], () => {
    assert.equal(events.use([chest], [8, 0, 0], ask, 0)?.words, 'Open the chest');
    assert.equal(breach.urgent([0, 8, 0], ask)?.words, 'Take up the Lodestone');
  });
});
