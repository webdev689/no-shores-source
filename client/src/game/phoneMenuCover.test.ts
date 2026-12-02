// On a phone the menu's scrim is whole, as the world behind it is not drawn once the menu has come in (`gameFrame.ts`);
// a computer's dims the world it still draws.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCRIM_WHOLE, screenNode } from './gearShell.ts';
import { onPhone } from './phoneRig.test.ts';

const scrimOf = () => screenNode({ width: 390, height: 844 }, [], {}, {}).find((node) => node.id === 'gear-scrim');

test("a phone's menu scrim covers the margin whole; a computer's lets the world show dimmed", () => {
  onPhone(() => assert.equal(scrimOf()?.fill, SCRIM_WHOLE));
  assert.equal(scrimOf()?.fill, 'rgba(5,7,10,0.6)');
});
