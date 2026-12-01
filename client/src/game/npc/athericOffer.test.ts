import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKS, type GearAsk, type GearState } from '../../network/gearMessages.ts';
import { state } from '../../network/gearForTests.ts';
import type { UiEvent } from '../../ui/ui.ts';
import { fakeInterface, wordsIn } from '../../ui/uiForTests.ts';
import { Holds } from '../gearHold.ts';
import { sizesOf } from '../gearNodes.ts';
import type { MenuContext } from '../menuPage.ts';
import { COUNTERS } from '../quests/questBook.ts';
import { TAKE } from './athericOffer.ts';
import { npcOpened, npcPage } from './npcScreen.ts';

// The keeper's thanks are typed a frame at a time, and no frame comes here.
globalThis.requestAnimationFrame ??= () => 0;

/** A keeper's screen drawn frame by frame for a player of `level` holding `held`, with every ask it made. */
function screenOf(
  kind: 'armorsmith' | 'mage',
  level: number,
  held: GearState['athericBounties'] = [],
  [across, down] = [1280, 720],
) {
  const { ui, step } = fakeInterface(across, down);
  const asked: GearAsk[] = [];
  const holds = new Holds(() => 0);
  const gear: GearState = { ...state({}), level, athericBounties: held };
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
  return { ui, asked, frame, said: () => wordsIn(page) };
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
