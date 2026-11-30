import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Foot } from './foot.ts';
import type { Use } from './footGear.ts';

/** A Foot whose E offers `using`, its walker telling `said` of getting down, and `said` of each use run. */
function footOffering(using: Use, said: string[]): Foot {
  const walker = { getDown: () => said.push('down') };
  return Object.assign(Object.create(Foot.prototype) as Foot, {
    using,
    context: { walker },
    hold: { begin: () => undefined },
    held: { gear: null, alone: null },
  });
}

test('E from the saddle gets the rider down before the use runs; a use E cannot do there leaves them riding', () => {
  const said: string[] = [];
  footOffering({ words: 'Open', run: () => said.push('open') }, said).use();
  assert.deepEqual(said, ['down', 'open'], 'down first, so the room hears it on the same input as the ask');
  said.length = 0;
  footOffering({ words: 'Full', run: () => said.push('refused'), idle: true }, said).use();
  assert.deepEqual(said, ['refused'], 'a refusal shows, and the rider stays up');
});
