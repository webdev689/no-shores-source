import assert from 'node:assert/strict';
import { test } from 'node:test';
import { devOnlyIgnored } from './devAddress.ts';

/** What `run` writes to the console's errors. */
function errorsOf(run: () => void): string[] {
  const said: string[] = [];
  const own = console.error;
  console.error = (...words: unknown[]) => void said.push(words.join(' '));
  try {
    run();
  } finally {
    console.error = own;
  }
  return said;
}

test('a production page asked for a development-only parameter says, once each, that it ignores it', () => {
  const said = errorsOf(() =>
    assert.deepEqual(devOnlyIgnored('?at=overlook-social&spawn=&offline&minute=29891530&bots=4&run=x', false), [
      'minute',
      'bots',
      'run',
    ]),
  );
  assert.deepEqual(said, [
    '&minute= needs a development build (npm run dev, or NODE_ENV=development): this page ignores it',
    '&bots= needs a development build (npm run dev, or NODE_ENV=development): this page ignores it',
    '&run= needs a development build (npm run dev, or NODE_ENV=development): this page ignores it',
  ]);
});

test('a development page, and an address with none of them, say nothing', () => {
  assert.deepEqual(
    errorsOf(() => devOnlyIgnored('?minute=1&hour=6&public=raid', true)),
    [],
  );
  assert.deepEqual(
    errorsOf(() => devOnlyIgnored('?at=overlook-social&spawn=1,2&offline&view=first', false)),
    [],
  );
});
