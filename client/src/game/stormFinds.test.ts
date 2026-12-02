import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SeenFlotsam } from '../network/seaHarbour.ts';
import { wrackMarks, wrackProps } from './stormFinds.ts';

const piece = (id: number, kind: SeenFlotsam['kind']): SeenFlotsam => ({ player: 1, id, at: [100, 200], kind });

test('a storm’s wrack bobs where the sea laid it, at the ships’ drawn size; a fight’s crates are not drawn here', () => {
  const props = wrackProps([piece(1, 'wrack'), piece(2, 'crate')], 3, 4, null, 3);
  assert.equal(props.length, 1);
  const [wrack] = props;
  assert.equal(wrack?.module, 'storm-wrack');
  assert.deepEqual(wrack?.at, [100, 200, 0]);
  assert.equal(wrack?.scale, 4);
  assert.ok(Math.abs(wrack?.roll ?? 1) <= 0.22, 'it rocks a little');
  const later = wrackProps([piece(1, 'wrack')], 4.5, 4, null, 4.5)[0];
  assert.notEqual(later?.roll, wrack?.roll, 'and keeps rocking');
});

test('a gold mark stands over each storm find, as large on the screen near and far', () => {
  const near = wrackMarks([piece(1, 'wrack'), piece(2, 'barrel')], [100, 260, 5], 0, 1);
  assert.equal(near.length, 4 * 3 * 7, 'four triangles of three corners, for the wrack alone');
  const far = wrackMarks([piece(1, 'wrack')], [100, 6200, 5], 0, 1);
  const height = (vertices: number[]) => (vertices[2] ?? 0) - (vertices[7 * 3 + 7 + 2] ?? 0);
  const width = (vertices: number[], awayM: number) => Math.abs(height(vertices)) / awayM;
  assert.ok(Math.abs(width(far, 6000) - width(near, 60)) < 0.002, 'the same share of its distance');
  assert.deepEqual(near.slice(3, 7), [1, 0.8, 0.25, 1], 'gold, as a fight’s flotsam');
});
