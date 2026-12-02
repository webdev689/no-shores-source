import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SeenFlotsam } from '../network/seaHarbour.ts';
import { wrackProps } from './stormFinds.ts';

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
