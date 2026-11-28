import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Child } from '../ui/node.ts';
import type { UiEvent } from '../ui/ui.ts';
import { fakeInterface } from '../ui/uiForTests.ts';
import { EntranceCardView } from './entranceCard.ts';
import { fakeWindow } from './pageForTests.ts';

test('the pad’s B closes an entrance’s card, as Escape does', () => {
  fakeWindow();
  const pressed: string[] = [];
  const view = new EntranceCardView({
    enter: () => void pressed.push('enter'),
    close: () => void pressed.push('close'),
    find: () => void pressed.push('find'),
    stop: () => void pressed.push('stop'),
  });
  view.show({
    name: 'The Mire Cells',
    tier: 'Normal · Level 5',
    rank: 0,
    rules: [],
    modifiers: [],
    pays: '',
    shut: null,
    finds: null,
  });
  const { ui, step } = fakeInterface(1280, 720);
  let built: Child = null;
  const frame = (events: UiEvent[] = []) =>
    step(() => ({ width: 'grow', height: 'grow', children: [(built = view.layer(ui))] }), events);
  frame();
  frame();
  assert.ok(built, 'the card stands');
  frame([{ kind: 'pad', button: 'back' }]);
  assert.deepEqual(pressed, ['close']);
});

test("a long name wraps within the entrance's card, its skulls beside it, at every size the card is shown", () => {
  for (const [width, height] of [
    [1024, 640],
    [1280, 720],
    [1920, 1080],
  ] as const) {
    fakeWindow();
    const view = new EntranceCardView({ enter: () => {}, close: () => {}, find: () => {}, stop: () => {} });
    view.show({
      name: 'The Charnel House of Isembard',
      tier: 'Abyss · Level 30',
      rank: 2,
      rules: [],
      modifiers: [],
      pays: '',
      shut: null,
      finds: null,
    });
    const { ui, step } = fakeInterface(width, height);
    const frame = () => step(() => ({ width: 'grow', height: 'grow', children: [view.layer(ui)] }));
    frame();
    frame();
    const name = ui.laid.find((each) => each.node.text?.words === 'THE CHARNEL HOUSE OF ISEMBARD');
    const skulls = ui.laid.find((each) => each.node.label === '3 of 3 skulls');
    let card = name?.parent;
    while (card?.parent && card.node.float === undefined) card = card.parent;
    assert.ok(name && skulls && card, `${width} by ${height}`);
    assert.ok(name.box.x >= card.box.x && skulls.box.x + skulls.box.width <= card.box.x + card.box.width, 'inside');
    const middle = skulls.box.y + skulls.box.height / 2;
    assert.ok(middle > name.box.y && middle < name.box.y + name.box.height, 'level with the name');
  }
});
