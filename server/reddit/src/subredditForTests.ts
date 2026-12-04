// A subreddit held in memory, answering the app's port as Reddit would, with every write it was asked for kept in
// order so a test can read what the app did.

import type { Facts } from './law/guide.ts';
import { markdownOf } from './law/guide.ts';
import type { FlairSpec, RuleSpec } from './law/words.ts';
import type { Composed, Item, Moderator, Named, PostOptions, Reddit, Store, WidgetSpec, WikiRead } from './port.ts';

export interface PostHeld {
  id: string;
  title: string;
  /** Its words as Markdown, however they were sent. */
  text: string;
  /** The picture it opens on, if any. */
  picture: string | undefined;
  flairId: string | undefined;
  pin: number | undefined;
  locked: boolean;
}

const wordsOf = (composed: Composed) => ('text' in composed ? composed.text : markdownOf(composed.blocks));

export class SubredditForTests implements Reddit, Store {
  heldFacts: Facts = {
    wiki: true,
    postFlairs: true,
    membersPickFlair: true,
    media: true,
    spoilers: true,
    description: false,
    icon: false,
    banner: false,
  };
  ruleNames: string[] = [];
  reasons: Named[] = [];
  postFlairs: Named[] = [];
  userFlairs: Named[] = [];
  widgetList: Named[] = [{ id: 'widget-mods', name: 'Moderators' }];
  widgetOrder: string[] = [];
  wiki = new Map<string, WikiRead>();
  mods: Moderator[] = [{ name: 'owner', permissions: ['all'], flair: '' }];
  userFlairsGiven = new Map<string, string>();
  items = new Map<string, Item>();
  posts = new Map<string, PostHeld>();
  replies: { id: string; itemId: string; text: string; sticky: boolean }[] = [];
  widgetTexts = new Map<string, string>();
  notes: string[] = [];
  bans: { username: string; days: number; reason: string; message: string }[] = [];
  notices: string[] = [];
  noticeBodies: string[] = [];
  writes: string[] = [];
  /** Reddit's words for a write it refuses, by the write's line in `writes` and what it writes; undefined takes it. */
  refuse: (write: string, content?: string) => string | undefined = () => undefined;
  kept = new Map<string, string>();
  private next = 0;

  /** Keeps a write, or throws as Reddit refusing it. */
  private wrote(write: string, content?: string) {
    const said = this.refuse(write, content);
    if (said) throw new Error(said);
    this.writes.push(write);
  }

  private id(prefix: string) {
    return `${prefix}${++this.next}`;
  }

  async facts() {
    return this.heldFacts;
  }
  async rules() {
    return [...this.ruleNames];
  }
  async addRule(rule: RuleSpec) {
    this.wrote(`rule ${rule.name}`);
    this.ruleNames.push(rule.name);
  }
  async removalReasons() {
    return [...this.reasons];
  }
  async addRemovalReason(title: string) {
    this.wrote(`reason ${title}`);
    const id = this.id('reason');
    this.reasons.push({ id, name: title });
    return id;
  }
  async flairs(kind: 'post' | 'user') {
    return [...(kind === 'post' ? this.postFlairs : this.userFlairs)];
  }
  async addFlair(kind: 'post' | 'user', spec: FlairSpec) {
    this.wrote(`${kind} flair ${spec.text}`);
    const id = this.id('flair');
    (kind === 'post' ? this.postFlairs : this.userFlairs).push({ id, name: spec.text });
    return id;
  }
  async widgets() {
    return [...this.widgetList];
  }
  async addWidget(spec: WidgetSpec) {
    this.wrote(`widget ${spec.name}`);
    const id = this.id('widget');
    this.widgetList.push({ id, name: spec.name });
    if (spec.type === 'textarea') this.widgetTexts.set(id, spec.text);
    return id;
  }
  async updateTextWidget(id: string, _name: string, text: string) {
    if (!this.widgetList.some((each) => each.id === id)) throw new Error('no such widget');
    this.widgetTexts.set(id, text);
  }
  async orderWidgets(ids: readonly string[]) {
    this.widgetOrder = [...ids];
  }
  async wikiPage(page: string) {
    return this.wiki.get(page);
  }
  async writeWikiPage(page: string, content: string) {
    this.wrote(`wiki ${page}`, content);
    this.wiki.set(page, { content, byApp: true });
  }
  async moderators() {
    return [...this.mods];
  }
  async setUserFlair(username: string, flairId: string) {
    this.userFlairsGiven.set(username, flairId);
  }
  async item(id: string) {
    return this.items.get(id);
  }
  async post(composed: Composed, options: PostOptions) {
    const id = this.id('t3_');
    this.wrote(`post ${composed.title}`);
    const picture = 'picture' in composed ? composed.picture.url : undefined;
    const { flairId, pin } = options;
    this.posts.set(id, {
      id,
      title: composed.title,
      text: wordsOf(composed),
      picture,
      flairId,
      pin,
      locked: !!options.lock,
    });
    const url = `https://www.reddit.com/r/test/comments/${id}/`;
    this.items.set(id, { id, author: 'no-shores-app', isPost: true, gone: false, title: composed.title, url });
    return id;
  }
  async editPost(id: string, composed: Composed) {
    this.wrote(`edit ${id}`);
    this.posts.get(id)!.text = wordsOf(composed);
  }
  async unpin(id: string) {
    this.posts.get(id)!.pin = undefined;
  }
  async setPostFlair(postId: string, flairId: string) {
    this.wrote(`flair ${postId} ${flairId}`);
  }
  async reply(itemId: string, text: string, sticky: boolean) {
    const id = this.id('t1_');
    this.replies.push({ id, itemId, text, sticky });
    return id;
  }
  async editComment(id: string, text: string) {
    const reply = this.replies.find((each) => each.id === id);
    if (!reply) throw new Error('no such comment');
    reply.text = text;
  }
  async remove(itemId: string) {
    this.wrote(`remove ${itemId}`);
    this.items.set(itemId, { ...this.items.get(itemId)!, gone: true });
  }
  async note(username: string, _itemId: string, text: string) {
    this.notes.push(`${username}: ${text}`);
  }
  async ban(username: string, days: number, reason: string, message: string) {
    this.bans.push({ username, days, reason, message });
  }
  async notify(subject: string, body: string) {
    this.notices.push(subject);
    this.noticeBodies.push(body);
  }
  async get(key: string) {
    return this.kept.get(key);
  }
  async set(key: string, value: string) {
    this.kept.set(key, value);
  }

  /** A member's post or comment, as a moderator would find it. */
  addItem(id: string, author: string, isPost = true) {
    const url = `https://www.reddit.com/r/test/comments/${id}/`;
    this.items.set(id, { id, author, isPost, gone: false, title: `Post ${id}`, url });
  }
}
