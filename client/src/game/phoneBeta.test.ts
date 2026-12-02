import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAYED } from '../cinema/screen.ts';
import type { Node } from '../ui/node.ts';
import { topNode } from './gearShell.ts';
import { BETA_GOT_IT, BETA_NOTE, betaNoteNode } from './phoneBeta.ts';
import { drawnUi, middleOf, onPhone } from './phoneRig.test.ts';
import { tapNode } from './prologue/tap.ts';

/** Whether `node` or anything under it is the BETA mark. */
const wearsBeta = (node: Node | null | false | undefined): boolean =>
  !!node && (node.label === 'Beta' || (node.children ?? []).some((child) => wearsBeta(child as Node)));

const top = (): Node => topNode({ width: 'grow' }, { width: 40, height: 40 }, 390, true);

test('off a phone there is no beta: no note over the game, no mark on the menu or the tap to start', () => {
  const ui = drawnUi();
  ui.frame({ width: 1280, height: 720, scale: 1, ratio: 1 }, [], 1 / 60);
  assert.equal(betaNoteNode(ui), null);
  assert.ok(!wearsBeta(top()), 'the menu');
  PLAYED.byPhone = false;
  assert.ok(!wearsBeta(tapNode(ui, { press: 'Click to start', loading: '' }, 1, 0)), 'the tap to start');
});

test('on a phone the menu and the tap to start wear BETA, and the note stands once over the game, every finger its own until Got it is tapped', () =>
  onPhone(() => {
    const ui = drawnUi();
    const view = { width: 390, height: 844, scale: 1, ratio: 1 };
    const frame = (events: Parameters<typeof ui.frame>[1] = []) => {
      ui.frame(view, events, 1 / 60);
      ui.draw(betaNoteNode(ui) ?? { width: 1, height: 1 });
    };
    assert.ok(wearsBeta(top()), 'the menu');
    PLAYED.byPhone = true;
    try {
      assert.ok(wearsBeta(tapNode(ui, { press: 'Tap to start', loading: '' }, 1, 0)), 'the tap to start');
    } finally {
      PLAYED.byPhone = false;
    }
    frame();
    frame();
    assert.ok(ui.boxOf(BETA_NOTE), 'the note stands');
    assert.ok(ui.takes(20, 800) && ui.takes(370, 40), 'a finger anywhere is the note’s');
    const { x, y } = middleOf(ui.boxOf(BETA_GOT_IT));
    frame([{ kind: 'down', x, y, button: 0, touch: true, finger: 1 }]);
    frame([{ kind: 'up', x, y, button: 0, finger: 1 }]);
    frame();
    frame();
    assert.equal(ui.boxOf(BETA_NOTE), null, 'Got it closes it');
    assert.ok(!ui.takes(20, 800), 'and the game has its fingers back');
    assert.equal(betaNoteNode(drawnUi()), null, 'kept closed');
  }));
