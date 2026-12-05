import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import cast from '../../../content/story/cast.json' with { type: 'json' };
import type { QuestState } from '../network/questMessages.ts';
import { BRINGER } from '../network/arrivalMessages.ts';
import { castOf } from '../speech/cast.ts';
import { BossMoments, type FoeSeen } from './bossMoments.ts';
import { askLayout, type DungeonLayout, floorOf } from './dungeonLayout.ts';
import { MISSIONS } from './missions.ts';
import { QUESTS } from './quests/questBook.ts';
import { questScenes } from './quests/quests.ts';

const roomModule = (() => {
  try {
    return new WebAssembly.Module(readFileSync('client/public/room.wasm'));
  } catch {
    return null;
  }
})();

const SCENES = questScenes(castOf(cast));
const [MISSION] = MISSIONS;
const TASKS = ['the-first-post', 'the-second-post', 'the-third-post', 'the-fourth-post'];
/** The file's story at its task `id`, nothing counted. */
function storyAt(id: string): QuestState {
  const quest = QUESTS.findIndex((each) => each.tasks.some((task) => task.id === id));
  const task = QUESTS[quest]?.tasks.findIndex((each) => each.id === id) ?? -1;
  return { quest: quest + 1, task, counts: [0], done: [], choices: [], at: null };
}
/** The middle of a fight's room, on its floor. */
function postOf(layout: DungeonLayout, nth: number): readonly [number, number, number] {
  const room = layout.rooms[layout.mission!.fights[nth]!.room]!;
  const floor = floorOf(layout, room.storey ?? 0);
  return [(room.x + room.width / 2) * layout.cell, (room.y + room.depth / 2) * layout.cell, floor];
}
/** A foe as the moments read it, standing at `spot`, hurt once fought and coming up the way at a stage if told. */
const foeAt = (id: number, spot: readonly number[], fought = false, stage = 0): FoeSeen => ({
  id,
  rank: 1,
  view: {
    x: spot[0]!,
    y: spot[1]!,
    z: spot[2]!,
    health: fought ? 60 : 100,
    healthMax: 100,
    action: { kind: 'idle' },
  },
  arrival: stage > 0 ? { kind: BRINGER.way, from: stage, drops: 100, lands: 130 } : null,
});

test("each post's talk and each later stage's coming is a scene of the story, a stage's barked as it comes", () => {
  assert.equal(MISSION?.fights.length, TASKS.length);
  for (const fight of MISSION?.fights ?? []) {
    assert.ok(fight.heard && SCENES[fight.heard], `${fight.place}: its talk is a scene`);
    assert.ok((fight.waves ?? []).length > 0, `${fight.place}: fought in stages`);
    for (const wave of fight.waves ?? [])
      assert.ok(wave.calls && SCENES[wave.calls], `${fight.place}: its stage's call`);
  }
  const starts = QUESTS.flatMap((quest) => [quest.begin, ...quest.tasks.flatMap((task) => [task.start, task.end])]);
  assert.ok(!MISSION?.fights.some((fight) => starts.includes(fight.heard)), 'overheard, never a task’s own scene');
});

test('each post’s talk is overheard once, as the player comes down to its storey with the story at its fight', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const wayIn = [layout.arrival.x, layout.arrival.y, 0] as const;
  const moments = new BossMoments();
  const frame = (feet: readonly [number, number, number], task: string, foes: FoeSeen[] = []) =>
    moments.frame({ layout, story: storyAt(task), feet, foes, now: 0 });
  // The first post is down the way in itself; each other one's storey is its own.
  for (const [nth, task] of TASKS.entries()) {
    const fight = MISSION!.fights[nth]!;
    if (nth > 0) assert.deepEqual(frame(wayIn, task), [], `${fight.place}: not heard from the way in`);
    assert.deepEqual(frame(postOf(layout, nth), task), [fight.heard], `${fight.place}: overheard`);
    assert.deepEqual(frame(postOf(layout, nth), task), [], `${fight.place}: once`);
    assert.equal(moments.turnOf(fight.heard ?? ''), 'last', 'after any scene already waiting');
  }
  assert.deepEqual(frame(postOf(layout, 1), 'bailiff-hask'), [], 'none with the story past the posts');
});

test('a post already fighting as the player comes down to it is past its talk, which is never said after', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const moments = new BossMoments();
  const post = postOf(layout, 2);
  const story = storyAt('the-third-post');
  const fought = [foeAt(4, [post[0] + 1, post[1], post[2]], true)];
  assert.deepEqual(moments.frame({ layout, story, feet: post, foes: fought, now: 0 }), []);
  const calm = [foeAt(4, [post[0] + 1, post[1], post[2]])];
  assert.deepEqual(moments.frame({ layout, story, feet: post, foes: calm, now: 1 }), [], 'not when it calms');
});

test('each later stage of a post is barked once as it comes up the way, the Reeve heard coming last', (context) => {
  if (!roomModule) return context.skip('room.wasm is not built: run `npm run wasm`');
  const layout = askLayout(roomModule, { mission: 'mission-1', name: 'Under the Downs' });
  const moments = new BossMoments();
  const post = postOf(layout, 3);
  const fight = MISSION!.fights[3]!;
  const story = storyAt('the-fourth-post');
  moments.frame({ layout, story, feet: post, foes: [], now: 0 });
  const [first, second] = (fight.waves ?? []).map((wave) => wave.calls);
  const coming = (stage: number) => [9, 10].map((id) => foeAt(id + stage * 10, post, false, stage));
  assert.deepEqual(moments.frame({ layout, story, feet: post, foes: coming(1), now: 1 }), [first]);
  assert.deepEqual(moments.frame({ layout, story, feet: post, foes: coming(1), now: 1.1 }), [], 'once a stage');
  assert.deepEqual(moments.frame({ layout, story, feet: post, foes: coming(2), now: 9 }), [second]);
  assert.equal(second, 'reeveComes');
  assert.ok(
    (fight.waves ?? []).every((wave) => moments.turnOf(wave.calls ?? '') === 'now'),
    'at once or never',
  );
  const { wakes, calls } = MISSION?.boss ?? {};
  assert.ok(wakes && calls, 'Hask wakes and calls');
  assert.equal(moments.turnOf(wakes), 'first', 'the boss’s waking keeps its own turn');
  assert.equal(moments.turnOf(calls), 'now');
  // A run of its own is heard afresh.
  const again = { layout, run: 'another', story, feet: post, foes: coming(1), now: 20 };
  assert.deepEqual(moments.frame(again), [fight.heard, first]);
});
