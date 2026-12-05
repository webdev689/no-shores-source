import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inSentence } from './inSentence.ts';

test('a name beginning “The” reads “the” inside a sentence, any other as it is', () => {
  assert.equal(`Back to ${inSentence('The Greatpine Stand')}`, 'Back to the Greatpine Stand');
  assert.equal(`Begin ${inSentence("The Reckoner's Vault")}`, "Begin the Reckoner's Vault");
  assert.equal(inSentence('Underbough'), 'Underbough');
  assert.equal(inSentence('Theirwood'), 'Theirwood', 'a word that only begins with the letters');
  assert.equal(inSentence('Hartswood by The Mere'), 'Hartswood by The Mere', 'its start alone');
});
