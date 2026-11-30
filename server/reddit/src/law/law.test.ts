import assert from 'node:assert/strict';
import { test } from 'node:test';

import { automodConfig, CAPS_PATTERN, INVITE_PATTERN, quoted } from './automod.ts';
import { announcement, banMessage, items, patchNotes, removalComment, stateComment, titleOf } from './posts.ts';
import { readStrikes, stepFor, strike } from './strikes.ts';
import {
  BROWSED_FLAIRS,
  checklistPage,
  DESCRIPTION,
  guidePage,
  guidePost,
  POST_FLAIRS,
  reasonTitle,
  RULES,
  STATES,
  steps,
  USER_FLAIRS,
} from './words.ts';

const DAY = 86_400_000;

test("the rules fit Reddit's limits and are each named once", () => {
  assert.equal(RULES.length, 8);
  assert.equal(new Set(RULES.map((rule) => rule.name)).size, RULES.length);
  for (const [index, rule] of RULES.entries()) {
    assert.ok(rule.name.length <= 100 && rule.description.length <= 500, rule.name);
    assert.ok(rule.violation.length <= 100, rule.name);
    assert.ok(reasonTitle(index).length <= 50, rule.name);
  }
  assert.ok(DESCRIPTION.length <= 500);
});

test('every flair the app names is one it makes, and members pick none of the states', () => {
  const keys = new Set(POST_FLAIRS.map((spec) => spec.key));
  assert.equal(keys.size, POST_FLAIRS.length);
  for (const key of [...BROWSED_FLAIRS, ...STATES]) assert.ok(keys.has(key), key);
  for (const key of STATES) assert.ok(POST_FLAIRS.find((spec) => spec.key === key)!.modOnly, key);
  for (const spec of [...POST_FLAIRS, ...USER_FLAIRS]) {
    assert.ok(spec.text.length <= 64, spec.text);
    assert.match(spec.background, /^#[0-9a-f]{6}$/);
  }
});

test('the guide names every rule and links the wiki, and no text the app writes holds a dash for a pause', () => {
  const page = guidePage('NoShores');
  for (const rule of RULES) assert.ok(page.includes(rule.name), rule.name);
  assert.match(guidePost('NoShores').text, /reddit\.com\/r\/NoShores\/wiki\/index/);
  assert.equal(guidePost('NoShores').title, 'Welcome to r/NoShores: start here');
  for (const text of [page, guidePost('NoShores').text, automodConfig()]) assert.doesNotMatch(text, /[–—]/);
});

test('the checklist lists the steps not taken, and says when none are left', () => {
  const none = { wiki: true, postFlairs: false, membersPickFlair: false, description: false, icon: true, banner: true };
  const open = checklistPage('NoShores', steps(none));
  assert.match(open, /post flair on/);
  assert.match(open, /description/);
  assert.doesNotMatch(open, /icon/);
  const all = { ...none, postFlairs: true, membersPickFlair: true, description: true };
  assert.match(checklistPage('NoShores', steps(all)), /Nothing: the setup is finished/);
});

test("AutoModerator's strings are quoted so YAML reads them back unchanged", () => {
  assert.equal(quoted("Reddit's rules"), "'Reddit''s rules'");
  const config = automodConfig();
  assert.equal(config.split('\n---\n').length, 6);
  assert.match(config, /~domain: \['noshores\.online', 'youtube\.com'/);
  assert.match(config, /author:\n {4}account_age: '< 1 days'/);
  assert.match(config, /comment_stickied: true/);
  assert.ok(config.includes(quoted(INVITE_PATTERN)));
});

test('an invite to the game’s own Discord stays, any other is caught', () => {
  const invite = new RegExp(INVITE_PATTERN);
  assert.equal(invite.test('come to discord.gg/RdDURveYus'), false);
  assert.equal(invite.test('free stuff at discord.gg/scam'), true);
  assert.equal(invite.test('https://discord.com/invite/other'), true);
});

test('a title in capitals is caught whole, and a short shout or a normal title is not', () => {
  const caps = new RegExp(`^(?:${CAPS_PATTERN})$`);
  assert.equal(caps.test('THIS GAME IS AMAZING!!'), true);
  assert.equal(caps.test('WOW'), false);
  assert.equal(caps.test('This Game Is Amazing'), false);
});

test('the third strike in 30 days bans for a day, the fifth for a week, and the rest only warn', () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((count) => stepFor(count)),
    [
      { kind: 'warn' },
      { kind: 'warn' },
      { kind: 'ban', days: 1 },
      { kind: 'warn' },
      { kind: 'ban', days: 7 },
      { kind: 'warn' },
    ],
  );
});

test('strikes older than 30 days fall away, and one item is struck once', () => {
  const now = 100 * DAY;
  const old = [
    { item: 'a', at: now - 31 * DAY },
    { item: 'b', at: now - 2 * DAY },
  ];
  const struck = strike(old, 'c', now);
  assert.deepEqual(
    struck.strikes.map((each) => each.item),
    ['b', 'c'],
  );
  assert.equal(struck.counted, true);
  const again = strike(struck.strikes, 'c', now + 1);
  assert.equal(again.counted, false);
  assert.equal(again.strikes.length, 2);
});

test('saved strikes are read back, and anything malformed is dropped', () => {
  assert.deepEqual(readStrikes(undefined), []);
  assert.deepEqual(readStrikes('not json'), []);
  assert.deepEqual(readStrikes('{"item":"a"}'), []);
  assert.deepEqual(readStrikes('[{"item":"a","at":5},{"item":3,"at":5},null]'), [{ item: 'a', at: 5 }]);
});

test('patch notes keep their parts in order and leave out the empty ones', () => {
  const notes = patchNotes(
    { title: 'Update', summary: 'Harbour fights.', added: '- Boarding\n* Grapples\n\n', fixed: 'Sails' },
    'Update',
  );
  assert.equal(notes.title, 'Update');
  assert.match(notes.text, /^Harbour fights\.\n\n## New\n\n- Boarding\n- Grapples\n\n## Fixed\n\n- Sails\n\n/);
  assert.doesNotMatch(notes.text, /Changed|Known issues/);
  assert.deepEqual(items(' • one \n\n two'), ['one', 'two']);
});

test('a title is needed and kept to 300 characters', () => {
  assert.deepEqual(titleOf('  '), { error: 'A title is needed.' });
  assert.deepEqual(titleOf('x'.repeat(301)), { error: 'A title is 300 characters at most.' });
  assert.equal(titleOf(' Big news '), 'Big news');
});

test('what a member is told names the rule, the note and where they stand', () => {
  const warned = removalComment(0, 'Keep it civil.', { kind: 'warn' }, 1);
  assert.match(warned, /rule 1, \*\*Be decent\*\*/);
  assert.match(warned, /Keep it civil\./);
  assert.match(warned, /strike 1 in 30 days\./);
  assert.match(removalComment(2, '', { kind: 'ban', days: 1 }, 3), /strike 3 in 30 days, which brings a ban of a day/);
  assert.match(banMessage(2, 7), /a week: a strike for rule 3, No spam or advertising, was your fifth/);
  assert.match(stateComment('fixed', ' In the next update. '), /^\*\*Marked Fixed\*\* by the moderators\.\n\nIn the/);
  assert.match(announcement('We are open.', 'Open').text, /^We are open\.\n\n\*\*\[Play now\]/);
});
