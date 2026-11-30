// What a moderator does from a post's, a comment's or the subreddit's menu: strike an item for a rule, mark a bug
// report's or a suggestion's state, and post patch notes or an announcement. Each checks the moderator's own Reddit
// permission first, and answers in a line the moderator reads.

import type { PatchNotesForm } from './law/posts.ts';
import { announcement, banMessage, patchNotes, removalComment, stateComment, titleOf } from './law/posts.ts';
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
  readonly postId: string;
  readonly state: State;
  readonly note: string | undefined;
}

/** Marks a post's state with its flair and a pinned comment saying so. */
export async function markState(reddit: Reddit, store: Store, ask: StateAsk): Promise<Answer> {
  const { asker } = await moderatorNamed(reddit, ask.moderator);
  if (!can(asker, 'posts') && !can(asker, 'flair')) return { toast: 'Marking needs the Posts or Flair permission.' };
  const flairId = await store.get(`part:postFlair:${ask.state}`);
  if (!flairId) return { toast: 'Run the setup first: it makes the flairs a state is marked with.' };
  const post = await reddit.item(ask.postId);
  if (!post || post.gone) return { toast: 'That post is gone.' };
  await reddit.setPostFlair(post.id, flairId);
  await reddit.reply(post.id, stateComment(ask.state, ask.note), true);
  return { toast: `Marked ${flairText(ask.state)}.` };
}

export interface NewsAsk {
  readonly moderator: string | undefined;
  readonly subreddit: string;
  readonly kind: 'patchNotes' | 'announcement';
  readonly form: PatchNotesForm & { readonly text?: string };
}

/** The pinned slot each kind of news holds: the guide keeps the first. */
const SLOTS = { announcement: 2, patchNotes: 3 } as const;

/** Posts news as the moderators, flaired, pinned in place of the last news of its kind. */
export async function postNews(reddit: Reddit, store: Store, ask: NewsAsk): Promise<Answer> {
  const { asker } = await moderatorNamed(reddit, ask.moderator);
  if (!can(asker, 'posts')) return { toast: 'Posting news needs the Posts permission.' };
  const title = titleOf(ask.form.title);
  if (typeof title !== 'string') return { toast: title.error };
  const written = ask.kind === 'patchNotes' ? patchNotes(ask.form, title) : announcement(ask.form.text, title);
  const pinnedKey = `pinned:${ask.kind}`;
  const before = await store.get(pinnedKey);
  if (before) {
    const found = await reddit.item(before);
    if (found && !found.gone) await reddit.unpin(before);
  }
  const flairId = await store.get(`part:postFlair:${ask.kind}`);
  const id = await reddit.post(written, { flairId, pin: SLOTS[ask.kind] });
  await store.set(pinnedKey, id);
  return {
    toast: ask.kind === 'patchNotes' ? 'Patch notes posted and pinned.' : 'Announcement posted and pinned.',
    url: `https://www.reddit.com/r/${ask.subreddit}/comments/${id.replace(/^t3_/, '')}/`,
  };
}
