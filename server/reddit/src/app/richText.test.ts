import assert from 'node:assert/strict';
import { test } from 'node:test';

import { guidePost } from '../law/guide.ts';
import { richTextOf } from './richText.ts';

test('the welcome post opens on its picture, then keeps every block in order with its links', () => {
  const { blocks } = guidePost('NoShores');
  const document = JSON.parse(richTextOf(blocks, { mediaUrl: 'https://i.redd.it/x.png', caption: 'Night' }).build());
  const [first, ...rest] = document.document;
  assert.equal(first.e, 'img');
  assert.equal(first.c, 'Night');
  assert.equal(rest.length, blocks.length);
  assert.deepEqual(
    rest.map((element: { e: string }) => element.e),
    blocks.map((block) => ('heading' in block ? 'h' : 'paragraph' in block ? 'par' : 'list')),
  );
  assert.match(JSON.stringify(rest[1]), /"u":"https:\/\/noshores\.online\/play\/"/);
});

test('without a picture the post starts on its words', () => {
  const document = JSON.parse(richTextOf(guidePost('NoShores').blocks, undefined).build());
  assert.equal(document.document[0].e, 'par');
});
