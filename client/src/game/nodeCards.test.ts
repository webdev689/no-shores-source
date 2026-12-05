import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { NODE_WIDTH_M } from './nodeCards.ts';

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
