// What a moderator does from a post's, a comment's or the subreddit's menu: strike an item for a rule, mark a bug
// report's or an idea's state, and post patch notes or an announcement; and what the app does on its own: link a
// developer's reply, and post the weekly Crew Call. A moderator's own Reddit permission is checked first, and each
// act answers in a line the moderator reads.

import { changeBoard } from './boards.ts';
import { withEntry, withoutEntry } from './law/boards.ts';
import type { Card, PatchNotesForm, Written } from './law/posts.ts';
import {
  announcement,
  banMessage,
  cardText,
  crewCall,
  patchNotes,
  readCard,
  removalComment,
  titleOf,
} from './law/posts.ts';
import { readStrikes, strike } from './law/strikes.ts';
import type { State } from './law/words.ts';
import { flairText, RULES } from './law/words.ts';
import type { Moderator, Reddit, Store } from './port.ts';

/** What the moderator is shown, and where they are taken, if anywhere. */
export interface Answer {
  readonly toast: string;
  readonly url?: string;
}

function can(moderator: Moderator | undefined, permission: string): boolean {
  return !!moderator && (moderator.permissions.includes('all') || moderator.permissions.includes(permission));
}

async function moderatorNamed(reddit: Reddit, name: string | undefined) {
  const moderators = await reddit.moderators();
  return { moderators, asker: moderators.find((each) => each.name === name) };
}

/** Only the top moderator, who made the subreddit, sets it up, as only a Discord server's owner builds its layout. */
export async function topModerator(reddit: Reddit, name: string | undefined): Promise<Moderator | undefined> {
  const [top] = await reddit.moderators();
  return top && top.name === name && can(top, 'all') ? top : undefined;
}

export interface StrikeAsk {
  readonly moderator: string | undefined;
  readonly itemId: string;
  readonly ruleIndex: number;
  readonly note: string | undefined;
  readonly now: number;
}

/** Removes an item for a rule, tells its author why, counts the strike and brings the ladder's ban when it is due. */
export async function strikeItem(reddit: Reddit, store: Store, ask: StrikeAsk): Promise<Answer> {
  const { moderators, asker } = await moderatorNamed(reddit, ask.moderator);
  if (!can(asker, 'posts')) return { toast: 'Removing needs the Posts permission.' };
  const rule = RULES[ask.ruleIndex];
  if (!rule) return { toast: 'Pick one of the rules.' };
  const item = await reddit.item(ask.itemId);
  if (!item) return { toast: 'That post or comment is gone.' };
  if (moderators.some((each) => each.name === item.author)) return { toast: 'A moderator is never struck.' };
  if (!item.author || item.author === '[deleted]') {
    await reddit.remove(item.id);
    return { toast: 'Removed. Its author deleted their account, so no strike is counted.' };
  }
  const key = `strikes:${item.author}`;
  const struck = strike(readStrikes(await store.get(key)), item.id, ask.now);
  await reddit.remove(item.id);
  if (!struck.counted) return { toast: 'Removed. It had been struck already, so no new strike is counted.' };
  await store.set(key, JSON.stringify(struck.strikes));
  const count = struck.strikes.length;
  await reddit.reply(item.id, removalComment(ask.ruleIndex, ask.note, struck.step, count), item.isPost);
  await reddit.note(item.author, item.id, `Strike ${count}: rule ${ask.ruleIndex + 1}, ${rule.name}.`);
  const said = `Removed for rule ${ask.ruleIndex + 1}. Strike ${count} in 30 days for u/${item.author}.`;
  if (struck.step.kind !== 'ban') return { toast: said };
  if (!can(asker, 'access')) return { toast: `${said} Its ban needs a moderator with the Access permission.` };
  const reason = `Rule ${ask.ruleIndex + 1}: ${rule.name}`;
  await reddit.ban(item.author, struck.step.days, reason, banMessage(ask.ruleIndex, struck.step.days));
  return { toast: `${said} Banned for ${struck.step.days === 1 ? 'a day' : 'a week'}.` };
}

export interface StateAsk {
  readonly moderator: string | undefined;
  readonly subreddit: string;
  readonly postId: string;
  readonly state: State;
  readonly note: string | undefined;
  readonly now: number;
}

/** Changes a thread's card and shows it: edited in place, or posted and pinned when there is none to edit. */
async function showCard(reddit: Reddit, store: Store, postId: string, change: (card: Card) => Card) {
  const key = `card:${postId}`;
  const card = change(readCard(await store.get(key)));
  const text = cardText(card);
  let commentId = card.commentId;
  if (commentId) {
    try {
      await reddit.editComment(commentId, text);
    } catch {
      commentId = undefined;
    }
  }
  commentId ??= await reddit.reply(postId, text, true);
  await store.set(key, JSON.stringify({ ...card, commentId }));
}

/** Marks a post's state with its flair and its card, and keeps the known issues and planned ideas boards. */
export async function markState(reddit: Reddit, store: Store, ask: StateAsk): Promise<Answer> {
  const { asker } = await moderatorNamed(reddit, ask.moderator);
  if (!can(asker, 'posts') && !can(asker, 'flair')) return { toast: 'Marking needs the Posts or Flair permission.' };
  const flairId = await store.get(`part:postFlair:${ask.state}`);
  if (!flairId) return { toast: 'Run the setup first: it makes the flairs a state is marked with.' };
  const post = await reddit.item(ask.postId);
  if (!post || post.gone || !post.isPost) return { toast: 'That post is gone.' };
  await reddit.setPostFlair(post.id, flairId);
  const note = (ask.note ?? '').trim();
  await showCard(reddit, store, post.id, (card) => ({ ...card, state: ask.state, note }));
  const entry = { id: post.id, title: post.title, url: post.url, at: ask.now };
  for (const [key, state] of [
    ['knownIssues', 'knownIssue'],
    ['planned', 'planned'],
  ] as const) {
    await changeBoard(reddit, store, ask.subreddit, key, (entries) =>
      ask.state === state ? withEntry(key, entries, entry) : withoutEntry(entries, post.id),
    );
  }
  return { toast: `Marked ${flairText(ask.state)}.` };
}

export interface ReplyAsk {
  readonly subreddit: string;
  readonly commentId: string;
  readonly author: string;
  /** The template of the flair the author wears here, '' for none. */
  readonly flairId: string;
  readonly postId: string;
  readonly postTitle: string;
  readonly url: string;
  readonly now: number;
}

/** A comment from someone wearing the Founder or Developer flair: linked from its thread's card and the board. */
export async function developerReplied(reddit: Reddit, store: Store, ask: ReplyAsk): Promise<boolean> {
  const developers = await Promise.all(['founder', 'developer'].map((key) => store.get(`part:userFlair:${key}`)));
  if (!ask.flairId || !developers.includes(ask.flairId)) return false;
  const reply = { author: ask.author, url: ask.url };
  await showCard(reddit, store, ask.postId, (card) => ({
    ...card,
    replies: [...card.replies.filter((each) => each.url !== reply.url), reply],
  }));
  const entry = { id: ask.commentId, title: ask.postTitle, url: ask.url, author: ask.author, at: ask.now };
  await changeBoard(reddit, store, ask.subreddit, 'developerReplies', (entries) =>
    withEntry('developerReplies', entries, entry),
  );
  return true;
}

/** The pinned slot each kind of post holds: the guide keeps the first. */
const SLOTS = { announcement: 2, patchNotes: 3, crewCall: 4 } as const;
type Pinned = keyof typeof SLOTS;

/** Posts as the moderators, flaired, pinned in place of the last post of its kind. */
async function postPinned(reddit: Reddit, store: Store, kind: Pinned, written: Written, flair: string) {
  const pinnedKey = `pinned:${kind}`;
  const before = await store.get(pinnedKey);
  if (before) {
    const found = await reddit.item(before);
    if (found && !found.gone) await reddit.unpin(before);
  }
  const flairId = await store.get(`part:postFlair:${flair}`);
  const id = await reddit.post(written, { flairId, pin: SLOTS[kind] });
  await store.set(pinnedKey, id);
  return id;
}

const postUrl = (subreddit: string, id: string) =>
  `https://www.reddit.com/r/${subreddit}/comments/${id.replace(/^t3_/, '')}/`;

export interface NewsAsk {
  readonly moderator: string | undefined;
  readonly subreddit: string;
  readonly kind: 'patchNotes' | 'announcement';
  readonly form: PatchNotesForm & { readonly text?: string };
  readonly now: number;
}

/** Posts news; patch notes also join their board, every update in one list. */
export async function postNews(reddit: Reddit, store: Store, ask: NewsAsk): Promise<Answer> {
  const { asker } = await moderatorNamed(reddit, ask.moderator);
  if (!can(asker, 'posts')) return { toast: 'Posting news needs the Posts permission.' };
  const title = titleOf(ask.form.title);
  if (typeof title !== 'string') return { toast: title.error };
  const written = ask.kind === 'patchNotes' ? patchNotes(ask.form, title) : announcement(ask.form.text, title);
  const id = await postPinned(reddit, store, ask.kind, written, ask.kind);
  const url = postUrl(ask.subreddit, id);
  if (ask.kind === 'patchNotes') {
    const entry = { id, title, url, at: ask.now };
    await changeBoard(reddit, store, ask.subreddit, 'patchNotes', (entries) => withEntry('patchNotes', entries, entry));
  }
  return {
    toast: ask.kind === 'patchNotes' ? 'Patch notes posted and pinned.' : 'Announcement posted and pinned.',
    url,
  };
}

/** The weekly Crew Call, pinned fourth in place of last week's. */
export async function postCrewCall(reddit: Reddit, store: Store, now: number): Promise<string> {
  return postPinned(reddit, store, 'crewCall', crewCall(now), 'lookingForCrew');
}
