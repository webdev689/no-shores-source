import assert from 'node:assert/strict';
import { test } from 'node:test';

import { POST_FLAIRS, RULES } from './law/words.ts';
import { runLayout } from './layout/build.ts';
import { MOST_STEPS, setupStep } from './setup.ts';
import { SubredditForTests } from './subredditForTests.ts';

/** A clock that moves a second each time it is read, so a step runs out of time after a few writes. */
function ticking(start: number) {
  let now = start;
  return () => (now += 1000);
}

test('a setup too long for one step pauses, carries on in the next steps, and sends the result once', async () => {
  const subreddit = new SubredditForTests();
  let steps = 0;
  let outcome = 'paused';
  for (let step = 1; outcome === 'paused'; step++) {
    const now = step * 100_000;
    const ask = { subreddit: 'noshores', chain: 'build-1', step, now, clock: ticking(now) };
    outcome = await setupStep(subreddit, subreddit, ask, async () => void steps++);
    assert.ok(step < 40, 'the chain ends');
  }
  assert.equal(outcome, 'done');
  assert.ok(steps > 1, `it took ${steps + 1} steps`);
  assert.deepEqual(
    subreddit.ruleNames,
    RULES.map((rule) => rule.name),
    'no rule made twice',
  );
  assert.equal(subreddit.postFlairs.length, POST_FLAIRS.length, 'no flair made twice');
  assert.equal(subreddit.posts.size, 1, 'one welcome post');
  assert.deepEqual(subreddit.notices, ['No Shores: the setup is done']);
  assert.match(subreddit.noticeBodies[0]!, /wiki\/noshores\/setup/);
  assert.equal(await subreddit.get('layout:claim'), '', 'the claim is given up at the end');
});

test("a paused chain keeps its claim, so another build waits, but the chain's own next step goes on", async () => {
  const subreddit = new SubredditForTests();
  const paused = await runLayout(subreddit, subreddit, 'noshores', true, 0, { chain: 'a', stopAt: 0, clock: () => 1 });
  assert.deepEqual([paused.ran, paused.finished], [true, false]);
  const other = await runLayout(subreddit, subreddit, 'noshores', true, 5, { chain: 'b', stopAt: 1e9, clock: () => 5 });
  assert.equal(other.ran, false);
  const own = await runLayout(subreddit, subreddit, 'noshores', true, 6, { chain: 'a', stopAt: 1e9, clock: () => 6 });
  assert.deepEqual([own.ran, own.finished], [true, true]);
});

test('with the wiki off, the result says to turn it on; a chain past its last step stops and says so', async () => {
  const subreddit = new SubredditForTests();
  subreddit.heldFacts = { ...subreddit.heldFacts, wiki: false };
  const ask = { subreddit: 'noshores', chain: 'c', step: 1, now: 0, clock: () => 0 };
  assert.equal(await setupStep(subreddit, subreddit, ask, async () => {}), 'done');
  assert.match(subreddit.noticeBodies[0]!, /Turn on the wiki, then run the setup again/);

  const late = { ...ask, chain: 'd', step: MOST_STEPS + 1 };
  assert.equal(await setupStep(subreddit, subreddit, late, async () => {}), 'stopped');
  assert.equal(subreddit.notices.at(-1), 'The No Shores setup stopped');
});
