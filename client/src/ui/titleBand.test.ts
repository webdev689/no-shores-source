import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Node } from './node.ts';
import { bandWidth, titleBand } from './titleBand.ts';

test('the title band holds the title in pale capitals, as wide as reckoned, across a figure as wide as asked', () => {
  const band = titleBand('fathomless', 1);
  assert.ok(band);
  const texts = (node: Node): string[] => [
    ...(typeof node.text?.words === 'string' ? [node.text.words] : []),
    ...(node.children ?? []).flatMap((child) => (child ? texts(child) : [])),
  ];
  assert.deepEqual(texts(band), ['FATHOMLESS']);
  assert.ok(bandWidth('fathomless') > 'FATHOMLESS'.length * 6);
  const across = titleBand('fathomless', 1, { across: 240 });
  const middle = across?.children?.[1];
  assert.ok(middle && middle.width === 240 - 16, 'its middle and two ends span what is asked');
  assert.equal(titleBand(null), null, 'none worn shows nothing');
});
