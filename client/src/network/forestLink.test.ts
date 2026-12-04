import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { exploreHref, FOREST_HUBS, forestAsked } from './forestLink.ts';

test('a page playing alone asks for the block of the forest at its whole depth from 1', () => {
  assert.equal(forestAsked('?offline&at=underbough&forest=3'), 3);
  assert.equal(forestAsked('?at=underbough&forest=1&offline'), 1);
  assert.equal(forestAsked('?offline&forest=1000000'), 1_000_000, 'the forest has no end');
  for (const depth of ['0', '-2', '2.5', 'deep', '', '1e3', '0x10', '+3', '03', '%203'])
    assert.equal(forestAsked(`?offline&at=underbough&forest=${depth}`), null, depth);
  assert.equal(forestAsked('?offline&at=underbough'), null, 'none asked');
});

test('a page online never asks for a block, as its room judges an arrival by the trip kept', () => {
  assert.equal(forestAsked('?at=underbough&forest=3'), null);
  assert.equal(forestAsked('?room=ws://127.0.0.1:8787&at=underbough&forest=3'), null);
});

test("the link to a block of a hub town's forest is read back as that block, alone, in that hub town", () => {
  const href = exploreHref('underbough', 7);
  const asking = new URLSearchParams(href);
  assert.ok(asking.has('offline'));
  assert.equal(asking.get('at'), 'underbough');
  assert.equal(forestAsked(href), 7);
  assert.equal(new URLSearchParams(exploreHref('a hub&more', 1)).get('at'), 'a hub&more', 'its id kept whole');
});

test('the hub towns with a forest are those the forests are written for', async () => {
  const folder = new URL('../../../content/explore/', import.meta.url);
  const hubs: string[] = [];
  for (const name of (await readdir(folder)).filter((each) => each.endsWith('.json'))) {
    const file = JSON.parse(await readFile(new URL(name, folder), 'utf8')) as { hub?: unknown };
    if (typeof file.hub === 'string') hubs.push(file.hub);
  }
  assert.ok(hubs.length > 0, 'a forest is written');
  assert.deepEqual([...FOREST_HUBS].sort(), hubs.sort());
});
