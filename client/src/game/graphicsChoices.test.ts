import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keptChoice } from './graphicsChoices.ts';

const CHOICES = [
  { value: 'on', words: 'On' },
  { value: 'off', words: 'Off' },
];

/** `run` on a page at `search`, keeping `kept` under the key. */
function onPage(search: string, kept: string | null, run: () => void): void {
  const page = globalThis as Record<string, unknown>;
  const was = { location: page['location'], localStorage: page['localStorage'] };
  page['location'] = { search };
  page['localStorage'] = { getItem: () => kept, setItem: () => undefined };
  try {
    run();
  } finally {
    Object.assign(page, was);
  }
}

test("a phone starts a choice at the phone's own, until one is kept; elsewhere the first", () => {
  onPage('?phone=1', null, () => assert.equal(keptChoice('k', CHOICES, 'off').get(), 'off'));
  onPage('?phone=1', 'on', () => assert.equal(keptChoice('k', CHOICES, 'off').get(), 'on', 'the kept choice stands'));
  onPage('?phone=0', null, () => assert.equal(keptChoice('k', CHOICES, 'off').get(), 'on'));
  onPage('?phone=1', null, () => assert.equal(keptChoice('k', CHOICES).get(), 'on', 'a setting with no phone choice'));
});
