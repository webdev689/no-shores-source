import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import { item, state } from '../../network/gearForTests.ts';
import type { UiEvent } from '../../ui/ui.ts';
import { fakeInterface, wordsIn } from '../../ui/uiForTests.ts';
import { Holds } from '../gearHold.ts';
import { sizesOf } from '../gearNodes.ts';
import { STOCK } from '../gearScreen.ts';
import type { MenuContext } from '../menuPage.ts';
import { COUNTERS, QUESTS } from '../quests/questBook.ts';
import { TAKE } from './athericOffer.ts';
import { npcOpened, npcPage } from './npcScreen.ts';

// The keeper's thanks are typed a frame at a time, and no frame comes here.
globalThis.requestAnimationFrame ??= () => 0;

/** A keeper's screen drawn frame by frame for a player of `level` holding `held`, with every ask it made. */
function screenOf(
  kind: 'armorsmith' | 'mage' | 'stormcallers',
  level: number,
  held: GearState['athericBounties'] = [],
  [across, down] = [1280, 720],
  quest: GearState['quest'] = state({}).quest,
) {
  const { ui, step } = fakeInterface(across, down);
  const asked: GearAsk[] = [];
  const holds = new Holds(() => 0);
  let gear: GearState = { ...state({}), level, athericBounties: held, quest };
  const context = (): MenuContext =>
    ({
      ui,
      gear,
      sizes: sizesOf(across, down, 1),
      room: { width: across, height: down - 120 },
      holds,
      ask: (ask: GearAsk) => asked.push(ask),
      card: () => undefined,
      picture: () => null,
      forge: null,
    }) as unknown as MenuContext;
  npcOpened(kind);
  let page = npcPage(context(), kind);
  const frame = (events: UiEvent[] = []) =>
    step(() => {
      holds.frame(ui);
      page = npcPage(context(), kind);
      holds.end();
      return page;
    }, events);
  frame();
  frame();
  const regear = (changed: Partial<GearState>) => (gear = { ...gear, ...changed });
  return { ui, asked, frame, regear, said: () => wordsIn(page) };
}

test('the Armorsmith offers the Reefwall from level 22, its words and every step to come, and Take asks for it (ask 105)', () => {
  const low = screenOf('armorsmith', 21);
  assert.ok(!low.said().includes('THE REEFWALL'), 'not before its level');
  const { ui, asked, frame, said } = screenOf('armorsmith', 22);
  assert.ok(said().includes('THE REEFWALL'));
  assert.ok(said().includes('From the Armorsmith'));
  assert.ok(said().some((line) => line.includes('A shield that grew.')));
  assert.ok(said().includes('1. Gather the coral, the iron and the boss'));
  assert.ok(said().includes('Living Coral') && said().includes('The Old Boss'));
  assert.deepEqual(asked, [], 'opening the screen takes nothing');
  const box = ui.boxOf(TAKE);
  assert.ok(box, 'Take is laid');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const press = () =>
    frame([
      { kind: 'pointer', x, y },
      { kind: 'down', x, y, button: 0 },
      { kind: 'up', x, y, button: 0 },
    ]);
  press();
  press();
  assert.deepEqual(
    asked,
    [{ kind: ASKS.takeQuest, column: COUNTERS['armorsmith'] }],
    'once while the room has not answered',
  );
});

test('on a phone the card takes the whole width and the story stands under it', () => {
  const { ui } = screenOf('armorsmith', 22, [], [390, 800]);
  const card = ui.boxOf('atheric-the_reefwall');
  const take = ui.boxOf(TAKE);
  assert.ok(card && take, 'laid');
  assert.ok(card.width > 300, `the card ${card.width} wide`);
});

test('the Mage offers Deepwatch from level 24; held or finished, neither keeper offers again', () => {
  assert.ok(screenOf('mage', 24).said().includes('DEEPWATCH'));
  assert.ok(!screenOf('mage', 23).said().includes('DEEPWATCH'));
  const held = [{ id: 'deepwatch', step: 0, count: 0, finished: false }];
  assert.ok(!screenOf('mage', 30, held).said().includes('DEEPWATCH'), 'held');
  const done = [{ id: 'the_reefwall', step: 0, count: 0, finished: true }];
  assert.ok(!screenOf('armorsmith', 30, done).said().includes('THE REEFWALL'), 'finished');
});

test('opening the screen of a keeper a held quest’s step is said to tells the room the word, once', () => {
  const brought = [{ id: 'the_reefwall', step: 1, count: 0, finished: false, pieces: ['living_coral'] }];
  const { asked, frame } = screenOf('armorsmith', 30, brought);
  frame();
  assert.deepEqual(asked, [{ kind: ASKS.speakWith, column: COUNTERS['armorsmith'] }]);
  const soles = [{ id: 'driftwalkers', step: 0, count: 0, finished: false }];
  assert.equal(screenOf('armorsmith', 30, soles).asked.length, 1, 'the soles brought');
  assert.deepEqual(screenOf('mage', 30, soles).asked, [], 'not the Mage’s word');
});

test('a held quest’s word with a keeper is told while that keeper’s own quest still waits to be acquired', () => {
  // The Stormcallers offer their own quest; the Storm-Split Stave found, Gullwing's first step is their word.
  const theirs = QUESTS.findIndex((line) => line.offer?.keeper === 'stormcallers');
  const line = QUESTS[theirs];
  assert.ok(line?.offer, 'the Stormcallers offer a quest of their own');
  const from = line.offer.at === undefined ? 0 : line.tasks.findIndex((task) => task.id === line.offer?.at);
  const waiting = {
    quest: theirs + 1,
    task: from,
    counts: [] as number[],
    done: [0, 0, 0, 0],
    choices: [0, 0, 0],
    at: null,
    offered: COUNTERS['stormcallers'] ?? 0,
  };
  const stave = [{ id: 'gullwing', step: 0, count: 0, finished: false }];
  const { asked, said } = screenOf('stormcallers', 30, stave, [1280, 720], waiting);
  assert.ok(
    said().some((words) => words.toUpperCase().includes(line.name.toUpperCase())),
    'their quest offered',
  );
  assert.deepEqual(asked, [{ kind: ASKS.speakWith, column: COUNTERS['stormcallers'] }], 'the stave brought');
  assert.deepEqual(screenOf('stormcallers', 30, [], [1280, 720], waiting).asked, [], 'no word asked of them');
});

test('a focus on Take moves on once the quest is taken and Take is gone, so the keys and the pad keep their place', () => {
  const { ui, frame, regear } = screenOf('armorsmith', 22);
  // The Armorsmith's stock beside it, for the focus to move to.
  regear({ wares: Array.from({ length: STOCK[0] }, (_none, id) => item({ id, kind: 13, price: 600 })) });
  frame();
  ui.focusOn(TAKE);
  frame();
  assert.equal(ui.focusedId, TAKE);
  regear({ athericBounties: [{ id: 'the_reefwall', step: 0, count: 0, finished: false }] });
  frame();
  frame();
  assert.ok(ui.focusedId?.startsWith('npc-') && ui.focusedId !== TAKE, `the focus moved to a ware: ${ui.focusedId}`);
});
