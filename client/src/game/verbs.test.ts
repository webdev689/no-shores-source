import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Span } from '../ui/node.ts';
import { verbSpans } from './verbs.ts';

const tipped = (spans: string | readonly Span[]) =>
  typeof spans === 'string' ? [] : spans.filter((span) => span.tip).map((span) => span.words);

test('each verb a perk or an Art names is bold and tipped, the words around it as they were', () => {
  const spans = verbSpans('A shot that lands on an Exposed foe Charges it.');
  assert.ok(typeof spans !== 'string');
  assert.equal(spans.map((span) => span.words).join(''), 'A shot that lands on an Exposed foe Charges it.');
  assert.deepEqual(tipped(spans), ['Exposed', 'Charges']);
  assert.ok(spans.filter((span) => span.tip).every((span) => span.style === 'bold'));
  assert.match(spans.find((span) => span.words === 'Exposed')?.tip ?? '', /takes 15% more damage/);
  assert.deepEqual(tipped(verbSpans('A kill gives you Crit, Haste and Linked.')), ['Crit', 'Haste', 'Linked']);
  assert.deepEqual(tipped(verbSpans('A riposte Veils you for 3 seconds.')), ['Veils']);
});

test("words with no verb, a crit in lower case, and the Veiled's house are left as they are", () => {
  for (const words of ['Strikes 10% harder.', 'A crit deals more.', 'Banner of the Veiled', "Veiled's quest"])
    assert.equal(verbSpans(words), words);
  assert.deepEqual(tipped(verbSpans('Exposingly')), []);
});

test('a status after "the" is still the status: only the Veiled are a house', () => {
  assert.deepEqual(tipped(verbSpans('Blows on the Exposed foe and the Charged one land harder.')), [
    'Exposed',
    'Charged',
  ]);
});
