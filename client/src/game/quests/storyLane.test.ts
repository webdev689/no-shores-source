import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import cast from '../../../../content/story/cast.json' with { type: 'json' };
import houses from '../../../../content/story/houses.json' with { type: 'json' };
import underDowns from '../../../../content/story/underDowns.json' with { type: 'json' };
import { PICTURE_KEYS } from '../../cinema/plates/pictures/pictures.ts';
import { reelsOf } from '../../cinema/plates/reel.ts';
import { standing, state } from '../../network/gearForTests.ts';
import { readFromRoom } from '../../network/messages.ts';
import type { QuestState } from '../../network/questMessages.ts';
import { castOf, scenesOf } from '../../speech/cast.ts';
import { questCardsOf } from '../journalWords.ts';
import type { Notice } from '../obtained.ts';
import { activeOf, makeActive } from './activeQuest.ts';
import { QUESTS, type QuestLine, trackedOf, underWay } from './questBook.ts';
import { reelAfter } from '../welcome/kerraCall.ts';
import { Quests, questScenes } from './quests.ts';

const written = async (name: string) =>
  new Uint8Array(
    await readFile(new URL(`../../../../target/protocol/${name}`, import.meta.url)).catch(() => {
      throw new Error(`${name} is not written: run \`cargo test -p protocol\``);
    }),
  );

test('the story the room sends beside the road reads as its own lane: its tracker, its card, and the road first', async () => {
  // story_wire_tests.rs writes both: the file's quests with the test's story after them, its second task due.
  const story = JSON.parse(new TextDecoder().decode(await written('story_quest.json'))) as QuestLine;
  const quests = [...QUESTS, story];
  const gear = readFromRoom(await written('gear_story.bin'));
  if (gear?.kind !== 'gear') return assert.fail('a gear message');
  assert.equal(gear.story?.quest, quests.length, 'the story, after every road');
  assert.deepEqual(gear.story?.at, [50, -20, 30], 'its next goal marked apart from the road’s');
  assert.deepEqual(trackedOf(gear.story, 0, true, quests), {
    name: 'Fixture story',
    task: 'Fixture go',
    steps: [{ text: 'Fixture gate', done: false }],
  });
  const road = QUESTS[(gear.quest?.quest ?? 0) - 1]?.id;
  const under = underWay(gear.quest, gear.story, quests);
  assert.deepEqual(under, [road, 'fixture-story'], 'the road, then the story');
  assert.equal(activeOf(under, null), road, 'the road stays tracked until the story is made active');
  assert.equal(activeOf(under, 'fixture-story'), 'fixture-story');
  const card = questCardsOf(gear.quest, quests, gear.story).at(-1);
  assert.deepEqual([card?.id, card?.step, card?.stepName, card?.done], ['fixture-story', 2, 'Fixture go', false]);
});

test('the tracker keeps the road until the story is made active, and the story’s steps are noticed as done', () => {
  // The page reads both lanes alike, so a road of the file stands in for the story here.
  const [opening, house] = [QUESTS[0], QUESTS[1]];
  if (!opening || !house) return assert.fail('the roads');
  const noticed: Notice[] = [];
  const voice = { play: () => Promise.resolve(), frame: () => undefined, fightBegins: () => undefined };
  const quests = new Quests(
    { cast: castOf(cast), scenes: scenesOf(houses, castOf(cast)), notify: (...each) => void noticed.push(...each) },
    () => voice,
    () => 0,
  );
  const lane = (quest: number, task: number): QuestState => ({
    quest,
    task,
    counts: [],
    done: [0, 0, 0, 0],
    choices: [],
    at: null,
  });
  const heard = (task: number) =>
    quests.hear(state({ standing: standing({ pledge: 1 }), quest: lane(1, 0), story: lane(2, task) }));
  heard(0);
  quests.frame(0.1, true, false);
  assert.equal(quests.tracked?.name, opening.name, 'the road, the first under way');
  makeActive(house.id);
  assert.equal(quests.tracked?.name, house.name, 'the story, made active');
  assert.equal(quests.tracked?.task, house.tasks[0]?.task);
  heard(1);
  quests.frame(0.1, true, false);
  assert.deepEqual(
    noticed.filter((notice) => notice.title === 'Step done').map((notice) => notice.line),
    [house.tasks[0]?.task],
    'the story’s step, told once',
  );
  makeActive(opening.id);
  assert.equal(quests.tracked?.name, opening.name, 'the road again');
});

test("Hask's fall, once said, is taken for what follows it: Thule's orders' plate", async () => {
  const voice = { play: () => Promise.resolve(), frame: () => undefined, fightBegins: () => undefined };
  const read = castOf(cast);
  const quests = new Quests(
    { cast: read, scenes: questScenes(read), notify: () => undefined },
    () => voice,
    () => 0,
  );
  const number = QUESTS.findIndex((line) => line.id === 'under-the-downs') + 1;
  const tasks = QUESTS[number - 1]?.tasks.map((task) => task.id) ?? [];
  const onTask = (task: string): QuestState => ({
    ...{ quest: number, task: tasks.indexOf(task), counts: [], done: [1, 1, 1, 1, 0], choices: [], at: null },
  });
  const heard = (task: string) =>
    quests.hear(state({ standing: standing({ pledge: 1 }), quest: null as never, story: onTask(task) }));
  heard('bailiff-hask');
  quests.frame(0.1, true, false);
  assert.deepEqual(quests.takeSaid(), []);
  heard('thules-orders');
  for (let frame = 0; frame < 5; frame++) {
    quests.frame(0.1, true, false);
    await new Promise((resolve) => setImmediate(resolve));
  }
  const said = quests.takeSaid();
  assert.ok(said.includes('haskFalls'), said.join(', '));
  assert.deepEqual(quests.takeSaid(), [], 'each taken once');
  const reels = reelsOf(underDowns, PICTURE_KEYS);
  assert.equal(said.map((scene) => reelAfter(reels, scene)).find(Boolean), 'orders');
});
