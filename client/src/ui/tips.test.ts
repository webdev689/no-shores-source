import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Node } from './node.ts';
import { lineHeight, widthOf } from './text.ts';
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
  assert.deepEqual([tip.x, tip.y], [box.x + into, box.y + lineHeight(1) + 4], 'just under the word, at its start');
  step(ROOT, [{ kind: 'pointer', x: box.x + into + 4, y: box.y + 3 }]);
  assert.deepEqual(said, ['Takes more.'], 'said once while it stays');
  step(ROOT, [{ kind: 'pointer', x: box.x + 2, y: box.y + 3 }]);
  assert.equal(ui.boxOf('word-tip'), null, 'none over the untipped words');
});

test('a tipped word on a wrapped, centred, padded line opens its tip where it is drawn', () => {
  const words = [{ words: 'Many plain words then ' }, { words: 'Exposed', style: 'bold' as const, tip: 'Takes more.' }];
  const root: Node = {
    padding: 20,
    children: [{ id: 'words', width: 150, padding: [4, 6], text: { words, align: 'center' } }],
  };
  const { ui, step } = fakeInterface();
  step(root);
  const laid = ui.laid.find((each) => each.node.id === 'words');
  assert.ok(laid);
  const row = laid.lines.findIndex((line) => line.some((span) => span.tip));
  assert.ok(row > 0, 'the tipped word wrapped onto a later line');
  const line = laid.lines[row] ?? [];
  const drawn = (spans: typeof line) => widthOf(FAKE_FACE, spans.map((span) => span.words).join(''), 1);
  const start = laid.box.x + 6 + Math.floor((laid.box.width - 12 - drawn(line)) / 2);
  const into =
    start +
    drawn(
      line.slice(
        0,
        line.findIndex((span) => span.tip),
      ),
    );
  const top = laid.box.y + 4 + row * lineHeight(1);
  step(root, [{ kind: 'pointer', x: into + 2, y: top + 2 }]);
  const tip = ui.boxOf('word-tip');
  assert.ok(tip, 'the tip opens on the wrapped word');
  assert.deepEqual([tip.x, tip.y], [into, top + lineHeight(1) + 4]);
  step(root, [{ kind: 'pointer', x: into - 3, y: top + 2 }]);
  assert.equal(ui.boxOf('word-tip'), null, 'none just before it');
});

test("a tipped word on what lets the pointer through, as an item's hover card, opens no tip", () => {
  const root: Node = { padding: 20, children: [{ through: true, children: [ROOT] }] };
  const { ui, step } = fakeInterface();
  step(root);
  const box = ui.boxOf('words');
  assert.ok(box);
  step(root, [{ kind: 'pointer', x: box.x + widthOf(FAKE_FACE, 'Hit an ', 1) + 3, y: box.y + 3 }]);
  assert.equal(ui.boxOf('word-tip'), null);
});
