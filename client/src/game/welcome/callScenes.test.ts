import assert from 'node:assert/strict';
import { test } from 'node:test';
import cast from '../../../../content/story/cast.json' with { type: 'json' };
import { standing, state } from '../../network/gearForTests.ts';
import type { QuestState } from '../../network/questMessages.ts';
import { type Line, castOf } from '../../speech/cast.ts';
import { QUESTS } from '../quests/questBook.ts';
import { Quests, questScenes } from '../quests/quests.ts';
import { callDue, calledScenes } from './callScenes.ts';

const place = QUESTS.findIndex((quest) => quest.id === 'under-the-downs') + 1;
const story = (task: number, counts: number[] = [0], claimed = true): QuestState => ({
  ...{ quest: place, task, counts, done: [1, 1, 1, 1, 0], choices: [], at: null, claimed },
});
const gear = (lane: QuestState) => state({ standing: standing({ pledge: 1 }), story: lane });

test('the call says the story’s begin and its words with the stranger: Kerra’s check first, her orders last', () => {
  assert.ok(place > 0, 'the file holds the story');
  assert.deepEqual([...calledScenes()].sort(), ['kerraCheck', 'kerraHarbour', 'kerraOrders']);
  assert.deepEqual(callDue(gear(story(0))), {
    key: 'under-the-downs hear-the-stranger-again',
    scene: 'kerraCheck',
    quest: 'under-the-downs',
  });
  assert.equal(callDue(gear(story(1))), null, 'the way down asks no word with her');
  assert.deepEqual(callDue(gear(story(8)))?.scene, 'kerraOrders', 'Thule’s orders, read back in Overlook');
  assert.equal(callDue(gear(story(8, [1]))), null, 'a word heard asks no call');
  assert.equal(callDue(gear(story(0, [0], false))), null, 'none on a word not the player’s own');
  const harbour = { ...story(0), quest: QUESTS.findIndex((quest) => quest.id === 'tollhaven') + 1 };
  const due = { key: 'tollhaven hear-kerra-out', scene: 'kerraHarbour', quest: 'tollhaven' };
  assert.deepEqual(callDue(gear(harbour)), due, 'the second story begins with her word in Overlook');
});

test('the quests’ lines say the story’s scenes from its own file but leave the call’s to it', () => {
  const said: (readonly Line[])[] = [];
  const voice = { play: (lines: readonly Line[]) => (said.push(lines), Promise.resolve()), frame: () => undefined };
  const scenes = questScenes(castOf(cast));
  const quests = new Quests(
    { cast: castOf(cast), scenes },
    () => ({ ...voice, fightBegins: () => undefined }),
    () => 0,
  );
  const step = (lane: QuestState) => {
    quests.hear(gear(lane));
    quests.frame(0.1, true, false);
  };
  step(story(0));
  step(story(1));
  assert.deepEqual(said, [], 'her check is the call’s, at the story’s begin and as it is heard');
  step(story(2));
  assert.deepEqual(said, [scenes['downsTop']], 'the way down seen');
});
