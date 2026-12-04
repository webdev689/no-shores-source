import assert from 'node:assert/strict';
import { test } from 'node:test';

import { automodConfig } from '../law/automod.ts';
import { POST_FLAIRS, RULES, USER_FLAIRS } from '../law/words.ts';
import { SubredditForTests } from '../subredditForTests.ts';
import { BOARDS } from '../law/boards.ts';
import { CHECKLIST_PAGE } from '../law/guide.ts';
import { runLayout } from './build.ts';

const NOW = 1_000_000;

test('a plan says what a build would make and writes nothing', async () => {
  const subreddit = new SubredditForTests();
  const plan = await runLayout(subreddit, subreddit, 'NoShores', false, NOW);
  assert.deepEqual(subreddit.writes, []);
  assert.equal(subreddit.kept.size, 0);
  assert.ok(plan.lines.includes(`Rules: make ${RULES.length}.`), plan.lines.join('\n'));
  assert.ok(plan.lines.includes(`Post flairs: make ${POST_FLAIRS.length}.`));
  assert.ok(plan.lines.includes('Welcome post: post it and pin it first.'));
  assert.ok(plan.lines.includes('Founder flair: give it to u/owner.'));
});

test('a build makes every part once, and a second build makes nothing more', async () => {
  const subreddit = new SubredditForTests();
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.equal(built.ran, true);
  assert.deepEqual(
    subreddit.ruleNames,
    RULES.map((rule) => rule.name),
  );
  assert.equal(subreddit.reasons.length, RULES.length);
  assert.equal(subreddit.postFlairs.length, POST_FLAIRS.length);
  assert.equal(subreddit.userFlairs.length, USER_FLAIRS.length);
  assert.equal(subreddit.wiki.get('config/automoderator')?.content, automodConfig());
  assert.match(subreddit.wiki.get(CHECKLIST_PAGE)!.content, /description/);
  for (const board of Object.values(BOARDS))
    assert.match(subreddit.wiki.get(board.page)!.content, new RegExp(board.empty));
  const [guide] = [...subreddit.posts.values()];
  assert.equal(guide!.pin, 1);
  assert.equal(guide!.locked, true);
  assert.equal(guide!.picture, 'https://noshores.online/art/share.png');
  assert.match(guide!.text, /^No Shores is a pirate action RPG/);
  assert.equal(guide!.flairId, subreddit.postFlairs.find((each) => each.name === 'Announcement')!.id);

  const writes = subreddit.writes.length;
  const again = await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 1);
  assert.equal(subreddit.writes.length, writes, subreddit.writes.slice(writes).join('\n'));
  assert.ok(again.lines.includes(`Rules: ${RULES.length} already there.`));
});

test('a part already there by its name is adopted, and one deleted by hand is not made again', async () => {
  const subreddit = new SubredditForTests();
  subreddit.ruleNames.push('Be decent');
  subreddit.postFlairs.push({ id: 'mine', name: 'Question' });
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.equal(subreddit.ruleNames.filter((name) => name === 'Be decent').length, 1);
  assert.equal(subreddit.kept.get('part:postFlair:question'), 'mine');

  subreddit.postFlairs = subreddit.postFlairs.filter((each) => each.name !== 'Discussion');
  const plan = await runLayout(subreddit, subreddit, 'NoShores', false, NOW + 1);
  assert.ok(plan.lines.includes(`Post flairs: ${POST_FLAIRS.length - 1} already there, 1 left out, deleted by hand.`));
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 1);
  assert.equal(
    subreddit.postFlairs.some((each) => each.name === 'Discussion'),
    false,
  );
});

test('a wiki page a person wrote last is left as they wrote it', async () => {
  const subreddit = new SubredditForTests();
  subreddit.wiki.set('index', { content: 'Our own guide', byApp: false });
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.equal(subreddit.wiki.get('index')!.content, 'Our own guide');
  assert.ok(built.lines.includes('Wiki index: left, a person wrote it last.'));
});

test('the guide post is updated in place, and one deleted by hand stays gone', async () => {
  const subreddit = new SubredditForTests();
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  const id = subreddit.kept.get('part:guidePost')!;
  const words = subreddit.posts.get(id)!.text;
  await subreddit.set('part:guidePost:words', 'older words');
  subreddit.posts.get(id)!.text = 'older words';
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 1);
  assert.ok(subreddit.writes.includes(`edit ${id}`));
  assert.equal(subreddit.posts.get(id)!.text, words);
  assert.equal(await subreddit.get('part:guidePost:words'), words);

  subreddit.items.set(id, { ...subreddit.items.get(id)!, gone: true });
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 2);
  assert.equal(subreddit.posts.size, 1);
});

test('the top moderator is given the Founder flair once, unless they wear one already', async () => {
  const subreddit = new SubredditForTests();
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  const founder = subreddit.userFlairs.find((each) => each.name === 'Founder')!.id;
  assert.equal(subreddit.userFlairsGiven.get('owner'), founder);

  const worn = new SubredditForTests();
  worn.mods = [{ name: 'owner', permissions: ['all'], flair: 'Captain' }];
  await runLayout(worn, worn, 'NoShores', true, NOW);
  assert.equal(worn.userFlairsGiven.size, 0);
});

test("the sidebar's own widgets come first, the flair list in the order members browse", async () => {
  const subreddit = new SubredditForTests();
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  const names = subreddit.widgetOrder.map((id) => subreddit.widgetList.find((each) => each.id === id)!.name);
  assert.deepEqual(names, ['Play No Shores', 'From the developers', 'Known issues', 'Browse by flair', 'Moderators']);
  const replies = subreddit.widgetList.find((each) => each.name === 'From the developers')!.id;
  assert.match(subreddit.widgetTexts.get(replies)!, /^Replies from the developers show here\./);
});

test('with the wiki off its pages are written all the same, and the checklist says to turn it on', async () => {
  const subreddit = new SubredditForTests();
  subreddit.heldFacts = { ...subreddit.heldFacts, wiki: false };
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.ok(subreddit.wiki.has('index'));
  assert.equal(built.steps[0]!.done, false);
  assert.match(built.steps[0]!.text, /Turn on the wiki/);
  assert.match(subreddit.wiki.get(CHECKLIST_PAGE)!.content, /Turn on the wiki/);
});

test("a part Reddit refuses is reported in Reddit's words, and every part after it is still made", async () => {
  const subreddit = new SubredditForTests();
  subreddit.refuse = (write) => (write === 'widget Play No Shores' ? 'INVALID_COLOR: bad button colour' : undefined);
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.equal(built.finished, true);
  assert.deepEqual(built.refused, ['Sidebar widgets, Play No Shores: Reddit said "INVALID_COLOR: bad button colour"']);
  assert.ok(built.lines.includes(built.refused[0]!));
  assert.equal(subreddit.posts.size, 1, 'the welcome post is made');
  assert.ok(subreddit.wiki.has(CHECKLIST_PAGE), 'the wiki is written');
  assert.ok(
    subreddit.widgetList.some((each) => each.name === 'Known issues'),
    'the other widgets are made',
  );

  subreddit.refuse = () => undefined;
  const again = await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 1);
  assert.deepEqual(again.refused, []);
  assert.ok(
    subreddit.widgetList.some((each) => each.name === 'Play No Shores'),
    'a second run makes it',
  );
});

test('a refused wiki is tried once, not page by page, and the welcome post is still made', async () => {
  const subreddit = new SubredditForTests();
  subreddit.refuse = (write) => (write.startsWith('wiki ') ? 'WIKI_DISABLED' : undefined);
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.deepEqual(built.refused, ['Wiki index: Reddit said "WIKI_DISABLED"']);
  assert.equal(subreddit.posts.size, 1);
});

test('one build runs at a time, and a claim left by a build that died is taken over after ten minutes', async () => {
  const subreddit = new SubredditForTests();
  await subreddit.set('layout:claim', String(NOW));
  assert.equal((await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 1000)).ran, false);
  assert.equal((await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 11 * 60_000)).ran, true);
  assert.equal(await subreddit.get('layout:claim'), '');
});

test('a wiki page Reddit holds empty is written, and one Reddit hands back with its own escapes is not rewritten', async () => {
  const subreddit = new SubredditForTests();
  subreddit.wiki.set('config/automoderator', { content: '  ', byApp: false });
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.equal(subreddit.wiki.get('config/automoderator')!.content, automodConfig());

  const index = subreddit.wiki.get('index')!;
  subreddit.wiki.set('index', { ...index, content: index.content.replaceAll('>', '&gt;').replaceAll('\n', '\r\n') });
  const writes = subreddit.writes.length;
  await runLayout(subreddit, subreddit, 'NoShores', true, NOW + 1);
  assert.deepEqual(subreddit.writes.slice(writes), []);
});

test('a rule AutoModerator refuses is left out and named, and every other rule is written', async () => {
  const subreddit = new SubredditForTests();
  subreddit.refuse = (write, content) =>
    write === 'wiki config/automoderator' && content?.includes('# Titles written in capitals')
      ? '415 Unsupported Media Type'
      : undefined;
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  const written = subreddit.wiki.get('config/automoderator')!.content;
  assert.equal(written.split('\n---\n').length, 7);
  assert.doesNotMatch(written, /capitals/);
  assert.match(written, /# Invites to other communities/);
  assert.deepEqual(built.refused, [
    'AutoModerator rule "Titles written in capitals are removed.": Reddit said "415 Unsupported Media Type"',
  ]);
  assert.ok(built.lines.includes('Wiki config/automoderator: 7 of 8 rules written.'));
});

test('a page AutoModerator refuses whatever it holds is one refusal, not one a rule', async () => {
  const subreddit = new SubredditForTests();
  subreddit.refuse = (write) => (write === 'wiki config/automoderator' ? 'PAGE_REFUSED' : undefined);
  const built = await runLayout(subreddit, subreddit, 'NoShores', true, NOW);
  assert.deepEqual(built.refused, ['Wiki config/automoderator: Reddit said "PAGE_REFUSED"']);
  assert.ok(subreddit.wiki.has(CHECKLIST_PAGE), 'the pages after it are still written');
});
