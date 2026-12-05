import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { QuestState } from '../../network/questMessages.ts';
import { foeDress } from '../../player/foeDress.ts';
import type { FoeType } from '../../rules/roster.ts';
import { QUESTS } from './questBook.ts';
import { FIGURE_MOVES, FigureGlides, cratesCarried, questActors } from './questFigures.ts';
import { ROSTER_LOOKS, faceOf } from './questLooks.ts';

const COLLECTOR: FoeType = {
  type: 7,
  name: 'Collector',
  faction: 1,
  factionName: 'The Grey Tithe',
  domain: 'land',
  role: 0,
  ranks: [1],
  right: null,
  left: null,
};
/** The Collector's look on the wire. */
const COLLECTOR_LOOK = ROSTER_LOOKS + COLLECTOR.type;

test("a figure's look is a roster type's; one the roster does not hold is none", () => {
  assert.deepEqual(faceOf(COLLECTOR_LOOK, [COLLECTOR])?.dress, foeDress(COLLECTOR), 'the Collector');
  assert.equal(faceOf(ROSTER_LOOKS + 99, [COLLECTOR]), null);
  assert.equal(faceOf(1, [COLLECTOR]), null, 'under the roster looks');
});

/** The Lamplighters' quest at its first task, with the step's fields `more`. */
function lamp(more: Partial<QuestState> = {}): QuestState {
  const quest = QUESTS.findIndex((each) => each.id === 'lamplighters-quest');
  return { quest: quest + 1, task: 0, counts: [], done: [0, 0, 0, 0], choices: [0, 0, 0], at: null, ...more };
}

test('the figures a step walks stand where the room sends them, going or standing by their state, facing as sent', () => {
  const figures = [
    { look: COLLECTOR_LOOK, x: 10, y: 20, z: 3, facing: 1.2, state: 1 },
    { look: COLLECTOR_LOOK, x: 11, y: 21, z: 3, facing: 0.4, state: 4 },
    { look: COLLECTOR_LOOK, x: 0, y: 0, z: 0, facing: 0, state: 2 },
    { look: 999, x: 0, y: 0, z: 0, facing: 0, state: 1 },
    { look: COLLECTOR_LOOK, x: 50, y: 60, z: 2, facing: 2.5, state: 3 },
  ];
  const actors = questActors(lamp({ figures }), [COLLECTOR]);
  assert.deepEqual(
    actors.map(({ anim, x, y, z, facing }) => [anim, x, y, z, facing]),
    [
      ['walk', 10, 20, 3, 1.2],
      ['idle', 11, 21, 3, 0.4],
      ['walk', 0, 0, 0, 0],
      ['idle', 50, 60, 2, 2.5],
    ],
    'walking; held by its alarm; a quarry that noticed walking back; a look none knows left out; arrived, standing',
  );
  assert.equal(new Set(actors.map((actor) => actor.id)).size, 4, 'each its own figure');
  assert.deepEqual(FIGURE_MOVES, ['walk', 'idle'], 'the moves warmed');
  assert.deepEqual(questActors(undefined, []), []);
  assert.deepEqual(questActors(lamp({ figures, claimed: false }), [COLLECTOR]), []);
});

test("a figure is drawn between the room's words, turning the short way round", () => {
  const glides = new FigureGlides();
  const word = (facing: number, x: number) => ({ look: 1, x, y: 0, z: 0, facing, state: 1 });
  glides.heard([word(3, 0)], 0);
  glides.heard([word(-3, 2.4)], 200);
  const half = glides.place(0, 300);
  assert.ok(half);
  assert.equal(half[0], 1.2, 'half way along');
  assert.ok(Math.abs(Math.abs(half[3]) - Math.PI) < 1e-9, `through south, not round by north: ${half[3]}`);
  assert.equal(glides.place(0, 400)?.[3], -3, 'at the newest word');
});

test('the porter followed to the ship carries a sealed crate at his hands, toward the eye; no other step’s figure does', () => {
  const tollhaven = QUESTS.findIndex((quest) => quest.id === 'tollhaven');
  const task = QUESTS[tollhaven]?.tasks.findIndex((each) => each.id === 'follow-the-porter') ?? -1;
  const porter = { look: COLLECTOR_LOOK, x: 10, y: 20, z: 3, facing: 0, state: 1 };
  const story: QuestState = {
    quest: tollhaven + 1,
    task,
    counts: [],
    done: [],
    choices: [],
    at: null,
    figures: [porter],
  };
  const actors = questActors(lamp({ figures: [porter] }), [COLLECTOR]);
  const crate = cratesCarried(story, actors, [10, 30, 4]);
  assert.deepEqual(
    crate.map(({ module, lid }) => [module, lid]),
    [
      ['chest', 0],
      ['chest-lid', 0],
    ],
    'a chest, shut',
  );
  const [body] = crate;
  assert.ok(
    body && body.at[1] > 20 && body.at[2] > 3 && body.scale < 1,
    `small, at his hands, toward the eye: ${body?.at}`,
  );
  assert.deepEqual(cratesCarried(lamp(), actors, [10, 30, 4]), [], 'a house’s quest’s figure carries none');
  const between = cratesCarried({ ...story, figures: [] }, actors, [10, 30, 4]);
  assert.deepEqual(between, [], "nor one walked on the house's quest while the story waits at the porter");
});
