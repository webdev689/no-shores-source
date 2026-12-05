import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Node } from './node.ts';
import { widthOf } from './text.ts';
import { FAKE_FACE, fakeInterface } from './uiForTests.ts';

const ROOT: Node = {
  padding: 20,
  children: [
    {
      id: 'words',
      text: {
        words: [{ words: 'Hit an ' }, { words: 'Exposed', style: 'bold', tip: 'Takes more.' }, { words: ' foe' }],
      },
    },
  ],
};

test("a tipped word's tip shows under it while the pointer stands on it, said once, and goes off it", () => {
  const { ui, step } = fakeInterface();
  const said: string[] = [];
  ui.speak = (words) => said.push(words);
  step(ROOT);
  const box = ui.boxOf('words');
  assert.ok(box);
  const into = widthOf(FAKE_FACE, 'Hit an ', 1);
  step(ROOT, [{ kind: 'pointer', x: box.x + into + 3, y: box.y + 3 }]);
  const tip = ui.boxOf('word-tip');
  assert.ok(tip, 'the tip shows on the word');
  assert.ok(tip.y >= box.y + 3 && tip.x >= box.x + into - 1, `under the word: ${JSON.stringify(tip)}`);
  step(ROOT, [{ kind: 'pointer', x: box.x + into + 4, y: box.y + 3 }]);
  assert.deepEqual(said, ['Takes more.'], 'said once while it stays');
  step(ROOT, [{ kind: 'pointer', x: box.x + 2, y: box.y + 3 }]);
  assert.equal(ui.boxOf('word-tip'), null, 'none over the untipped words');
});
