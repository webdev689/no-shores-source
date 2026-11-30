import assert from 'node:assert/strict';
import { test } from 'node:test';

import { markState, postNews, strikeItem, topModerator } from './actions.ts';
import { runLayout } from './layout/build.ts';
import { SubredditForTests } from './subredditForTests.ts';

const DAY = 86_400_000;

function withMember() {
  const subreddit = new SubredditForTests();
  subreddit.mods.push({ name: 'helper', permissions: ['posts'], flair: '' });
  for (let index = 1; index <= 6; index++) subreddit.addItem(`t1_${index}`, 'sailor', false);
  return subreddit;
}

const ask = (itemId: string, moderator = 'owner', now = 10 * DAY) =>
  ({ moderator, itemId, ruleIndex: 0, note: undefined, now }) as const;

test('each strike removes the item, tells its author, notes it, and the ladder bans on the third and fifth', async () => {
  const subreddit = withMember();
  const toasts = [];
  for (let index = 1; index <= 5; index++)
    toasts.push((await strikeItem(subreddit, subreddit, ask(`t1_${index}`))).toast);
  assert.match(toasts[0]!, /Strike 1 in 30 days for u\/sailor\.$/);
  assert.match(toasts[2]!, /Strike 3 .* Banned for a day\.$/);
  assert.match(toasts[4]!, /Strike 5 .* Banned for a week\.$/);
  assert.deepEqual(
    subreddit.bans.map((ban) => [ban.username, ban.days, ban.reason]),
    [
      ['sailor', 1, 'Rule 1: Be decent'],
      ['sailor', 7, 'Rule 1: Be decent'],
    ],
  );
  assert.equal(subreddit.replies.length, 5);
  assert.equal(subreddit.replies[0]!.sticky, false, 'a reply to a comment is never stickied');
  assert.equal(subreddit.notes[2], 'sailor: Strike 3: rule 1, Be decent.');
  assert.equal(subreddit.items.get('t1_1')!.gone, true);
});

test('a moderator without Access removes and counts, and is told the ban needs someone else', async () => {
  const subreddit = withMember();
  for (let index = 1; index <= 3; index++) await strikeItem(subreddit, subreddit, ask(`t1_${index}`, 'helper'));
  assert.equal(subreddit.bans.length, 0);
  assert.match((await strikeItem(subreddit, subreddit, ask('t1_4', 'helper'))).toast, /^Removed for rule 1\. Strike 4/);
});

test('only a moderator with Posts strikes, a moderator is never struck, and one item counts once', async () => {
  const subreddit = withMember();
  assert.match((await strikeItem(subreddit, subreddit, ask('t1_1', 'stranger'))).toast, /needs the Posts permission/);
  subreddit.addItem('t3_mod', 'helper');
  assert.match((await strikeItem(subreddit, subreddit, ask('t3_mod'))).toast, /never struck/);
  await strikeItem(subreddit, subreddit, ask('t1_1'));
  assert.match((await strikeItem(subreddit, subreddit, ask('t1_1'))).toast, /struck already/);
  assert.equal(JSON.parse((await subreddit.get('strikes:sailor'))!).length, 1);
});

test('strikes from more than 30 days ago no longer count toward a ban', async () => {
  const subreddit = withMember();
  await strikeItem(subreddit, subreddit, ask('t1_1', 'owner', DAY));
  await strikeItem(subreddit, subreddit, ask('t1_2', 'owner', 2 * DAY));
  assert.match((await strikeItem(subreddit, subreddit, ask('t1_3', 'owner', 40 * DAY))).toast, /Strike 1 in 30/);
  assert.equal(subreddit.bans.length, 0);
});

test('a state is marked with its flair and a pinned comment, once the setup has made the flairs', async () => {
  const subreddit = withMember();
  subreddit.addItem('t3_bug', 'sailor');
  const mark = { moderator: 'helper', postId: 't3_bug', state: 'fixed', note: 'Out now.' } as const;
  assert.match((await markState(subreddit, subreddit, mark)).toast, /Run the setup first/);
  await runLayout(subreddit, subreddit, 'NoShores', true, 0);
  assert.equal((await markState(subreddit, subreddit, mark)).toast, 'Marked Fixed.');
  const fixed = subreddit.postFlairs.find((each) => each.name === 'Fixed')!.id;
  assert.ok(subreddit.writes.includes(`flair t3_bug ${fixed}`));
  assert.deepEqual(subreddit.replies.at(-1), {
    itemId: 't3_bug',
    text: '**Marked Fixed** by the moderators.\n\nOut now.',
    sticky: true,
  });
});

test('news is pinned in its own slot, in place of the last news of its kind', async () => {
  const subreddit = withMember();
  await runLayout(subreddit, subreddit, 'NoShores', true, 0);
  const news = (kind: 'patchNotes' | 'announcement', title: string) =>
    postNews(subreddit, subreddit, { moderator: 'owner', subreddit: 'NoShores', kind, form: { title, added: 'A' } });
  const first = await news('patchNotes', 'Update 1');
  assert.equal(first.toast, 'Patch notes posted and pinned.');
  assert.match(first.url!, /^https:\/\/www\.reddit\.com\/r\/NoShores\/comments\/\d+\/$/);
  await news('patchNotes', 'Update 2');
  await news('announcement', 'We are open');
  const pins = [...subreddit.posts.values()].map((post) => [post.title, post.pin]);
  assert.deepEqual(pins, [
    ['Welcome to r/NoShores: start here', 1],
    ['Update 1', undefined],
    ['Update 2', 3],
    ['We are open', 2],
  ]);
  assert.match((await news('announcement', ' ')).toast, /A title is needed/);
});

test('only the top moderator, with every permission, sets the subreddit up', async () => {
  const subreddit = withMember();
  assert.equal((await topModerator(subreddit, 'owner'))?.name, 'owner');
  assert.equal(await topModerator(subreddit, 'helper'), undefined);
  subreddit.mods[0] = { name: 'owner', permissions: ['posts'], flair: '' };
  assert.equal(await topModerator(subreddit, 'owner'), undefined);
});
