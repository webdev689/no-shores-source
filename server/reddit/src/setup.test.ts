import assert from 'node:assert/strict';
import { test } from 'node:test';

import { POST_FLAIRS, RULES } from './law/words.ts';
import { claimSetup, runLayout, setupRunning } from './layout/build.ts';
import { MOST_STEPS, setupStep, startSetup } from './setup.ts';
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

test('with the wiki refused, the result says to turn it on; a chain past its last step stops and says so', async () => {
  const subreddit = new SubredditForTests();
  subreddit.heldFacts = { ...subreddit.heldFacts, wiki: false };
  subreddit.refuse = (write) => (write.startsWith('wiki ') ? 'WIKI_DISABLED' : undefined);
  const ask = { subreddit: 'noshores', chain: 'c', step: 1, now: 0, clock: () => 0 };
  assert.equal(await setupStep(subreddit, subreddit, ask, async () => {}), 'done');
  assert.match(subreddit.noticeBodies[0]!, /Turn on the wiki, then run the setup again/);
  assert.match(subreddit.noticeBodies[0]!, /- Wiki index: Reddit said "WIKI_DISABLED"/);
  assert.equal(subreddit.notices[0], 'No Shores: the setup is done, but Reddit refused 1');

  const late = { ...ask, chain: 'd', step: MOST_STEPS + 1 };
  assert.equal(await setupStep(subreddit, subreddit, late, async () => {}), 'stopped');
  assert.equal(subreddit.notices.at(-1), 'The No Shores setup stopped');
});

test('a chain that stops, past its last step or when its next step cannot be asked for, gives up its claim', async () => {
  const subreddit = new SubredditForTests();
  await claimSetup(subreddit, 'e', 0);
  const late = { subreddit: 'noshores', chain: 'e', step: MOST_STEPS + 1, now: 1000, clock: () => 1000 };
  assert.equal(await setupStep(subreddit, subreddit, late, async () => {}), 'stopped');
  assert.equal(await setupRunning(subreddit, 1000), false);

  const ask = { subreddit: 'noshores', chain: 'f', step: 1, now: 0, clock: ticking(0) };
  await assert.rejects(
    setupStep(subreddit, subreddit, ask, async () => {
      throw new Error('the scheduler said no');
    }),
  );
  assert.equal(await setupRunning(subreddit, 1000), false);
});

test("Build's claim turns a second chain away at once, and a chain that went quiet for two minutes gives way", async () => {
  const subreddit = new SubredditForTests();
  await claimSetup(subreddit, 'first', 0);
  assert.equal(await setupRunning(subreddit, 60_000), true);
  const second = await runLayout(subreddit, subreddit, 'noshores', true, 60_000, {
    chain: 'second',
    stopAt: 1e9,
    clock: () => 60_000,
  });
  assert.equal(second.ran, false);
  assert.equal(await setupRunning(subreddit, 121_000), false);
  const later = await runLayout(subreddit, subreddit, 'noshores', true, 121_000, {
    chain: 'second',
    stopAt: 1e9,
    clock: () => 121_000,
  });
  assert.equal(later.ran, true);
});

test('the result counts every part, whichever step made it, and names the welcome post and the Founder flair', async () => {
  const subreddit = new SubredditForTests();
  let outcome = 'paused';
  for (let step = 1; outcome === 'paused'; step++) {
    const now = step * 100_000;
    const ask = { subreddit: 'noshores', chain: 'g', step, now, clock: ticking(now) };
    outcome = await setupStep(subreddit, subreddit, ask, async () => {});
  }
  const report = subreddit.noticeBodies.at(-1)!;
  assert.match(report, new RegExp(`- Rules: ${RULES.length}\\.`));
  assert.match(report, new RegExp(`- Post flairs: ${POST_FLAIRS.length}\\.`));
  assert.match(report, /- Welcome post: (posted and )?pinned first\./);
  assert.equal(report.match(/- Welcome post:/g)?.length, 1, 'named once');
  assert.match(report, /- Founder flair: worn by u\/owner\./);
  assert.doesNotMatch(report, /already there/);
});

test('Build makes the first part at once, asks for the next step, and says the rest follows', async () => {
  const subreddit = new SubredditForTests();
  const asked: number[] = [];
  const said = await startSetup(
    subreddit,
    subreddit,
    { subreddit: 'noshores', chain: 'h', now: 0, clock: ticking(0) },
    async (step) => void asked.push(step),
  );
  assert.match(said, /^Made the first part of the setup; the rest builds in the background/);
  assert.deepEqual(asked, [2]);
  assert.ok(subreddit.ruleNames.length > 0, 'something was made while the moderator waited');
  assert.equal(await setupRunning(subreddit, 1), true, 'the chain keeps its claim for its next step');
});

test('when the next step cannot be scheduled, Build gives up the claim, and each press makes the next part', async () => {
  const subreddit = new SubredditForTests();
  const refuse = async () => {
    throw new Error('the scheduler said no');
  };
  let said = '';
  for (let press = 1; press < 40 && !said.startsWith('Set up.'); press++) {
    const now = press * 100_000;
    said = await startSetup(
      subreddit,
      subreddit,
      { subreddit: 'noshores', chain: `p${press}`, now, clock: ticking(now) },
      refuse,
    );
    if (!said.startsWith('Set up.')) assert.match(said, /Run it again to carry on/);
  }
  assert.equal(said, 'Set up. Your Modmail has the result and the checklist.');
  assert.deepEqual(
    subreddit.ruleNames,
    RULES.map((rule) => rule.name),
    'no rule made twice',
  );
  assert.equal(subreddit.posts.size, 1, 'one welcome post');
  assert.equal(subreddit.notices.at(-1), 'No Shores: the setup is done');
});

test('a setup already running turns Build away with a line saying so', async () => {
  const subreddit = new SubredditForTests();
  await claimSetup(subreddit, 'other', 0);
  const said = await startSetup(
    subreddit,
    subreddit,
    { subreddit: 'noshores', chain: 'i', now: 1000, clock: () => 1000 },
    async () => {},
  );
  assert.match(said, /^A setup is running already/);
  assert.equal(subreddit.ruleNames.length, 0);
});

test('a part Reddit refuses is asked for once in a chain, and Build says so in its line', async () => {
  const subreddit = new SubredditForTests();
  let asked = 0;
  subreddit.refuse = (write) => (write === 'widget Play No Shores' && ++asked ? 'SUBREDDIT_NOTALLOWED' : undefined);
  let outcome = 'paused';
  for (let step = 1; outcome === 'paused'; step++) {
    const now = step * 100_000;
    const ask = { subreddit: 'noshores', chain: 'j', step, now, clock: ticking(now) };
    outcome = await setupStep(subreddit, subreddit, ask, async () => {});
  }
  assert.equal(asked, 1);
  assert.match(subreddit.noticeBodies.at(-1)!, /Sidebar widgets, Play No Shores: Reddit said "SUBREDDIT_NOTALLOWED"/);

  const said = await startSetup(
    subreddit,
    subreddit,
    { subreddit: 'noshores', chain: 'k', now: 9e9, clock: () => 9e9 },
    async () => {},
  );
  assert.equal(asked, 2, 'a new run asks again');
  assert.match(said, /^Set up, but Reddit refused one part: your Modmail says which/);
});

test('a chain tries the AutoModerator rules one at a time once, not in every step', async () => {
  const subreddit = new SubredditForTests();
  let tries = 0;
  subreddit.refuse = (write, content) => {
    if (write !== 'wiki config/automoderator') return undefined;
    tries++;
    return content?.includes('# Titles written in capitals') ? '415 Unsupported Media Type' : undefined;
  };
  let outcome = 'paused';
  for (let step = 1; outcome === 'paused'; step++) {
    const now = step * 100_000;
    const ask = { subreddit: 'noshores', chain: 'm', step, now, clock: ticking(now) };
    outcome = await setupStep(subreddit, subreddit, ask, async () => {});
  }
  assert.equal(tries, 9, 'the whole page once, then each of the eight rules');
  assert.match(subreddit.noticeBodies.at(-1)!, /AutoModerator rule "Titles written in capitals are removed\."/);
  assert.equal(subreddit.notices.at(-1), 'No Shores: the setup is done, but Reddit refused 1');
});
