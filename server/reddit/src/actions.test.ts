import assert from 'node:assert/strict';
import { test } from 'node:test';

import { developerReplied, markState, postCrewCall, postNews, strikeItem, topModerator } from './actions.ts';
import type { State } from './law/words.ts';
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

test('a state sets its flair and its card, and keeps the known issues and planned ideas boards', async () => {
  const subreddit = withMember();
  subreddit.addItem('t3_bug', 'sailor');
  const mark = (state: State, note = '') =>
    markState(subreddit, subreddit, {
      moderator: 'helper',
      subreddit: 'NoShores',
      postId: 't3_bug',
      state,
      note,
      now: 5,
    });
  assert.match((await mark('knownIssue')).toast, /Run the setup first/);
  await runLayout(subreddit, subreddit, 'NoShores', true, 0);
  assert.equal((await mark('knownIssue', 'Seen it.')).toast, 'Marked Known Issue.');
  const known = subreddit.postFlairs.find((each) => each.name === 'Known Issue')!.id;
  assert.ok(subreddit.writes.includes(`flair t3_bug ${known}`));
  assert.match(subreddit.wiki.get('known-issues')!.content, /- \[Post t3_bug\]\(https:\/\/www\.reddit\.com\/r\/test/);
  const widget = (await subreddit.get('part:widget:knownIssues'))!;
  assert.match(subreddit.widgetTexts.get(widget)!, /^- \[Post t3_bug\]/);

  assert.equal((await mark('fixed', 'Out now.')).toast, 'Marked Fixed.');
  assert.equal(subreddit.replies.length, 1, 'one card, edited in place');
  assert.deepEqual(subreddit.replies[0], {
    id: subreddit.replies[0]!.id,
    itemId: 't3_bug',
    text: '**Marked Fixed** by the moderators.\n\nOut now.',
    sticky: true,
  });
  assert.match(subreddit.wiki.get('known-issues')!.content, /No known issues right now/);
  assert.match(subreddit.widgetTexts.get(widget)!, /^No known issues right now/);
});

test("a developer's reply is linked from its thread's card and from the board; anyone else's is not", async () => {
  const subreddit = withMember();
  await runLayout(subreddit, subreddit, 'NoShores', true, 0);
  subreddit.addItem('t3_idea', 'sailor');
  await markState(subreddit, subreddit, {
    moderator: 'owner',
    subreddit: 'NoShores',
    postId: 't3_idea',
    state: 'planned',
    note: '',
    now: 1,
  });
  assert.match(subreddit.wiki.get('planned')!.content, /Post t3_idea/);
  const developer = (await subreddit.get('part:userFlair:developer'))!;
  const reply = (commentId: string, author: string, flairId: string) =>
    developerReplied(subreddit, subreddit, {
      subreddit: 'NoShores',
      commentId,
      author,
      flairId,
      postId: 't3_idea',
      postTitle: 'Bigger sails',
      url: `https://www.reddit.com/r/NoShores/comments/idea/${commentId}/`,
      now: 2,
    });
  assert.equal(await reply('t1_a', 'sailor', ''), false);
  assert.equal(await reply('t1_b', 'sailor', 'some-other-flair'), false);
  assert.equal(await reply('t1_c', 'dev', developer), true);
  assert.equal(await reply('t1_c', 'dev', developer), true, 'the same reply twice is linked once');
  const card = subreddit.replies.find((each) => each.itemId === 't3_idea')!;
  assert.equal(subreddit.replies.filter((each) => each.itemId === 't3_idea').length, 1);
  assert.match(card.text, /^\*\*Marked Planned\*\* by the moderators\.\n\n\*\*Developer replies in this thread\*\*/);
  assert.equal(card.text.match(/u\/dev/g)?.length, 1);
  assert.match(subreddit.wiki.get('developer-replies')!.content, /- u\/dev in \[Bigger sails\]/);
  const widget = (await subreddit.get('part:widget:developerReplies'))!;
  assert.match(subreddit.widgetTexts.get(widget)!, /^- u\/dev in \[Bigger sails\]/);
});

test('news is pinned in its own slot, in place of the last of its kind, and patch notes join their board', async () => {
  const subreddit = withMember();
  await runLayout(subreddit, subreddit, 'NoShores', true, 0);
  const news = (kind: 'patchNotes' | 'announcement', title: string) =>
    postNews(subreddit, subreddit, {
      moderator: 'owner',
      subreddit: 'NoShores',
      kind,
      form: { title, added: 'A' },
      now: 3,
    });
  const first = await news('patchNotes', 'Update 1');
  assert.equal(first.toast, 'Patch notes posted and pinned.');
  assert.match(first.url!, /^https:\/\/www\.reddit\.com\/r\/NoShores\/comments\/\d+\/$/);
  await news('patchNotes', 'Update 2');
  await news('announcement', 'We are open');
  await postCrewCall(subreddit, subreddit, Date.UTC(2026, 11, 7, 17));
  await postCrewCall(subreddit, subreddit, Date.UTC(2026, 11, 14, 17));
  const pins = [...subreddit.posts.values()].map((post) => [post.title, post.pin]);
  assert.deepEqual(pins, [
    ['Welcome to r/NoShores: start here', 1],
    ['Update 1', undefined],
    ['Update 2', 3],
    ['We are open', 2],
    ['Crew Call: find people to sail with, week of 7 December', undefined],
    ['Crew Call: find people to sail with, week of 14 December', 4],
  ]);
  const crew = subreddit.postFlairs.find((each) => each.name === 'Looking for Crew')!.id;
  assert.equal([...subreddit.posts.values()].at(-1)!.flairId, crew);
  const archive = subreddit.wiki.get('patch-notes')!.content;
  assert.ok(archive.indexOf('Update 2') < archive.indexOf('Update 1'), 'newest first');
  assert.doesNotMatch(archive, /We are open/);
  assert.match((await news('announcement', ' ')).toast, /A title is needed/);
});

test('only the top moderator, with every permission, sets the subreddit up', async () => {
  const subreddit = withMember();
  assert.equal((await topModerator(subreddit, 'owner'))?.name, 'owner');
  assert.equal(await topModerator(subreddit, 'helper'), undefined);
  subreddit.mods[0] = { name: 'owner', permissions: ['posts'], flair: '' };
  assert.equal(await topModerator(subreddit, 'owner'), undefined);
});
