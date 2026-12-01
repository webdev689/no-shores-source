import assert from 'node:assert/strict';
import { test } from 'node:test';

import { automodConfig } from './automod.ts';
import { BOARDS, boardPage, boardWidget, readEntries, withEntry, withoutEntry } from './boards.ts';
import type { Entry } from './boards.ts';
import { checklistPage, guidePage, guidePost, markdownOf, steps } from './guide.ts';
import { cardText, crewCall, readCard } from './posts.ts';
import { RULES } from './words.ts';

const facts = {
  wiki: true,
  postFlairs: false,
  membersPickFlair: false,
  media: false,
  spoilers: true,
  description: false,
  icon: true,
  banner: true,
};

const entry = (id: string, title = `Post ${id}`): Entry => ({ id, title, url: `https://r/${id}`, at: 1 });

test('the guide names every rule and every board, and no text the app writes holds a dash for a pause', () => {
  const page = guidePage('NoShores');
  for (const rule of RULES) assert.ok(page.includes(rule.name), rule.name);
  for (const board of Object.values(BOARDS)) assert.ok(page.includes(`/r/NoShores/wiki/${board.page}`), board.page);
  const post = markdownOf(guidePost('NoShores').blocks);
  assert.match(post, /\[guide\]\(https:\/\/www\.reddit\.com\/r\/NoShores\/wiki\/index\)/);
  assert.equal(guidePost('NoShores').title, 'Welcome to r/NoShores: start here');
  for (const text of [page, post, automodConfig(), checklistPage('NoShores', steps(facts))]) {
    assert.doesNotMatch(text, /[–—]/);
  }
});

test('blocks read as Markdown: headings, linked spans and lists', () => {
  const text = markdownOf([
    { heading: 'Find your way' },
    { paragraph: ['Go ', { text: 'here', url: 'https://x' }, '.'] },
    { list: [['one'], ['two']] },
  ]);
  assert.equal(text, '## Find your way\n\nGo [here](https://x).\n\n- one\n- two');
});

test('the checklist lists the steps not taken, and says when none are left', () => {
  const open = checklistPage('NoShores', steps(facts));
  assert.match(open, /post flair on/);
  assert.match(open, /pictures and videos/);
  assert.match(open, /description, word for word/);
  assert.doesNotMatch(open, /its icon|its banner|spoiler tags/);
  assert.match(open, /Crew Call/);
  const done = { ...facts, postFlairs: true, membersPickFlair: true, media: true, description: true };
  assert.match(checklistPage('NoShores', steps(done)), /Nothing: the setup is finished/);
});

test('a board keeps one entry an item, newest first, to its length', () => {
  let entries: Entry[] = [];
  for (let index = 0; index < 30; index++) entries = withEntry('developerReplies', entries, entry(`t1_${index}`));
  assert.equal(entries.length, BOARDS.developerReplies.keep);
  assert.equal(entries[0]!.id, 't1_29');
  entries = withEntry('developerReplies', entries, entry('t1_20', 'Again'));
  assert.equal(entries.filter((each) => each.id === 't1_20').length, 1);
  assert.equal(entries[0]!.title, 'Again');
  assert.equal(withoutEntry(entries, 't1_20').length, entries.length - 1);
});

test('a board shows its entries, or says it is empty, and its widget links the whole page', () => {
  assert.match(boardPage('knownIssues', []), /No known issues right now\./);
  const shown = boardPage('knownIssues', [entry('t3_1', 'Sails [fixed] stuck')]);
  assert.match(shown, /- \[Sails fixed stuck\]\(https:\/\/r\/t3_1\)/);
  const replies = boardWidget('developerReplies', [{ ...entry('t1_1'), author: 'owner' }], 'NoShores');
  assert.match(replies, /^- u\/owner in \[Post t1_1\]/);
  assert.match(replies, /\[See them all\]\(https:\/\/www\.reddit\.com\/r\/NoShores\/wiki\/developer-replies\)$/);
  const many = Array.from({ length: 9 }, (_unused, index) => entry(`t3_${index}`));
  assert.equal(
    boardWidget('knownIssues', many, 'NoShores')
      .split('\n')
      .filter((line) => line.startsWith('- ')).length,
    5,
  );
});

test('saved boards and cards are read back, and anything malformed is dropped', () => {
  assert.deepEqual(
    readEntries('[{"id":"a","title":"A","url":"u","at":1},{"id":1},null]'),
    [entry('a', 'A')].map((each) => ({ ...each, url: 'u' })),
  );
  assert.deepEqual(readEntries('nope'), []);
  assert.deepEqual(readCard(undefined), { replies: [] });
  assert.deepEqual(readCard('{"state":"lost","replies":[{"author":"a","url":"u"},{"url":3}],"commentId":"t1_9"}'), {
    commentId: 't1_9',
    replies: [{ author: 'a', url: 'u' }],
  });
});

test("a thread's card says its state and links each developer's reply", () => {
  const card = {
    state: 'fixed',
    note: 'In the next update.',
    replies: [{ author: 'owner', url: 'https://r/1' }],
  } as const;
  assert.equal(
    cardText(card),
    '**Marked Fixed** by the moderators.\n\nIn the next update.\n\n**Developer replies in this thread**\n\n' +
      '- u/owner: [read the reply](https://r/1)',
  );
  assert.equal(cardText({ replies: [] }), '');
});

test('the Crew Call is named for its week and asks what helps others answer', () => {
  const monday = Date.UTC(2026, 11, 7, 17);
  const post = crewCall(monday);
  assert.equal(post.title, 'Crew Call: find people to sail with, week of 7 December');
  assert.match(post.text, /- your region or time zone\n- when you usually play/);
});
