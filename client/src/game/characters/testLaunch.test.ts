import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTS } from '../quests/questBook.ts';
import type { NodeInfo } from '../worldData.ts';
import { characterMarked, keepTestRun } from './characterMark.ts';
import { endWalk, enteringCopy, walkRoom, walking } from './storyWalk.ts';
import { type StandingIn, enterTestRun, walkKept } from './testLaunch.ts';

/** The first story quest's place among the quests, as the room counts them (from 1). */
const STORY = QUESTS.findIndex((quest) => quest.id === 'under-the-downs') + 1;

const storeOf = (kept: Record<string, string> = {}) => ({
  kept,
  getItem: (key: string) => kept[key] ?? null,
  setItem: (key: string, value: string) => void (kept[key] = value),
  removeItem: (key: string) => void delete kept[key],
});
// The world's nodes as the game holds them: a city's social space is its landmass's alone (`socialNode`), never here.
const NODES = [
  { id: 'pearl-tomb', kind: 'patrol' },
  { id: 'saltgrass-downs', kind: 'patrol' },
] as NodeInfo[];

/** The watch over a tab kept for `room`, the player standing as `standing` says, a second a look. */
function watching(room: string | null) {
  const tab = storeOf();
  if (room) keepTestRun(tab, room);
  let standing: StandingIn = null;
  let look: () => void = () => undefined;
  let [now, stopped, left] = [0, false, 0];
  const asked: string[] = [];
  enterTestRun(
    tab,
    NODES,
    () => standing,
    {
      intoRun: (node, run) => asked.push(`run ${node.id} ${run}`),
      toBreach: (run) => asked.push(`breach ${run}`),
      toPlace: (node) => asked.push(`place ${node}`),
      story: () => ({ quest: STORY, task: 3, counts: [], done: [], choices: [], at: null }),
    },
    () => left++,
    { every: (work) => ((look = work), () => (stopped = true)), now: () => now },
  );
  const tick = (where: StandingIn) => {
    standing = where;
    now += 1000;
    if (!stopped) look();
  };
  return { tab, asked, tick, left: () => left, stopped: () => stopped };
}

test('a playlist test run is gone into once on foot, asked again while refused, and left back to the Test Room', () => {
  const room = 'node-pearl-tomb--elite--playlist-32--test-ab12cd34';
  const watch = watching(room);
  watch.tick(null);
  assert.deepEqual(watch.asked, [], 'not while under way');
  watch.tick(['node-overlook-social', null, null]);
  assert.deepEqual(watch.asked, [`run pearl-tomb ${room}`]);
  watch.tick([null, null, null]);
  assert.equal(watch.asked.length, 1, 'not asked again within three seconds');
  watch.tick([null, null, null]);
  watch.tick([null, null, null]);
  assert.equal(watch.asked.length, 2, 'asked again once refused');
  watch.tick([room, null, null]);
  assert.equal(characterMarked(watch.tab), 'test', 'a reload in it opens the Test Room');
  watch.tick([room, null, null]);
  assert.equal(watch.left(), 0);
  watch.tick([null, null, null]);
  assert.equal(watch.left(), 1, 'out of it, back to the Test Room');
  assert.ok(watch.stopped());
});

test('a Breach test goes to its gate, its zone copy counting as the test; nothing without a test kept', () => {
  const run = 'node-saltgrass-downs--breach-hard--test-ab12cd34';
  const watch = watching(run);
  watch.tick([]);
  assert.deepEqual(watch.asked, [`breach ${run}`], 'at sea too, the way to the gate is asked');
  watch.tick([null, null, run]);
  watch.tick([null, run, null]);
  assert.equal(watch.left(), 0, 'the zone copy and the run are both the test');
  const none = watching(null);
  none.tick([]);
  assert.deepEqual(none.asked, []);
  const real = watching('node-pearl-tomb--elite--run-ab12cd34');
  real.tick([]);
  assert.deepEqual(real.asked, [], 'only a test room is launched so');
});

test('a test room refused ten times over goes back to the Test Room', () => {
  const watch = watching('node-pearl-tomb--elite--playlist-32--test-ab12cd34');
  for (let look = 0; look < 40; look++) watch.tick([null, null, null]);
  assert.equal(watch.asked.length, 10);
  assert.equal(watch.left(), 1);
  assert.ok(watch.stopped());
});

test("a walk of the story goes onto its first place's copy, counts as the test through every copy, and ends back in the Test Room", () => {
  const watch = watching('node-overlook-social--story-0--test-ab12cd34');
  assert.deepEqual(walking(), { instance: 'ab12cd34', task: 0, reelOnly: false, entered: false }, 'begun at task 0');
  watch.tick(['node-overlook-social', null, null]);
  assert.deepEqual(watch.asked, ['place overlook-social'], 'onto Overlook, which the walk joins as its copy');
  assert.equal(
    walkRoom('overlook-social'),
    'node-overlook-social--story-3--test-ab12cd34',
    'at the task the room told',
  );
  enteringCopy();
  watch.tick([null, null, null]);
  assert.equal(characterMarked(watch.tab), 'test');
  watch.tick([null, null, null]);
  assert.equal(watch.left(), 0, 'on foot in a copy, though no run is named');
  endWalk();
  watch.tick([null, null, null]);
  assert.equal(watch.left(), 1, 'the walk over, back to the Test Room');
});

test('the introduction alone is a walk marked for its reel', () => {
  watching('node-overlook-social--story-0--test-ab12cd34#reel');
  assert.equal(walking()?.reelOnly, true);
  endWalk();
});

test('a test kept once the page has started, as the character screen keeps its Launch after the title, is gone into', () => {
  const watch = watching(null);
  assert.equal(walking(), null, 'nothing kept yet');
  keepTestRun(watch.tab, 'node-overlook-social--story-0--test-ab12cd34#reel');
  watch.tick(null);
  assert.equal(walking()?.reelOnly, true, 'the walk begun as soon as the Launch is kept, before the arrival');
  watch.tick(['node-overlook-social', null, null]);
  assert.deepEqual(watch.asked, [], 'the introduction plays where the player stands: nothing travels');
  assert.equal(characterMarked(watch.tab), 'test', 'counted as the test at once');
  endWalk();
});

test('with no test kept by the time the player stands anywhere, the page stops looking for one', () => {
  for (const first of [['node-overlook-social', null, null], []] as const) {
    const watch = watching(null);
    watch.tick(null);
    assert.equal(watch.stopped(), false, 'under the title a Launch may yet be kept');
    watch.tick(first);
    assert.ok(watch.stopped(), `stopped once standing in ${JSON.stringify(first)}`);
    assert.equal(watch.left(), 0, 'nothing to leave');
  }
});

test('a walk begun at the Launch is the one walk its mark begins again, as far as it has gone', () => {
  endWalk();
  walkKept('node-overlook-social--story-0--test-ab12cd34');
  enteringCopy();
  walkKept('node-overlook-social--story-0--test-ab12cd34');
  assert.equal(walking()?.entered, true, 'the arrival into its copy kept');
  endWalk();
});
