import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { Card } from '../player/cards.ts';
import { PX_PER_M } from '../player/figures.ts';
import { NODE_WIDTH_M, loadNodeCards, nodeCardsOf, nodePicturePath } from './nodeCards.ts';

test('each node the room pictures stands its resource’s picture where the room stands it, feet at its height', async () => {
  const asked: string[] = [];
  const strip = (path: string) => {
    asked.push(path);
    const shown = path !== nodePicturePath('sunstone');
    return Promise.resolve(shown ? { width: 64, height: 96, data: new Uint8ClampedArray(64 * 96 * 4) } : null);
  };
  const make = (_pixels: Uint8Array, width: number, height: number, root: readonly [number, number]) =>
    ({ texture: null, width, height, root }) as unknown as Card;
  loadNodeCards(strip, make);
  await new Promise((done) => setTimeout(done, 0));
  assert.equal(asked.length, Object.keys(NODE_WIDTH_M).length, 'each resource’s picture');
  const vein = { index: 4, x: 10, y: 20, z: 3, skill: 1, picture: 1 };
  const [card, ...more] = nodeCardsOf([
    vein,
    { ...vein, index: 5, picture: 3 },
    { index: 6, x: 0, y: 0, z: 0, skill: 1, placement: 2 },
  ]);
  assert.equal(more.length, 0, 'none for a picture not come, nor a node pictured as an island’s piece');
  assert.deepEqual([card?.x, card?.y, card?.z], [10, 20, 3], 'where the room stands it');
  assert.equal(card?.card.root[1], 96, 'its feet on its bottom row');
  assert.equal(((card?.scale ?? 0) * (card?.card.width ?? 0)) / PX_PER_M, NODE_WIDTH_M.cairn_iron, 'cairn iron’s');
  assert.deepEqual(nodeCardsOf([]), [], 'none where the room stands none');
});

test('each resource stands 1.2 m to each unit of the span the forge renders its pictures at', async () => {
  const rows = JSON.parse(
    await readFile(
      new URL('../../../tools/forge/tools/sprite-forge/specs/pictures/nodes.json', import.meta.url),
      'utf8',
    ),
  ) as { pictures: Record<string, { span: number }> };
  for (const [resource, width] of Object.entries(NODE_WIDTH_M)) {
    const [standing, spent] = [rows.pictures[`nodes/${resource}`], rows.pictures[`nodes/${resource}-spent`]];
    assert.equal(width, Math.round((standing?.span ?? 0) * 1.2 * 100) / 100, resource);
    assert.equal(spent?.span, standing?.span, `${resource}: its two pictures at one scale`);
  }
});
